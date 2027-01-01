import {
  emailButton,
  emailLink,
  emailNote,
  emailParagraph,
  renderEmail
} from "@/lib/emails/template";
import { resend } from "@/lib/resend/server";
import { MONTRA_SENDER, MONTRA_EMAIL } from "@/lib/montra-email";
import { TERRA } from "@/lib/terra";
import { getSiteUrl } from "@/lib/site-url";

type SendWelcomeEmailParams = {
  email: string;
};

export async function sendWelcomeEmail({ email }: SendWelcomeEmailParams) {
  const { data, error } = await resend.emails.send({
    from: MONTRA_SENDER,
    to: email,
    subject: `Bem-vindo à ${TERRA.siteName}`,
    html: renderEmail({
      title: `Bem-vindo à ${TERRA.siteName}`,
      preheader: `A sua conta foi confirmada. Bem-vindo à ${TERRA.siteName}.`,
      content: [
        emailParagraph("A sua conta foi confirmada com sucesso."),
        emailParagraph(
          `Já pode criar e gerir o seu negócio, divulgar os seus serviços e fazer parte da comunidade local da ${TERRA.siteName}.`
        ),
        emailButton(
          "Criar o meu negócio",
          `${getSiteUrl()}/criar-negocio`
        ),
        emailNote(
          `Pode gerir os seus negócios, subscrições e dados da conta na ${emailLink("área de cliente", `${getSiteUrl()}/area-cliente`)}.`
        )
      ].join("")
    }),
    text: `
Bem-vindo à ${TERRA.siteName}

A sua conta foi confirmada com sucesso.

Já pode criar e gerir o seu negócio e fazer parte da comunidade local da ${TERRA.siteName}.

Criar negócio:
${getSiteUrl()}/criar-negocio

Área de cliente:
${getSiteUrl()}/area-cliente

Precisa de ajuda?
${MONTRA_EMAIL}
    `.trim()
  });

  if (error) {
    console.error("Erro ao enviar email de boas-vindas:", error);

    throw new Error("Não foi possível enviar o email de boas-vindas.");
  }

  return data;
}
