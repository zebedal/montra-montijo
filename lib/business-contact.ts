import { TERRA } from "@/lib/terra";

/** Link do WhatsApp. Acrescenta o indicativo português aos números nacionais. */
export function getWhatsAppUrl(phone: string, message?: string | null) {
  let digits = phone.replace(/\D/g, "").replace(/^00/, "");
  if (!digits) return null;

  if (digits.length === 9) {
    digits = `351${digits}`;
  }

  return `https://wa.me/${digits}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
}

export function getBusinessWhatsAppUrl(phone: string, businessName: string) {
  return (
    getWhatsAppUrl(
      phone,
      `Olá! Encontrei ${businessName} na ${TERRA.siteName} e gostaria de pedir mais informações.`
    ) ?? `tel:${phone}`
  );
}
