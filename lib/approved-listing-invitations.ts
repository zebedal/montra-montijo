type InvitationBatch = { date: string; slugs: string[] };

/**
 * Fichas cujo convite o Sérgio aprovou em 31/12/2026, para enviar uma única vez
 * no dia indicado. Não acrescentes negócios sem nova aprovação.
 */
export const APPROVED_INVITATION_BATCHES: InvitationBatch[] = [
  {
    date: "2027-01-04",
    slugs: [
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
    ]
  },
  {
    date: "2027-01-11",
    slugs: [
      "aldeia-da-pequenada-montijo",
      "cool-flowers-montijo",
      "infantario-o-saltitao-montijo",
      "jb-pneus-montijo",
      "stand-raul-marcal-montijo",
      "turimonti-montijo",
      "hipolimpa-montijo",
      "hozon-montijo",
      "janelas-garcia-montijo",
      "pison-express-montijo",
      "quali-pro-montijo",
      "shower-smile-montijo"
    ]
  }
];

const CONTACT_BENEFIT =
  "Com a ficha completa, quem procura este serviço fica a conhecer o seu trabalho e a saber como o contactar.";
const CONSTRUCTION_DEMAND = `Em 2026, encontrámos 17 pedidos de obras em cinco grupos de Facebook do Montijo. ${CONTACT_BENEFIT}`;
const MOVING_DEMAND = `Em 2026, encontrámos 6 pedidos de mudanças e transportes em cinco grupos de Facebook do Montijo. ${CONTACT_BENEFIT}`;

/** Parágrafo aprovado só para as fichas de obras e de mudanças. */
const DEMAND_NOTES: Record<string, string> = {
  "hozon-montijo": CONSTRUCTION_DEMAND,
  "quali-pro-montijo": CONSTRUCTION_DEMAND,
  "shower-smile-montijo": CONSTRUCTION_DEMAND,
  "pison-express-montijo": MOVING_DEMAND
};

export function getInvitationDemandNote(slug: string): string | null {
  return DEMAND_NOTES[slug] ?? null;
}

/** As fichas a convidar hoje, na hora de Lisboa. Fora dos dias aprovados, nenhuma. */
export function getApprovedInvitationSlugs(now: Date): string[] {
  // O formato sueco escreve a data como AAAA-MM-DD.
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Lisbon"
  }).format(now);

  return (
    APPROVED_INVITATION_BATCHES.find((batch) => batch.date === today)?.slugs ??
    []
  );
}
