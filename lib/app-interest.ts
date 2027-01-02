import type { Resend } from "resend";
import { z } from "zod";

export const appInterestSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(160, "O email é demasiado longo.")
    .email("Indique um email válido."),
  wantsToTest: z.boolean().default(false),
  /** Campo escondido: só os robôs o preenchem. */
  website: z.string().max(200).optional()
});

type Contacts = {
  create: Resend["contacts"]["create"];
  update: Resend["contacts"]["update"];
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
  { email, wantsToTest }: { email: string; wantsToTest: boolean }
) {
  const properties = wantsToTest ? { app_testar_android: "sim" } : undefined;
  const created = await contacts.create({
    email,
    segments: [{ id: segmentId }],
    properties
  });

  if (!created.error) return;

  const added = await contacts.segments.add({ email, segmentId });
  if (added.error) {
    throw new Error(
      `O Resend não guardou o contacto: ${created.error.name}, ${added.error.name}`
    );
  }

  if (properties) {
    const updated = await contacts.update({ email, properties });
    if (updated.error) {
      throw new Error(`O Resend não guardou a escolha: ${updated.error.name}`);
    }
  }
}
