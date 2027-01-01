import {
  emailButton,
  emailDetails,
  emailLink,
  emailNote,
  emailPanel,
  emailParagraph,
  escapeHtml,
  renderEmail
} from "./template";

const MAX_DESCRIPTION_LENGTH = 200;

export type QuoteRequestToRemind = {
  requester_name: string;
  requester_phone: string | null;
  requester_email: string | null;
  description: string;
  created_at: string;
};

type Params = {
  businessName: string;
  requests: QuoteRequestToRemind[];
  inboxUrl: string;
};

function shorten(text: string) {
  return text.length > MAX_DESCRIPTION_LENGTH
    ? `${text.slice(0, MAX_DESCRIPTION_LENGTH).trimEnd()}…`
    : text;
}

function formatDay(value: string) {
  return new Intl.DateTimeFormat("pt-PT", {
    day: "numeric",
    month: "long",
    timeZone: "Europe/Lisbon"
  }).format(new Date(value));
}

function describeRequest(request: QuoteRequestToRemind) {
  const phone = request.requester_phone;
  const email = request.requester_email;
  const rows: Array<[string, string]> = [
    ["Nome", `<strong>${escapeHtml(request.requester_name)}</strong>`]
  ];
  if (phone) {
    rows.push([
      "Telefone",
      emailLink(escapeHtml(phone), `tel:${phone.replace(/[^\d+]/g, "")}`)
    ]);
  }
  if (email) {
    rows.push([
      "Email",
      emailLink(escapeHtml(email), `mailto:${escapeHtml(email)}`)
    ]);
  }
  rows.push(["Recebido", formatDay(request.created_at)]);

  return (
    emailDetails(rows) +
    emailPanel(
      escapeHtml(shorten(request.description)).replaceAll("\n", "<br>")
    )
  );
}

/** Lembrete único ao negócio, quando um pedido continua marcado como novo. */
export function buildQuoteRequestReminderEmail({
  businessName,
  requests,
  inboxUrl
}: Params) {
  const isSingle = requests.length === 1;
  const title = isSingle
    ? "Já respondeu a este pedido?"
    : `Já respondeu a estes ${requests.length} pedidos?`;
  const waiting = isSingle
    ? "tem um pedido de orçamento que ainda está marcado como novo. Quem pediu pode estar à espera do seu contacto."
    : `tem ${requests.length} pedidos de orçamento que ainda estão marcados como novos. Quem pediu pode estar à espera do seu contacto.`;
  const alreadyReplied = `Se já respondeu, carregue em «Já respondi» na área de cliente ou ignore este email. Não voltamos a lembrar ${isSingle ? "este pedido" : "estes pedidos"}.`;
  const buttonLabel = isSingle ? "Ver o pedido" : "Ver os pedidos";

  return {
    subject: isSingle
      ? `${businessName}: já respondeu a este pedido de orçamento?`
      : `${businessName}: já respondeu a estes ${requests.length} pedidos de orçamento?`,
    html: renderEmail({
      title,
      preheader: "Quem pediu pode estar à espera do seu contacto.",
      content: [
        emailParagraph(`<strong>${escapeHtml(businessName)}</strong> ${waiting}`),
        ...requests.map(describeRequest),
        emailButton(buttonLabel, inboxUrl),
        emailNote(alreadyReplied)
      ].join("")
    }),
    text: `${title}

${businessName} ${waiting}

${requests
  .map((request) =>
    [
      `Nome: ${request.requester_name}`,
      request.requester_phone && `Telefone: ${request.requester_phone}`,
      request.requester_email && `Email: ${request.requester_email}`,
      `Recebido: ${formatDay(request.created_at)}`,
      shorten(request.description)
    ]
      .filter(Boolean)
      .join("\n")
  )
  .join("\n\n")}

${buttonLabel}:
${inboxUrl}

${alreadyReplied}`
  };
}
