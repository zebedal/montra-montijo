import "server-only";

import {
  createAccessToken,
  getPhotoData,
  hashAccessToken,
  type BusinessAction,
  type TrackingAction
} from "@/lib/service-request-access";
import {
  isServiceRequestPreviewEnabled,
  parseRequestPhone,
  type ServiceRequestDraft
} from "@/lib/service-request";
import {
  canRespond,
  canSeePhone,
  getReceivedStatus,
  OVERDUE_HOURS,
  summarizeRecipients,
  type BusinessRequestView,
  type RequestRecipient,
  type TrackedRequest
} from "@/lib/service-request-tracking";
import { supabaseAdmin } from "@/lib/supabase/admin";

/*
 * As tabelas dos pedidos estão fechadas a todos menos à service role, que
 * ignora as regras RLS. Cada função daqui confirma quem pede antes de ler.
 */

const REQUEST_COLUMNS =
  "id, is_test, service, description, details, locality, timing, contact_mode, call_time, requester_name, requester_phone, requester_email, closed_at, expires_at, created_at";
const LIST_COLUMNS =
  "id, service, description, details, locality, timing, contact_mode, closed_at, created_at";
const RECIPIENT_COLUMNS =
  "id, request_id, business_id, seen_at, response, message, chosen_at";

type RequestRow = {
  id: string;
  service: string;
  description: string;
  details: string;
  locality: string;
  timing: string;
  contact_mode: string;
  call_time: string;
  requester_name: string;
  requester_phone: string;
  requester_email: string | null;
  closed_at: string | null;
  created_at: string;
};

type RecipientRow = {
  id: string;
  request_id: string;
  business_id: string;
  seen_at: string | null;
  response: RequestRecipient["response"];
  message: string;
  chosen_at: string | null;
};

/** Só o código do erro: os detalhes do Postgres podem trazer dados pessoais. */
function fail(action: string, error: { code?: string } | null): never {
  throw new Error(`${action} (${error?.code ?? "sem código"})`);
}

function isTestEnvironment() {
  return isServiceRequestPreviewEnabled();
}

function toRecipient(
  row: RecipientRow,
  business?: { name: string; slug: string }
): RequestRecipient {
  return {
    id: row.id,
    name: business?.name ?? "Negócio",
    slug: business?.slug ?? "",
    hasSeenContact: Boolean(row.seen_at),
    response: row.response,
    message: row.message,
    isChosen: Boolean(row.chosen_at)
  };
}

function toDraft(row: RequestRow, photo: string): ServiceRequestDraft {
  return {
    description: row.description,
    details: row.details,
    service: row.service,
    locality: row.locality,
    timing: row.timing,
    name: row.requester_name,
    phone: "",
    email: "",
    photo,
    callTime: row.call_time,
    contactMode: row.contact_mode
  };
}

export type CreatedRequest = {
  token: string;
  /** Pela ordem de `businessIds`. Só servem para os emails e para os testes. */
  businessTokens: string[];
};

/** `null` quando esta pessoa já fez demasiados pedidos. */
export async function createServiceRequest(
  draft: ServiceRequestDraft,
  businessIds: string[],
  addressHash: string
): Promise<CreatedRequest | null> {
  const token = createAccessToken();
  const recipients = businessIds.map((businessId) => ({
    businessId,
    token: createAccessToken()
  }));

  const { error } = await supabaseAdmin.rpc("create_service_request", {
    p_request: {
      token_hash: hashAccessToken(token),
      is_test: isTestEnvironment(),
      service: draft.service,
      description: draft.description,
      details: draft.details,
      locality: draft.locality,
      timing: draft.timing,
      contact_mode: draft.contactMode,
      call_time: draft.callTime,
      requester_name: draft.name,
      requester_phone: parseRequestPhone(draft.phone)?.replace(/\D/g, ""),
      requester_email: draft.email,
      requester_ip_hash: addressHash
    },
    p_photo: getPhotoData(draft.photo) ?? null,
    p_recipients: recipients.map((recipient) => ({
      business_id: recipient.businessId,
      token_hash: hashAccessToken(recipient.token)
    }))
  });

  if (error?.message === "rate_limited") return null;
  if (error) fail("Gravar o pedido", error);

  return { token, businessTokens: recipients.map((item) => item.token) };
}

