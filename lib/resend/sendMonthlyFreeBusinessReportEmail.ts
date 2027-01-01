import "server-only";

import {
  emailButton,
  emailLink,
  emailNote,
  emailPanel,
  escapeHtml,
  renderEmail
} from "@/lib/emails/template";
import { getBusinessPlanLabel, isPaidBusinessPlan } from "@/lib/business-plan";
import {
  describeActivity,
  getChoosePlanPath,
  shouldSuggestFeaturedPlan
} from "@/lib/monthly-report";
import { resend } from "@/lib/resend/server";
import { getMonthlyReportSiteUrl } from "@/lib/resend/monthlyReportPreferences";
import { TERRA } from "@/lib/terra";
import { MONTRA_SENDER } from "@/lib/montra-email";
import { THEME } from "@/terra/theme";

const COLORS = THEME.email;

export type MonthlyReportRecommendation = {
  title: string;
  description: string;
  ctaLabel: string;
};

export type MonthlyReportInsights = {
  previousPageViews: number;
  previousInteractions: number;
  pageViewsChangePercent: number | null;
  interactionsChangePercent: number | null;
  engagementRate: number;
  breakdown: Array<{ label: string; count: number }>;
  topAction: { label: string; count: number } | null;
  busiestDay: { label: string; count: number } | null;
  weeklyPageViews: Array<{ label: string; count: number }>;
  milestone: string | null;
};

type SendMonthlyFreeBusinessReportEmailParams = {
  email: string;
  businessName: string;
  businessSlug: string;
  periodLabel: string;
  pageViews: number;
  interactions: number;
  directionsClicks: number;
  businessId: string;
  plan?: "free" | "featured" | "premium";
  insights?: MonthlyReportInsights;
  recommendations?: MonthlyReportRecommendation[];
  isTest?: boolean;
  unsubscribeUrl?: string;
};

