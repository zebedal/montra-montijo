import { ReactNode } from "react";

import ClientAreaSidebar from "@/components/area-cliente/ClientAreaSidebar";

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/getCurrentUser";
import { Metadata } from "next";
import { isServiceRequestPreviewEnabled } from "@/lib/service-request";

type Props = {
  children: ReactNode;
};

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false
  }
};

export default async function ClientAreaLayout({ children }: Props) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/");
  }
  return (
    <div className="container mx-auto py-10 px-4">
      <div className="grid gap-8 lg:grid-cols-[260px_1fr] ">
        <ClientAreaSidebar
          hasServiceRequests={isServiceRequestPreviewEnabled()}
        />

        <main>{children}</main>
      </div>
    </div>
  );
}
