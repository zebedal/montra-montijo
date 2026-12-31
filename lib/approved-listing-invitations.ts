/**
 * Fichas cujo convite o Sérgio aprovou em 31/12/2026, para enviar uma única vez
 * no dia indicado. Não acrescentes negócios sem nova aprovação.
 */
export const APPROVED_INVITATION_DATE = "2027-01-04";

export const APPROVED_INVITATION_SLUGS = [
  "calhambeq-sarilhos-grandes",
  "centro-veterinario-dr-jose-leite-montijo",
  "clinica-medica-de-pegoes-pegoes",
  "clinica-veiga-montijo",
  "farmacia-forum-montijo-montijo",
  "florisul-flores-ribeirinhas-do-sul-montijo",
  "fotoarte-montijo",
  "haus-mediacao-imobiliaria-montijo",
  "kilomat-montijo",
  "lusocare-montijo-montijo",
  "monticlinica-montijo",
  "sousa-santos-montijo"
];

export function isApprovedInvitationDate(now: Date) {
  // O formato sueco escreve a data como AAAA-MM-DD.
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Lisbon"
  }).format(now);

  return today === APPROVED_INVITATION_DATE;
}
