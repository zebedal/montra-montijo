import "server-only";

import { getAppErrorKey, type AppError } from "@/lib/app-error";
import {
  emailDetails,
  emailParagraph,
  escapeHtml,
  renderEmail
} from "@/lib/emails/template";
import { getLisbonDate } from "@/lib/lisbon-date";
import { MONTRA_EMAIL, MONTRA_SENDER } from "@/lib/montra-email";
import { resend } from "@/lib/resend/server";
import { TERRA } from "@/lib/terra";

export async function sendAppErrorEmail(appError: AppError) {
  const { error } = await resend.emails.send(
    {
      from: MONTRA_SENDER,
      to: MONTRA_EMAIL,
      subject: `A app falhou: ${appError.message.slice(0, 80)}`,
      html: renderEmail({
        title: "A app falhou a alguém",
        preheader: escapeHtml(appError.message),
        content: [
          emailParagraph(
            "Uma pessoa viu o ecrã de erro da app. Este aviso não diz quem foi. O mesmo erro só avisa uma vez por dia."
          ),
          emailDetails([
            ["Erro", escapeHtml(appError.message)],
            ["Ecrã", escapeHtml(appError.screen || "Não se sabe")],
            ["Versão da app", escapeHtml(appError.version || "Não se sabe")],
            ["Telemóvel", escapeHtml(appError.system || "Não se sabe")],
            ["Onde", escapeHtml(appError.stack || "Não se sabe")]
          ])
        ].join(""),
        footer: `Aviso interno da ${TERRA.siteName}.`
      })
    },
    { idempotencyKey: getAppErrorKey(appError, getLisbonDate()) }
  );

  // O lugar de hoje já foi usado: é o limite a funcionar.
  const isLimit =
    error?.name === "invalid_idempotent_request" ||
    error?.name === "concurrent_idempotent_requests";
  if (error && !isLimit) {
    throw new Error(error.message);
  }
}