async function findRequest(column: "id" | "token_hash", value: string) {
  const { data, error } = await supabaseAdmin
    .from("service_requests")
    .select(REQUEST_COLUMNS)
    .eq(column, value)
    .eq("is_test", isTestEnvironment())
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  if (error) fail("Ler o pedido", error);
  return data as RequestRow | null;
}

async function getPhoto(requestId: string) {
  const { data, error } = await supabaseAdmin
    .from("service_request_photos")
    .select("image")
    .eq("request_id", requestId)
    .maybeSingle();
  if (error) fail("Ler a fotografia", error);
  // O PostgREST devolve os bytes em hexadecimal, com "\x" no início.
  return data
    ? `data:image/jpeg;base64,${Buffer.from(String(data.image).slice(2), "hex").toString("base64")}`
    : "";
}

async function getRecipients(requestId: string) {
  const { data, error } = await supabaseAdmin
    .from("service_request_recipients")
    .select(RECIPIENT_COLUMNS)
    .eq("request_id", requestId)
    .order("responded_at", { ascending: true });
  if (error) fail("Ler os negócios do pedido", error);

  const rows = data as RecipientRow[];
  const businesses = await supabaseAdmin
    .from("businesses")
    .select("id, name, slug")
    .in(
      "id",
      rows.map((row) => row.business_id)
    );
  if (businesses.error) fail("Ler os nomes dos negócios", businesses.error);

  const byId = new Map(businesses.data.map((item) => [item.id, item]));
  return rows.map((row) => toRecipient(row, byId.get(row.business_id)));
}

/** `null` se o código não abrir nenhum pedido. */
export async function trackRequest(
  input: TrackingAction
): Promise<TrackedRequest | null> {
  const tokenHash = hashAccessToken(input.token);
  const row = await findRequest("token_hash", tokenHash);
  if (!row) return null;

  if (input.action === "close" || input.action === "reopen") {
    row.closed_at = input.action === "close" ? new Date().toISOString() : null;
    const { error } = await supabaseAdmin
      .from("service_requests")
      .update({ closed_at: row.closed_at })
      .eq("id", row.id);
    if (error) fail("Fechar ou abrir o pedido", error);
  }

  if (input.action === "add_email" && !row.requester_email) {
    const { error } = await supabaseAdmin
      .from("service_requests")
      .update({ requester_email: input.email.toLowerCase() })
      .eq("id", row.id)
      .is("requester_email", null);
    if (error) fail("Juntar o email", error);
    row.requester_email = input.email;
  }

  if (
    input.action === "choose" &&
    !row.closed_at &&
    row.contact_mode === "choose"
  ) {
    const { error } = await supabaseAdmin
      .from("service_request_recipients")
      .update({ chosen_at: new Date().toISOString() })
      .eq("id", input.recipientId)
      // Só um negócio deste pedido, e só se tiver mostrado interesse.
      .eq("request_id", row.id)
      .eq("response", "interested")
      .is("chosen_at", null);
    if (error) fail("Escolher o negócio", error);
  }

  const [recipients, photo] = await Promise.all([
    getRecipients(row.id),
    getPhoto(row.id)
  ]);
  const summary = summarizeRecipients(recipients);
  const hours = (Date.now() - Date.parse(row.created_at)) / 3_600_000;

  return {
    request: {
      ...toDraft(row, photo),
      phone: parseRequestPhone(row.requester_phone) ?? ""
    },
    hasEmail: Boolean(row.requester_email),
    isClosed: Boolean(row.closed_at),
    isOverdue:
      hours >= OVERDUE_HOURS &&
      summary.contacting.length + summary.interested.length === 0,
    summary
  };
}

async function findRecipient(input: BusinessAction, userId: string | null) {
  const query = supabaseAdmin
    .from("service_request_recipients")
    .select(RECIPIENT_COLUMNS);
  const { data, error } = await (
    input.token
      ? query.eq("token_hash", hashAccessToken(input.token))
      : query.eq("id", input.recipientId!)
  ).maybeSingle();
  if (error) fail("Ler o pedido do negócio", error);
  if (!data) return null;

  const row = data as RecipientRow;
  if (input.token) return row;

  // Sem o código do email, só o dono do negócio, com sessão iniciada.
  if (!userId) return null;
  const business = await supabaseAdmin
    .from("businesses")
    .select("id")
    .eq("id", row.business_id)
    .eq("user_id", userId)
    .maybeSingle();
  if (business.error) fail("Confirmar o dono", business.error);
  return business.data ? row : null;
}

