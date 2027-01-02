import {
  emailPanel,
  emailParagraph,
  escapeHtml,
  renderEmail
} from "@/lib/emails/template";
import { getStoreLabel, type Store } from "@/lib/store/store-subscription";
import { TERRA } from "@/lib/terra";

/** Só para a Montra: nenhum dos dois pagamentos se cancela sozinho. */
export function buildDoublePaymentEmail({
  businessName,
  store
}: {
  businessName: string;
  store: Store;
}) {
  const intro = `${businessName} tem o plano pago no site e também na app, pela ${getStoreLabel(store)}.`;
  const nextStep =
    "O plano continua ativo pelo pagamento do site. Combine com o dono qual dos dois cancela. O da loja só ele o pode cancelar, nas subscrições do telemóvel.";

  return {
    subject: `Há um negócio a pagar duas vezes: ${businessName}`,
    html: renderEmail({
      title: "Um negócio está a pagar duas vezes",
      preheader: intro,
      content: emailParagraph(escapeHtml(intro)) + emailPanel(nextStep),
      footer: `Aviso interno da ${TERRA.siteName}.`
    }),
    text: `${intro}\n\n${nextStep}`
  };
}
