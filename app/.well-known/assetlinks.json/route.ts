import { getAndroidAssociation } from "@/lib/mobile-app";

/** O Android lê isto ao instalar a app. */
export function GET() {
  const association = getAndroidAssociation();
  return association
    ? Response.json(association)
    : new Response(null, { status: 404 });
}
