import "server-only";

import { getInvitationDemandNote } from "@/lib/approved-listing-invitations";
import {
  emailButton,
  emailLink,
  emailPanel,
  emailParagraph,
  escapeHtml,
  renderEmail
} from "@/lib/emails/template";
import { MONTRA_EMAIL, MONTRA_SENDER } from "@/lib/montra-email";
import { resend } from "@/lib/resend/server";
import { getSiteUrl } from "@/lib/site-url";
import { TERRA } from "@/lib/terra";
import { THEME } from "@/terra/theme";

const COLORS = THEME.email;

type Params = {
  email: string;
  businessId: string;
  businessName: string;
  businessSlug: string;
  businessDetails?: string;
  /** Só quando a ficha pode mesmo receber o mês grátis. */
  offersFreeMonth: boolean;
};

const FREE_MONTH_OFFER =
  "Quando confirmarmos o pedido, oferecemos-lhe 30 dias de Destaque, sem cartão e sem cobrança no fim: a ficha aparece antes das gratuitas.";

const PHOTO_REQUEST =
  `Quer que a sua página tenha fotografias? Responda a este email com 3 a 5 fotos do seu negócio, de preferência sem clientes reconhecíveis, e com a frase: «Tenho direito a usar estas fotografias e autorizo a ${TERRA.siteName} a publicá-las na página do meu negócio.» Pode pedir para as retirar quando quiser. Se reivindicar a página, também pode carregá-las diretamente.`;

export async function sendBusinessListingInvitationEmail({
  email,
  businessId,
  businessName,
  businessSlug,
  businessDetails,
  offersFreeMonth
}: Params) {
  const businessUrl = `${getSiteUrl()}/negocio/${businessSlug}`;
  const claimUrl = `${businessUrl}?claim=${encodeURIComponent(businessId)}`;
  const demandNote = getInvitationDemandNote(businessSlug);
  const safeBusinessName = escapeHtml(businessName);

  const { data, error } = await resend.emails.send({
    from: MONTRA_SENDER,
    to: email,
    subject: `O seu negócio já está na ${TERRA.siteName}`,
    text: `Bom dia,

A ${TERRA.siteName} é um diretório criado para dar visibilidade ao comércio local. Fizemos uma ficha para o seu negócio com informação pública:

${[businessName, businessDetails].filter(Boolean).join("\n")}
${businessUrl}
${demandNote ? `\n${demandNote}\n` : ""}
Se é o responsável, pode ficar com a ficha gratuitamente e passar a gerir as fotografias, os horários e os contactos. Basta criar uma conta e enviar o pedido. Nós confirmamos e passamos-lhe o acesso.
${offersFreeMonth ? `\n${FREE_MONTH_OFFER}\n` : ""}
Reivindicar a minha ficha:
${claimUrl}

${PHOTO_REQUEST}

Se algo estiver errado, responda a este email e nós corrigimos.

Com os melhores cumprimentos,
${TERRA.siteName}

Este é o único convite que lhe enviamos. Usámos o contacto público do negócio. Se não quer receber mais emails nossos ou prefere que a ficha seja removida, responda «Não contactar» ou «Remover», ou escreva para ${MONTRA_EMAIL}.`,
    html: renderEmail({
      title: `O seu negócio já está na ${TERRA.siteName}`,
      preheader: `Veja a ficha de ${safeBusinessName} e passe a geri-la gratuitamente.`,
      content: [
        emailParagraph("Bom dia,"),
        emailParagraph(
          `A ${TERRA.siteName} é um diretório criado para dar visibilidade ao comércio local. Fizemos uma ficha para o seu negócio com informação pública:`
        ),
        emailPanel(
          `<strong style="font-size:18px;color:${COLORS.strong};">${safeBusinessName}</strong><br>${
            businessDetails ? `${escapeHtml(businessDetails)}<br>` : ""
          }${emailLink("Ver a ficha", businessUrl)}`
        ),
        demandNote ? emailParagraph(demandNote) : "",
        emailParagraph(
          "Se é o responsável, pode ficar com a ficha gratuitamente e passar a gerir as fotografias, os horários e os contactos. Basta criar uma conta e enviar o pedido. Nós confirmamos e passamos-lhe o acesso."
        ),
        offersFreeMonth ? emailParagraph(FREE_MONTH_OFFER) : "",
        emailButton("Reivindicar a minha ficha", claimUrl),
        emailParagraph(PHOTO_REQUEST),
        emailParagraph(
          "Se algo estiver errado, responda a este email e nós corrigimos."
        ),
        emailParagraph(
          `Com os melhores cumprimentos,<br><strong>${TERRA.siteName}</strong>`
        )
      ].join(""),
      footer: `Este é o único convite que lhe enviamos. Usámos o contacto público do negócio. Se não quer receber mais emails nossos ou prefere que a ficha seja removida, responda «Não contactar» ou «Remover», ou escreva para ${emailLink(MONTRA_EMAIL, `mailto:${MONTRA_EMAIL}`)}.`
    })
  });

  if (error) {
    throw new Error(`Erro ao enviar convite de reivindicação: ${error.message}`);
  }

  return data;
}
