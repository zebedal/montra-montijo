import { z } from "zod";

const text = (max: number) =>
  z
    .string()
    .trim()
    // Um erro pode trazer o que a pessoa escreveu.
    .transform((value) =>
      value
        .replace(/[^\s@"'<>]+@[^\s@"'<>]+/g, "[email]")
        .replace(/\beyJ[\w-]+\.[\w-]+\.[\w-]*/g, "[sessão]")
        .replace(/\b(?:\+351\s?)?[239]\d{2}\s?\d{3}\s?\d{3}\b/g, "[telefone]")
        .slice(0, max)
    );

export const appErrorSchema = z.object({
  message: text(300).refine(Boolean),
  stack: text(3000).default(""),
  screen: text(100).default(""),
  version: text(20).default(""),
  system: text(40).default("")
});

export type AppError = z.infer<typeof appErrorSchema>;

/** No máximo, este número de avisos por dia, por muitas pessoas que falhem. */
export const MAX_APP_ERROR_EMAILS = 5;

/**
 * Cada erro calha sempre num dos lugares do dia e o Resend só aceita um email
 * por lugar. Assim não é preciso guardar nada na base de dados.
 */
export function getAppErrorKey({ message, version }: AppError, day: string) {
  let sum = 0;
  for (const letter of `${version} ${message}`) {
    sum = (sum * 31 + letter.codePointAt(0)!) % 1_000_003;
  }
  return `app_error/${day}/${sum % MAX_APP_ERROR_EMAILS}`;
}
