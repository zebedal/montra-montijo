import {
  emailButton,
  emailLink,
  emailNote,
  emailParagraph,
  renderEmail
} from "@/lib/emails/template";
import { resend } from "@/lib/resend/server";

type SendWelcomeEmailParams = {
  email: string;
};

export async function sendWelcomeEmail({ email }: SendWelcomeEmailParams) {
  const { data, error } = await resend.emails.send({
    from: "Montra Montijo <geral@montramontijo.pt>",
    to: email,
    subject: "Bem-vindo à Montra Montijo",
    html: renderEmail({
      title: "Bem-vindo à Montra Montijo",
      preheader: "A sua conta foi confirmada. Bem-vindo à Montra Montijo.",
      content: [
        emailParagraph("A sua conta foi confirmada com sucesso."),
        emailParagraph(
          "Já pode criar e gerir o seu negócio, divulgar os seus serviços e fazer parte da comunidade local da Montra Montijo."
        ),
        emailButton(
          "Criar o meu negócio",
          "https://www.montramontijo.pt/criar-negocio"
        ),
        emailNote(
          `Pode gerir os seus negócios, subscrições e dados da conta na ${emailLink("área de cliente", "https://www.montramontijo.pt/area-cliente")}.`
        )
      ].join("")
    }),
    text: `
Bem-vindo à Montra Montijo

A sua conta foi confirmada com sucesso.

Já pode criar e gerir o seu negócio e fazer parte da comunidade local da Montra Montijo.

Criar negócio:
https://www.montramontijo.pt/criar-negocio

Área de cliente:
https://www.montramontijo.pt/area-cliente

Precisa de ajuda?
geral@montramontijo.pt
    `.trim()
  });

  if (error) {
    console.error("Erro ao enviar email de boas-vindas:", error);

    throw new Error("Não foi possível enviar o email de boas-vindas.");
  }

  return data;
}
