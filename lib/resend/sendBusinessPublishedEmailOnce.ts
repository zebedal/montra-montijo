import { sendBusinessPublishedEmail } from "@/lib/resend/sendBusinessPublishedEmail";
import { sendOncePerBusiness } from "@/lib/resend/sendOncePerBusiness";

type SendBusinessPublishedEmailOnceParams = {
  userId: string;
  businessId: string;
  email: string;
  businessName: string;
  businessSlug: string;
  plan: "free" | "featured" | "premium";
};

const EMAIL_TYPE = "business_published";

export async function sendBusinessPublishedEmailOnce({
  userId,
  businessId,
  email,
  businessName,
  businessSlug,
  plan
}: SendBusinessPublishedEmailOnceParams) {
  return sendOncePerBusiness({
    emailType: EMAIL_TYPE,
    userId,
    businessId,
    email,
    send: () =>
      sendBusinessPublishedEmail({
        email,
        businessName,
        businessSlug,
        plan
      })
  });
}
