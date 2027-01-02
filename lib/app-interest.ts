import type { Resend } from "resend";
import { z } from "zod";

export const appInterestSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(160, "O email é demasiado longo.")
    .email("Indique um email válido."),
  /** Campo escondido: só os robôs o preenchem. */
  website: z.string().max(200).optional()
});

type Contacts = {
  create: Resend["contacts"]["create"];
  segments: Pick<Resend["contacts"]["segments"], "add">;
};

/**
 * Junta o email à lista da app. Quem já é contacto do Resend, por exemplo de
 * outra montra, também entra na lista. Dá erro se não ficar guardado, para a
 * pessoa não pensar que ficou.
 */
export async function saveAppInterest(
  contacts: Contacts,
  segmentId: string,
  email: string
) {
  const created = await contacts.create({
    email,
    segments: [{ id: segmentId }]
  });

  if (!created.error) return;

  const added = await contacts.segments.add({ email, segmentId });
  if (added.error) {
    throw new Error(
      `O Resend não guardou o contacto: ${created.error.name}, ${added.error.name}`
    );
  }
}
