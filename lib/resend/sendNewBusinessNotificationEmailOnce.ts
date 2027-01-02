import { MONTRA_EMAIL } from "@/lib/montra-email";
import { sendNewBusinessNotificationEmail } from "@/lib/resend/sendNewBusinessNotificationEmail";
import { sendOncePerBusiness } from "@/lib/resend/sendOncePerBusiness";

type Params = {
  userId: string;
  businessId: string;
  businessName: string;
  businessSlug: string;
  creatorEmail?: string;
  plan: "free" | "featured" | "premium";
};

const EMAIL_TYPE = "admin_new_business";

export async function sendNewBusinessNotificationEmailOnce({
  userId,
  businessId,
  businessName,
  businessSlug,
  creatorEmail,
  plan
}: Params) {
  return sendOncePerBusiness({
    emailType: EMAIL_TYPE,
    userId,
    businessId,
    email: MONTRA_EMAIL,
    send: () =>
      sendNewBusinessNotificationEmail({
        businessName,
        businessSlug,
        creatorEmail,
        plan
      })
  });
}
