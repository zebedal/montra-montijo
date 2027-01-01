"use client";

import { Phone } from "lucide-react";
import { SiWhatsapp } from "react-icons/si";

import { Button } from "@/components/ui/button";
import { trackBusinessEvent } from "@/lib/analytics/trackBusinessEvent";
import { getBusinessWhatsAppUrl } from "@/lib/business-contact";

type Props = {
  businessId: string;
  businessName: string;
  phone: string | null;
  whatsappPhone: string | null;
};

export function BusinessMobileActions({
  businessId,
  businessName,
  phone,
  whatsappPhone
}: Props) {
  const href = whatsappPhone
    ? getBusinessWhatsAppUrl(whatsappPhone, businessName)
    : phone
      ? `tel:${phone}`
      : null;

  if (!href) return null;

  return (
    <Button
      asChild
      variant="outline"
      className="fixed bottom-6 left-4 z-40 mb-0 h-11 px-4 shadow-md lg:hidden"
    >
      <a
        href={href}
        target={whatsappPhone ? "_blank" : undefined}
        rel={whatsappPhone ? "noopener noreferrer" : undefined}
        onClick={() => trackBusinessEvent(businessId, "phone_click")}
      >
        {whatsappPhone ? (
          <SiWhatsapp className="text-green-700" />
        ) : (
          <Phone className="text-green-700" />
        )}
        {whatsappPhone ? "WhatsApp" : "Ligar"}
      </a>
    </Button>
  );
}
