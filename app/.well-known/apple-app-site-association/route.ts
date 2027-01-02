import { getAppleAssociation } from "@/lib/mobile-app";

/** O iPhone lê isto ao instalar a app. */
export function GET() {
  const association = getAppleAssociation();
  return association
    ? Response.json(association)
    : new Response(null, { status: 404 });
}
