import { TERRA } from "@/lib/terra";

export const MONTRA_EMAIL =
  process.env.NEXT_PUBLIC_CONTACT_EMAIL || TERRA.contactEmail;

export const MONTRA_SENDER = `${TERRA.siteName} <${MONTRA_EMAIL}>`;