export async function sendMonthlyFreeBusinessReportEmail({
  email,
  businessName,
  businessSlug,
  periodLabel,
  pageViews,
  interactions,
  directionsClicks,
  businessId,
  plan = "free",
  insights,
  recommendations = [],
  isTest = false,
  unsubscribeUrl
}: SendMonthlyFreeBusinessReportEmailParams) {
  const siteUrl = getMonthlyReportSiteUrl();

  const choosePlanUrl = `${siteUrl}${getChoosePlanPath(businessId)}`;
  const editBusinessUrl = `${siteUrl}/area-cliente/negocio/${encodeURIComponent(
    businessId
  )}/editar`;
  const businessUrl = `${siteUrl}/negocio/${encodeURIComponent(businessSlug)}`;
  const statisticsUrl = `${siteUrl}/area-cliente/negocio/${encodeURIComponent(
    businessSlug
  )}/estatisticas`;
  const reportPreferencesUrl =
    unsubscribeUrl ?? `${siteUrl}/cancelar-relatorios?status=test`;

  const safeBusinessName = escapeHtml(businessName);
  const safePeriodLabel = escapeHtml(periodLabel);
  const safeRecommendations = recommendations.slice(0, 2).map((item) => ({
    title: escapeHtml(item.title),
    description: escapeHtml(item.description)
  }));
  const testText = isTest
    ? "EMAIL DE TESTE — não foi registado como envio mensal\n\n"
    : "";
  const hasActivity = pageViews > 0 || interactions > 0;
  const activityTitle = hasActivity
    ? `A página de ${safeBusinessName} teve atividade`
    : `Ainda não registámos atividade em ${safeBusinessName}`;
  const activityDescription = hasActivity
    ? `Potenciais clientes continuam a encontrar o seu negócio na ${TERRA.siteName}.`
    : "Não foram registadas visualizações ou interações durante este período.";
  const isPaid = isPaidBusinessPlan(plan);
  const suggestFeatured = shouldSuggestFeaturedPlan({
    plan,
    pageViews,
    interactions
  });
  const activitySummary = describeActivity(pageViews, interactions);
  const completeProfileText = isPaid
    ? `O perfil está bem preenchido. Mantenha a informação atualizada para aproveitar a visibilidade do Plano ${getBusinessPlanLabel(plan)}.`
    : "O perfil está bem preenchido. Mantenha a informação atualizada para quem o visita.";
  const suggestionTitle = "Quer chegar a mais pessoas?";
  const suggestionText = `A sua página teve ${activitySummary} neste período. Com o Plano Destaque, aparece antes das páginas gratuitas nas listagens, roda na página inicial e vê como os clientes o contactam. Custa 4,99\u00a0€ por mês, sem fidelização.`;
  // A primeira melhoria do perfil é gratuita e vem antes de qualquer plano.
  const mainAction =
    recommendations.length > 0
      ? { label: recommendations[0].ctaLabel, url: editBusinessUrl }
      : isPaid
        ? { label: "Consultar estatísticas detalhadas", url: statisticsUrl }
        : suggestFeatured
          ? { label: "Conhecer o Plano Destaque", url: choosePlanUrl }
          : { label: "Ver a página do negócio", url: businessUrl };
  const formatTrend = (value: number | null) => {
    if (value === null) return "Novo neste período";
    if (value > 0) return `↑ ${value}%`;
    if (value < 0) return `↓ ${Math.abs(value)}%`;
    return "Sem alteração";
  };
  const channelRows =
    insights?.breakdown.filter((item) => item.count > 0) ?? [];
  const maxWeeklyViews = Math.max(
    1,
    ...(insights?.weeklyPageViews.map((item) => item.count) ?? [1])
  );

  const { data, error } = await resend.emails.send({
    from: MONTRA_SENDER,
    to: email,
    subject: `${isTest ? "[TESTE] " : ""}${businessName}: atividade da página em ${periodLabel}`,
    headers: {
      "List-Unsubscribe": `<${reportPreferencesUrl}>`
    },
    html: renderEmail({
      title: activityTitle,
      preheader: `${safeBusinessName} teve ${activitySummary} em ${safePeriodLabel}.`,
      content: `
                      ${
                        isTest
                          ? `<p style="margin:20px 0 0;padding:10px 14px;border-radius:8px;background:#fff7ed;color:#9a3412;font-size:13px;line-height:1.5;font-weight:700;">EMAIL DE TESTE: não foi registado como envio mensal</p>`
                          : ""
                      }
                      ${emailNote(`Resumo de ${safePeriodLabel}`)}
                      <p style="margin:22px 0 0;font-size:16px;line-height:1.75;color:#4b5563;">
                        ${activityDescription}
                      </p>

                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;margin:30px 0;border-collapse:separate;border-spacing:0;">
                        <tr>
                          <td width="49%" align="center" style="padding:22px 12px;background:${COLORS.panel};border:1px solid ${COLORS.panelLine};border-radius:14px;">
                            <div style="font-size:34px;line-height:1;font-weight:750;color:${COLORS.link};">${pageViews}</div>
                            <div style="margin-top:9px;font-size:13px;line-height:1.4;color:#4b5563;">Visualizações da página</div>
                          </td>

                          <td width="12" style="font-size:0;">&nbsp;</td>
                          <td width="49%" align="center" style="padding:22px 12px;background:#f9fafb;border:1px solid #e5e7eb;border-radius:14px;">
                            <div style="font-size:34px;line-height:1;font-weight:750;color:#111827;">${interactions}</div>
                            <div style="margin-top:9px;font-size:13px;line-height:1.4;color:#4b5563;">Interações com contactos</div>
                          </td>
                        </tr>
                      </table>

                      <p style="margin:-12px 0 30px;font-size:14px;line-height:1.6;color:#4b5563;">
                        Cliques na morada para consultar o mapa: <strong style="color:#111827;">${directionsClicks}</strong>
                      </p>

                      ${
                        isPaid && insights
                          ? `
                            ${
                              insights.milestone
                                ? `<div style="margin:0 0 24px;padding:14px 18px;border-radius:12px;background:${COLORS.panel};border:1px solid ${COLORS.highlightLine};color:${COLORS.strong};font-size:15px;line-height:1.5;font-weight:700;">${escapeHtml(insights.milestone)}</div>`
                                : ""
                            }

                            <h2 style="margin:0 0 16px;font-size:20px;line-height:1.4;color:#111827;">Evolução da atividade</h2>
                            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 28px;border-collapse:collapse;font-size:14px;line-height:1.5;">
                              <tr>
                                <td style="padding:12px 0;border-bottom:1px solid #e5e7eb;color:#4b5563;">Visualizações</td>
                                <td align="right" style="padding:12px 0;border-bottom:1px solid #e5e7eb;font-weight:700;color:#111827;">${formatTrend(insights.pageViewsChangePercent)}</td>
                              </tr>
                              <tr>
                                <td style="padding:12px 0;border-bottom:1px solid #e5e7eb;color:#4b5563;">Interações</td>
                                <td align="right" style="padding:12px 0;border-bottom:1px solid #e5e7eb;font-weight:700;color:#111827;">${formatTrend(insights.interactionsChangePercent)}</td>
                              </tr>
                              <tr>
                                <td style="padding:12px 0;color:#4b5563;">Interações por visualização</td>
                                <td align="right" style="padding:12px 0;font-weight:700;color:#111827;">${insights.engagementRate.toLocaleString("pt-PT")}%</td>
                              </tr>
                            </table>

                            ${
                              channelRows.length > 0
                                ? `
                                  <h2 style="margin:0 0 12px;font-size:20px;line-height:1.4;color:#111827;">Como contactaram o negócio</h2>
                                  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 28px;border-collapse:collapse;font-size:14px;line-height:1.5;">
                                    ${channelRows
                                      .map(
                                        (item) => `
                                          <tr>
                                            <td style="padding:10px 0;border-bottom:1px solid #f3f4f6;color:#4b5563;">${escapeHtml(item.label)}</td>
                                            <td align="right" style="padding:10px 0;border-bottom:1px solid #f3f4f6;font-weight:700;color:#111827;">${item.count}</td>
                                          </tr>
                                        `
                                      )
                                      .join("")}
                                  </table>
                                `
                                : ""
                            }

                            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 28px;border-collapse:separate;border-spacing:0 10px;">
                              ${
                                insights.topAction
                                  ? `<tr><td style="padding:16px;background:#f9fafb;border-radius:12px;font-size:14px;line-height:1.6;color:#4b5563;"><strong style="display:block;color:#111827;">Ação mais procurada</strong>${escapeHtml(insights.topAction.label)} · ${insights.topAction.count} clique${insights.topAction.count === 1 ? "" : "s"}</td></tr>`
                                  : ""
                              }
                              ${
                                insights.busiestDay
                                  ? `<tr><td style="padding:16px;background:#f9fafb;border-radius:12px;font-size:14px;line-height:1.6;color:#4b5563;"><strong style="display:block;color:#111827;">Dia com mais atividade</strong>${escapeHtml(insights.busiestDay.label)} · ${insights.busiestDay.count} evento${insights.busiestDay.count === 1 ? "" : "s"}</td></tr>`
                                  : ""
                              }
                            </table>

                            <h2 style="margin:0 0 14px;font-size:20px;line-height:1.4;color:#111827;">Visualizações por semana</h2>
                            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 30px;border-collapse:collapse;font-size:13px;line-height:1.4;">
                              ${insights.weeklyPageViews
                                .map(
                                  (item) => `
                                    <tr>
                                      <td style="width:72px;padding:7px 10px 7px 0;color:#6b7280;">${escapeHtml(item.label)}</td>
                                      <td style="padding:7px 0;">
                                        <div style="height:9px;background:#e5e7eb;border-radius:999px;overflow:hidden;">
                                          <div style="width:${Math.round((item.count / maxWeeklyViews) * 100)}%;height:9px;background:${COLORS.button};border-radius:999px;"></div>
                                        </div>
                                      </td>
                                      <td align="right" style="width:36px;padding:7px 0 7px 10px;font-weight:700;color:#111827;">${item.count}</td>
                                    </tr>
                                  `
                                )
                                .join("")}
                            </table>
                          `
                          : ""
                      }

                      ${
                        safeRecommendations.length > 0
                          ? `
                            <h2 style="margin:0 0 16px;font-size:20px;line-height:1.4;color:#111827;">
                              ${hasActivity ? "Aproveite melhor esta atividade" : "Prepare o perfil para receber visitantes"}
                            </h2>

                            ${safeRecommendations
                              .map(
                                (item) => `
                                  <div style="margin:0 0 12px;padding:18px;background:#f9fafb;border:1px solid #e5e7eb;border-radius:12px;">
                                    <div style="font-size:15px;line-height:1.5;font-weight:700;color:#111827;">${item.title}</div>
                                    <div style="margin-top:6px;font-size:14px;line-height:1.65;color:#4b5563;">${item.description}</div>
                                  </div>
                                `
                              )
                              .join("")}
                          `
                          : `
                            <p style="margin:0;font-size:16px;line-height:1.75;color:#374151;">
                              ${completeProfileText}
                            </p>
                          `
                      }

                      ${suggestFeatured && recommendations.length === 0 ? emailPanel(`<strong style="display:block;color:${COLORS.strong};">${suggestionTitle}</strong>${suggestionText}`) : ""}
                      ${emailButton(escapeHtml(mainAction.label), mainAction.url)}
                      ${suggestFeatured && recommendations.length > 0 ? emailPanel(`<strong style="display:block;color:${COLORS.strong};">${suggestionTitle}</strong>${suggestionText}<br><br>${emailLink("Conhecer o Plano Destaque", choosePlanUrl)}`) : ""}
                      ${mainAction.url === businessUrl ? "" : emailNote(emailLink("Ver a página do negócio", businessUrl))}
      `,
      footer: `Está a receber este resumo porque publicou este negócio na ${TERRA.siteName}. Se não pretender receber relatórios mensais, ${emailLink("pode cancelar automaticamente", reportPreferencesUrl)}.`
    }),
    text: `
${testText}${hasActivity ? `A página de ${businessName} teve atividade` : `Ainda não registámos atividade em ${businessName}`} em ${periodLabel}

Visualizações da página: ${pageViews}
Interações com contactos: ${interactions}
Cliques na morada para consultar o mapa: ${directionsClicks}

${
  isPaid && insights
    ? `Evolução:
- Visualizações: ${formatTrend(insights.pageViewsChangePercent)}
- Interações: ${formatTrend(insights.interactionsChangePercent)}
- Interações por visualização: ${insights.engagementRate.toLocaleString("pt-PT")}%

${channelRows.length > 0 ? `Canais utilizados:
${channelRows.map((item) => `- ${item.label}: ${item.count}`).join("\n")}` : ""}

${insights.topAction ? `Ação mais procurada: ${insights.topAction.label} (${insights.topAction.count})` : ""}
${insights.busiestDay ? `Dia com mais atividade: ${insights.busiestDay.label} (${insights.busiestDay.count} eventos)` : ""}`
    : ""
}

${
  recommendations.length > 0
    ? `Melhorias recomendadas:\n${recommendations
        .slice(0, 2)
        .map((item) => `- ${item.title}: ${item.description}`)
        .join("\n")}`
    : completeProfileText
}

${suggestFeatured && recommendations.length === 0 ? `${suggestionTitle}\n${suggestionText}\n\n` : ""}${mainAction.label}:
${mainAction.url}

${suggestFeatured && recommendations.length > 0 ? `${suggestionTitle}\n${suggestionText}\n${choosePlanUrl}\n\n` : ""}${mainAction.url === businessUrl ? "" : `Ver a página do negócio:\n${businessUrl}\n`}

Cancelar os relatórios mensais:
${reportPreferencesUrl}
    `.trim()
  });

  if (error) {
    console.error("Erro ao enviar relatório mensal do negócio:", error);
    throw new Error("Não foi possível enviar o relatório mensal do negócio.");
  }

  return data;
}
