import { formatFreeMonthEnd } from "../free-month";
import { describeActivity } from "../monthly-report";
import {
  emailButton,
  emailPanel,
  emailParagraph,
  escapeHtml,
  renderEmail
} from "./template";

type Params = {
  businessName: string;
  endsAt: string;
  pageViews: number;
  interactions: number;
  choosePlanUrl: string;
};

export function buildFreeMonthEndingEmail({
  businessName,
  endsAt,
  pageViews,
  interactions,
  choosePlanUrl
}: Params) {
  const safeBusinessName = escapeHtml(businessName);
  const endDate = formatFreeMonthEnd(endsAt);
  const activity =
    pageViews > 0 || interactions > 0
      ? describeActivity(pageViews, interactions)
      : null;
  const whatHappens =
    "Não tem de fazer nada. Nesse dia, a ficha volta ao plano Gratuito, sem qualquer cobrança, e mantém os contactos, as fotografias e os horários.";
  const offer =
    "Se quiser continuar a aparecer antes dos negócios gratuitos e a ver as estatísticas, o Destaque custa 4,99 € por mês e pode cancelar quando quiser. A mensalidade começa no dia em que o ativar.";

  return {
    subject: `O mês de Destaque de ${businessName} termina a ${endDate}`,
    html: renderEmail({
      title: `O seu mês de Destaque termina a ${endDate}`,
      preheader: "Não tem de fazer nada e não há qualquer cobrança.",
      content: [
        emailParagraph(
          `O mês de Destaque que oferecemos a <strong>${safeBusinessName}</strong> está a chegar ao fim.`
        ),
        activity
          ? emailPanel(
              `<strong>Desde o início do mês grátis</strong><br>${activity}`
            )
          : "",
        emailParagraph(whatHappens),
        emailParagraph(offer),
        emailButton("Continuar com o Destaque", choosePlanUrl)
      ].join("")
    }),
    text: [
      `O seu mês de Destaque termina a ${endDate}`,
      `O mês de Destaque que oferecemos a ${businessName} está a chegar ao fim.`,
      activity ? `Desde o início do mês grátis: ${activity}.` : "",
      whatHappens,
      offer,
      `Continuar com o Destaque:\n${choosePlanUrl}`
    ]
      .filter(Boolean)
      .join("\n\n")
  };
}
