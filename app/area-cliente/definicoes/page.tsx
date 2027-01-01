import type { Metadata } from "next";

import AccountSettings from "@/components/area-cliente/AccountSettings";
import { getCurrentUser } from "@/lib/auth/getCurrentUser";
import { hasUnsubscribedFromMonthlyReports } from "@/lib/report-subscription";

export const metadata: Metadata = {
  title: "Definições",
  robots: {
    index: false,
    follow: false
  }
};

export default async function SettingsPage() {
  const user = await getCurrentUser();

  return (
    <AccountSettings
      receivesMonthlyReports={
        !hasUnsubscribedFromMonthlyReports(user.app_metadata)
      }
    />
  );
}