/** `null` se quem pede não puder ver este pedido. */
export async function openBusinessRequest(
  input: BusinessAction,
  userId: string | null
): Promise<BusinessRequestView | null> {
  const row = await findRecipient(input, userId);
  if (!row) return null;
  const request = await findRequest("id", row.request_id);
  if (!request) return null;
  if (request.closed_at) return { isClosed: true };

  const now = new Date().toISOString();
  let changes: Partial<RecipientRow> & { responded_at?: string | null } = {};

  if (
    input.action === "see_contact" &&
    request.contact_mode === "call" &&
    !row.seen_at
  ) {
    changes = { seen_at: now };
  }
  if (
    input.action === "respond" &&
    canRespond(request.contact_mode, toRecipient(row), input.response)
  ) {
    changes = {
      response: input.response,
      message: input.response === "interested" ? input.message : "",
      responded_at: input.response ? now : null
    };
  }
  if (Object.keys(changes).length > 0) {
    let update = supabaseAdmin
      .from("service_request_recipients")
      .update(changes)
      .eq("id", row.id);
    // Se o cliente o escolheu entretanto, a resposta já não muda.
    if (input.action === "respond") update = update.is("chosen_at", null);
    const { error } = await update;
    if (error) fail("Guardar a resposta", error);
    Object.assign(row, changes);
  }

  const recipient = toRecipient(row);
  return {
    isClosed: false,
    request: toDraft(request, await getPhoto(request.id)),
    phone: canSeePhone(request.contact_mode, recipient)
      ? parseRequestPhone(request.requester_phone)
      : null,
    hasSeenContact: recipient.hasSeenContact,
    response: recipient.response,
    message: row.message,
    isChosen: Boolean(row.chosen_at)
  };
}

export type ReceivedRequest = {
  id: string;
  businessName: string;
  createdAt: string;
  request: Pick<
    ServiceRequestDraft,
    "service" | "description" | "details" | "locality" | "timing"
  >;
  status: ReturnType<typeof getReceivedStatus>;
};

/** Os pedidos que chegaram aos negócios desta conta, sem contactos. */
export async function getReceivedRequests(
  userId: string
): Promise<ReceivedRequest[]> {
  const businesses = await supabaseAdmin
    .from("businesses")
    .select("id, name")
    .eq("user_id", userId);
  if (businesses.error) fail("Ler os negócios da conta", businesses.error);
  if (businesses.data.length === 0) return [];

  const recipients = await supabaseAdmin
    .from("service_request_recipients")
    .select(RECIPIENT_COLUMNS)
    .in(
      "business_id",
      businesses.data.map(({ id }) => id)
    )
    .order("created_at", { ascending: false })
    .limit(100);
  if (recipients.error) fail("Ler os pedidos recebidos", recipients.error);
  const rows = recipients.data as RecipientRow[];
  if (rows.length === 0) return [];

  const requests = await supabaseAdmin
    .from("service_requests")
    .select(LIST_COLUMNS)
    .in("id", [...new Set(rows.map((row) => row.request_id))])
    .eq("is_test", isTestEnvironment())
    .gt("expires_at", new Date().toISOString());
  if (requests.error) fail("Ler os pedidos recebidos", requests.error);

  const names = new Map(businesses.data.map(({ id, name }) => [id, name]));
  const byId = new Map(
    (requests.data as unknown as RequestRow[]).map((item) => [item.id, item])
  );

  return rows.flatMap((row) => {
    const request = byId.get(row.request_id);
    return request
      ? [
          {
            id: row.id,
            businessName: names.get(row.business_id) ?? "",
            createdAt: request.created_at,
            request: {
              service: request.service,
              description: request.description,
              details: request.details,
              locality: request.locality,
              timing: request.timing
            },
            status: getReceivedStatus(
              request.contact_mode,
              toRecipient(row),
              Boolean(request.closed_at)
            )
          }
        ]
      : [];
  });
}
