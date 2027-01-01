import { TERRA } from "@/lib/terra";
import { MONTRA_EMAIL } from "@/lib/montra-email";

export interface GeocodedAddress {
  latitude: number;
  longitude: number;
  displayName: string;
}

type NominatimResult = {
  lat: string;
  lon: string;
  display_name: string;
  address?: {
    postcode?: string;
  };
};

export function getStreetNumberForGeocoding(number: string) {
  const match = number.trim().match(/^\d+[a-z]?/i);

  return match?.[0] ?? number.trim();
}

export function getStreetForGeocoding(street: string) {
  const parts = street
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

  // Aceita valores como "Centro Comercial Saldanha, Av. Infante Dom
  // Henrique" sem enviar o nome do local como se fizesse parte da rua.
  return parts.at(-1) ?? street.trim();
}

export function getPlaceNameForGeocoding(value: string) {
  return value
    .replace(
      /\b(?:loja|fra[cç][aã]o|piso|andar)\s*[\p{L}\p{N}./-]+.*$/iu,
      ""
    )
    .replace(/^centro comercial\s+/iu, "")
    .replace(/[,-]\s*$/u, "")
    .trim();
}

export async function geocodeFirstMatchingAddress(addresses: string[]) {
  const uniqueAddresses = [...new Set(addresses.map((item) => item.trim()))]
    .filter(Boolean);

  for (const address of uniqueAddresses) {
    const result = await geocodeAddress(address);

    if (result) return result;
  }

  return null;
}

export async function geocodeAddress(
  address: string
): Promise<GeocodedAddress | null> {
  const searchParams = new URLSearchParams({
    format: "jsonv2",
    limit: "1",
    q: address,
    countrycodes: "pt",
    addressdetails: "1",
    viewbox: TERRA.geocodingViewbox,
    bounded: "1"
  });

  const response = await fetch(
    `https://nominatim.openstreetmap.org/search?${searchParams.toString()}`,
    {
      headers: {
        "User-Agent": `montra-${TERRA.slug}/1.0 (${MONTRA_EMAIL})`
      },
      cache: "no-store"
    }
  );

  if (!response.ok) {
    throw new Error("Erro ao obter coordenadas.");
  }

  const results = (await response.json()) as NominatimResult[];
  const result = results[0];

  if (!result) {
    return null;
  }

  /*
   * O código postal do OpenStreetMap nem sempre coincide com o dos CTT ou do
   * Google Maps, inclusive para a mesma porta. A pesquisa já está limitada ao
   * concelho; uma divergência entre fontes não deve invalidar uma
   * morada que o Nominatim conseguiu localizar.
   */

  const latitude = Number(result.lat);
  const longitude = Number(result.lon);

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return null;
  }

  return {
    latitude,
    longitude,
    displayName: result.display_name
  };
}
