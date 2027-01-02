import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual
} from "node:crypto";

import { z } from "zod";

import {
  getStepErrors,
  REQUEST_STEPS,
  type ServiceRequestDraft,
  type ServiceRequestErrors
} from "@/lib/service-request";
import { getDetailOptions } from "@/lib/service-request-details";

/** Só no servidor: os códigos e as verificações de quem usa um pedido. */

const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const EMAIL_TOKEN =
  /^([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\.([A-Za-z0-9_-]{43})$/;

/** 32 bytes aleatórios: não há como adivinhar o link de um pedido. */
export function createAccessToken() {
  return randomBytes(32).toString("base64url");
}

/** O que fica na base de dados. Do `sha256` não se volta ao código. */
export function hashAccessToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

type EmailTokenKind = "request" | "recipient";

/**
 * O código dos links nos emails. A base de dados só tem o `sha256` do código
 * original, por isso os emails que saem depois levam o id assinado com a chave
 * do servidor. Quem lesse a base de dados não conseguia fazer um destes.
 */
export function createEmailToken(
  kind: EmailTokenKind,
  id: string,
  secret: string
) {
  const signature = createHmac("sha256", secret)
    .update(`service-request-email:${kind}:${id}`)
    .digest("base64url");
  return `${id}.${signature}`;
}

/** O id, só se a assinatura for a deste lado do pedido. */
export function readEmailToken(
  kind: EmailTokenKind,
  token: string,
  secret: string
) {
  const id = token.match(EMAIL_TOKEN)?.[1];
  if (!id) return null;
  const expected = Buffer.from(createEmailToken(kind, id, secret));
  const received = Buffer.from(token);
  return expected.length === received.length &&
    timingSafeEqual(expected, received)
    ? id
    : null;
}

/** Impede um site alheio de fazer pedidos em nome de quem o visita. */
export function isSameOrigin(headers: Headers) {
  const site = headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return false;
  try {
    return new URL(headers.get("origin") ?? "").host === headers.get("host");
  } catch {
    return false;
  }
}

/**
 * A app não tem `Origin` e identifica-se com este cabeçalho. Um site alheio não
 * o consegue enviar: o browser pede primeiro licença e as rotas não a dão.
 */
export function isFromApp(headers: Headers) {
  return headers.get("x-montra-app") === "1";
}

/** Identifica a ligação sem guardar o endereço IP. */
export function hashAddress(headers: Headers, secret: string) {
  const address =
    headers.get("x-real-ip")?.trim() ||
    headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    "unknown";
  return createHmac("sha256", secret).update(address).digest("hex");
}

/** Lê o corpo até ao limite, sem confiar no tamanho que o pedido anuncia. */
export async function readJsonBody(request: Request, maxBytes: number) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return null;
  }
  const reader = request.body?.getReader();
  if (!reader) return null;

  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
  } catch {
    return null;
  }
}

// Caracteres invisíveis, incluindo os que trocam a ordem do texto no ecrã.
const HIDDEN_CHARACTERS =
  /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g;

const text = (max: number) =>
  z
    .string()
    .max(max)
    .transform((value) => value.replace(HIDDEN_CHARACTERS, "").trim());

export const tokenSchema = z.union([
  z.string().regex(TOKEN),
  z.string().regex(EMAIL_TOKEN)
]);

export const newRequestSchema = z.strictObject({
  draft: z.strictObject({
    description: text(600),
    details: text(300),
    service: text(60),
    locality: text(120),
    timing: text(40),
    name: text(120),
    phone: text(30),
    email: text(160),
    photo: z.string().max(1_500_000),
    callTime: text(20),
    contactMode: text(20)
  }),
  excluded: z.array(z.uuid()).max(200),
  /** Só contam fora do site público. */
  includesUnowned: z.boolean(),
  /** Campo escondido: só os robôs o preenchem. */
  website: z.string().max(200)
});

export const trackingActionSchema = z.discriminatedUnion("action", [
  z.strictObject({ token: tokenSchema, action: z.literal("read") }),
  z.strictObject({ token: tokenSchema, action: z.literal("close") }),
  z.strictObject({ token: tokenSchema, action: z.literal("reopen") }),
  z.strictObject({
    token: tokenSchema,
    action: z.literal("choose"),
    recipientId: z.uuid()
  }),
  z.strictObject({
    token: tokenSchema,
    action: z.literal("add_email"),
    email: text(160).pipe(z.email())
  })
]);

export type TrackingAction = z.infer<typeof trackingActionSchema>;

const businessAccess = {
  /** O código do email, ou o pedido aberto a partir da área de cliente. */
  token: tokenSchema.optional(),
  recipientId: z.uuid().optional()
};

export const businessActionSchema = z
  .discriminatedUnion("action", [
    z.strictObject({ ...businessAccess, action: z.literal("read") }),
    z.strictObject({ ...businessAccess, action: z.literal("see_contact") }),
    z.strictObject({
      ...businessAccess,
      action: z.literal("respond"),
      response: z.enum(["will_contact", "interested", "declined"]).nullable(),
      message: text(160)
    })
  ])
  .refine(({ token, recipientId }) => Boolean(token) !== Boolean(recipientId));

export type BusinessAction = z.infer<typeof businessActionSchema>;

/** Repete no servidor todas as regras do formulário. */
export function getRequestErrors(
  draft: ServiceRequestDraft
): ServiceRequestErrors {
  const errors = Object.assign(
    {},
    ...REQUEST_STEPS.map((_, index) => getStepErrors(index + 1, draft))
  ) as ServiceRequestErrors;

  const rows = getDetailOptions(draft.service);
  const details = draft.details ? draft.details.split(", ") : [];
  if (
    details.length > rows.length ||
    details.some((detail) => !rows.flat().includes(detail))
  ) {
    errors.details = "Escolha outra vez as opções do serviço.";
  }
  return errors;
}

/** O conteúdo em base64, só se for mesmo um JPEG. */
export function getPhotoData(photo: string) {
  if (!photo) return null;
  const data = photo.slice(photo.indexOf(",") + 1);
  const bytes = Buffer.from(data, "base64");
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  return isJpeg && bytes.length >= 100 ? bytes.toString("base64") : undefined;
}
