import { sendSubscriptionCancellationScheduledEmail } from "@/lib/resend/sendSubscriptionCancellationScheduledEmail";
import type { PaidBusinessPlan } from "@/lib/business-plan";
import { sendOncePerBusiness } from "@/lib/resend/sendOncePerBusiness";

type SendSubscriptionCancellationScheduledEmailOnceParams = {
  userId: string;
  businessId: string;
  email: string;
  businessName: string;
  businessSlug: string;
  currentPeriodEnd: string;
  plan: PaidBusinessPlan;
};

const EMAIL_TYPE = "subscription_cancellation_scheduled";

export async function sendSubscriptionCancellationScheduledEmailOnce({
  userId,
  businessId,
  email,
  businessName,
  businessSlug,
  currentPeriodEnd,
  plan
}: SendSubscriptionCancellationScheduledEmailOnceParams) {
  return sendOncePerBusiness({
    emailType: EMAIL_TYPE,
    userId,
    businessId,
    email,
    send: () =>
      sendSubscriptionCancellationScheduledEmail({
        email,
        businessName,
        businessSlug,
        currentPeriodEnd,
        plan
      })
  });
}
