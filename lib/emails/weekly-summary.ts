import {
  emailButton,
  emailDetails,
  emailPanel,
  emailParagraph,
  escapeHtml,
  renderEmail
} from "./template";
import { TERRA } from "@/lib/terra";

export type WeeklySummary = {
  periodLabel: string;
  newAccounts: number;
  totalAccounts: number;
  /** Negócios criados pelos próprios donos. */
  newOwnerBusinesses: string[];
  /** Fichas criadas pela Montra. */
  newMontraBusinesses: number;
  newClaims: string[];
  pendingClaims: number;
  /** Um nome por pedido, por isso pode repetir-se. */
  quoteRequests: string[];
  activatedPlans: string[];
  cancelledPlans: string[];
  failedRenewals: string[];
  payingBusinesses: number;
  pageViews: number;
  previousPageViews: number;
  interactions: number;
  topBusinesses: { name: string; views: number }[];
};

function countNames(names: string[]) {
  const counts = new Map<string, number>();
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);

  return [...counts].map(([name, count]) =>
    count > 1 ? `${name} (${count})` : name
  );
}

function withNames(names: string[]) {
  return names.length > 0
    ? `${names.length}: ${countNames(names).join(", ")}`
    : "0";
}

export function buildWeeklySummaryEmail(
  summary: WeeklySummary,
  adminClaimsUrl: string
) {
  const pending =
    summary.pendingClaims === 1
      ? "Há 1 reivindicação à espera da sua decisão."
      : `Há ${summary.pendingClaims} reivindicações à espera da sua decisão.`;
  const hasPending = summary.pendingClaims > 0;

  const rows: Array<[label: string, value: string]> = [
    ["Contas novas", `${summary.newAccounts} (total: ${summary.totalAccounts})`],
    ["Negócios criados por donos", withNames(summary.newOwnerBusinesses)],
    ["Fichas criadas pela Montra", String(summary.newMontraBusinesses)],
    ["Fichas reclamadas", withNames(summary.newClaims)],
    ["Pedidos de orçamento", withNames(summary.quoteRequests)],
    ["Planos ativados", withNames(summary.activatedPlans)],
    ["Cancelamentos", withNames(summary.cancelledPlans)],
    ["Mensalidades recusadas", withNames(summary.failedRenewals)],
    ["Clientes pagantes", String(summary.payingBusinesses)],
    [
      "Visitas às fichas",
      `${summary.pageViews} (semana anterior: ${summary.previousPageViews})`
    ],
    ["Cliques em contactos e ligações", String(summary.interactions)]
  ];
  const top = summary.topBusinesses.map(
    ({ name, views }) => `${name}: ${views}`
  );

  return {
    subject: `Resumo da semana: ${summary.periodLabel}`,
    html: renderEmail({
      title: "Resumo da semana",
      preheader: `${summary.newAccounts} contas novas, ${summary.newClaims.length} fichas reclamadas e ${summary.pageViews} visitas às fichas.`,
      content: [
        emailParagraph(`A ${TERRA.siteName} de ${summary.periodLabel}.`),
        hasPending ? emailPanel(`<strong>${pending}</strong>`) : "",
        hasPending ? emailButton("Analisar reivindicações", adminClaimsUrl) : "",
        emailDetails(rows.map(([label, value]) => [label, escapeHtml(value)])),
        top.length > 0
          ? emailPanel(
              `<strong>Fichas mais vistas</strong><br>${top.map(escapeHtml).join("<br>")}`
            )
          : ""
      ].join(""),
      footer: `Aviso interno da ${TERRA.siteName}.`
    }),
    text: [
      "Resumo da semana",
      `A ${TERRA.siteName} de ${summary.periodLabel}.`,
      hasPending ? `${pending}\n${adminClaimsUrl}` : "",
      rows.map(([label, value]) => `${label}: ${value}`).join("\n"),
      top.length > 0 ? `Fichas mais vistas\n${top.join("\n")}` : ""
    ]
      .filter(Boolean)
      .join("\n\n")
  };
}
