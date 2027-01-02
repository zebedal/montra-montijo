import "server-only";

import { resend } from "@/lib/resend/server";
import { sendOncePerBusiness } from "@/lib/resend/sendOncePerBusiness";
import { MONTRA_SENDER } from "@/lib/montra-email";

type Params = {
  /** Único por negócio. Inclui o id do pedido a que o email diz respeito. */
  emailType: string;
  userId: string;
  businessId: string;
  to: string;
  message: { subject: string; html: string; text: string };
};

/** Envia um email já escrito, uma só vez por negócio e tipo. */
export async function sendReservedEmailOnce({
  emailType,
  userId,
  businessId,
  to,
  message
}: Params) {
  await sendOncePerBusiness({
    emailType,
    userId,
    businessId,
    email: to,
    send: async () => {
      const { error } = await resend.emails.send({
        from: MONTRA_SENDER,
        to,
        ...message
      });
      if (error) throw new Error(`Erro ao enviar ${emailType}: ${error.message}`);
    }
  });
}
