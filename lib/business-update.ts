import type { BusinessFormData } from "@/lib/schemas/businessFormSchema";

export type BusinessCoordinates = { latitude: number; longitude: number };

function textOrNull(value: string | null | undefined) {
  return value?.trim() || null;
}

/**
 * Colunas que o dono altera ao editar o negócio. O `slug` fica de fora: mudá-lo
 * partia os links partilhados e falhava quando outro negócio já o usava.
 *
 * `coordinates` indefinido mantém a posição no mapa; `null` remove-a.
 */
export function buildBusinessUpdate(
  data: BusinessFormData,
  {
    logoPath,
    coordinates
  }: {
    logoPath?: string | null;
    coordinates?: BusinessCoordinates | null;
  } = {}
) {
  const mapPosition = data.hasPhysicalAddress ? coordinates : null;

  return {
    name: data.name.trim(),
    category_id: data.category_id,
    description: data.description.trim(),
    phone: data.phone.trim(),
    whatsapp_phone: data.allowWhatsApp ? textOrNull(data.whatsappPhone) : null,
    email: textOrNull(data.email),
    website: textOrNull(data.website),
    facebook: textOrNull(data.facebook),
    instagram: textOrNull(data.instagram),
    street: data.hasPhysicalAddress ? textOrNull(data.street) : null,
    number: data.hasPhysicalAddress ? textOrNull(data.number) : null,
    postal_code: data.hasPhysicalAddress ? textOrNull(data.postalCode) : null,
    city: data.city,
    ...(mapPosition !== undefined
      ? {
          latitude: mapPosition?.latitude ?? null,
          longitude: mapPosition?.longitude ?? null
        }
      : {}),
    is_24_hours: data.is24Hours,
    updated_at: new Date().toISOString(),
    ...(logoPath !== undefined ? { logo_url: logoPath } : {})
  };
}
