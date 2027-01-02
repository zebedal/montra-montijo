import "server-only";

import {
  createMonthlyReportUnsubscribeToken,
  getMonthlyReportSiteUrl
} from "@/lib/resend/monthlyReportPreferences";
import { sendIncompleteBusinessProfileEmail } from "@/lib/resend/sendIncompleteBusinessProfileEmail";
import { sendOncePerBusiness } from "@/lib/resend/sendOncePerBusiness";

const EMAIL_TYPE = "incomplete_business_profile_reminder";

type Params = {
  userId: string;
  businessId: string;
  email: string;
  businessName: string;
  completion: number;
  missingItems: string[];
};

export async function sendIncompleteBusinessProfileEmailOnce({
  userId,
  businessId,
  email,
  businessName,
  completion,
  missingItems
}: Params) {
  const unsubscribeUrl = `${getMonthlyReportSiteUrl()}/cancelar-relatorios?token=${encodeURIComponent(
    createMonthlyReportUnsubscribeToken(userId)
  )}`;

  return sendOncePerBusiness({
    emailType: EMAIL_TYPE,
    userId,
    businessId,
    email,
    send: () =>
      sendIncompleteBusinessProfileEmail({
        email,
        businessId,
        businessName,
        completion,
        missingItems,
        unsubscribeUrl
      })
  });
}
