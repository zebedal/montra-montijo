import { sendSubscriptionCancelledEmail } from "@/lib/resend/sendSubscriptionCancelledEmail";
import type { PaidBusinessPlan } from "@/lib/business-plan";
import { sendOncePerBusiness } from "@/lib/resend/sendOncePerBusiness";

type SendSubscriptionCancelledEmailOnceParams = {
  userId: string;
  businessId: string;
  email: string;
  businessName: string;
  businessSlug: string;
  plan: PaidBusinessPlan;
  paymentFailed: boolean;
};

const EMAIL_TYPE = "subscription_cancelled";

export async function sendSubscriptionCancelledEmailOnce({
  userId,
  businessId,
  email,
  businessName,
  businessSlug,
  plan,
  paymentFailed
}: SendSubscriptionCancelledEmailOnceParams) {
  return sendOncePerBusiness({
    emailType: EMAIL_TYPE,
    userId,
    businessId,
    email,
    send: () =>
      sendSubscriptionCancelledEmail({
        email,
        businessName,
        businessSlug,
        plan,
        paymentFailed
      })
  });
}
