import { compareByPlanAndName } from "@/lib/business-listing";
import type { BusinessPlan } from "@/lib/business-plan";
import type { OpeningHourEntry } from "@/lib/business-opening-status";

export type Coordinates = { latitude: number; longitude: number };

export type NearbyBusiness = Coordinates & {
  id: string;
  name: string;
  slug: string;
  plan: BusinessPlan;
  address: string | null;
  is24Hours: boolean;
  hours: OpeningHourEntry[];
  category: { name: string; slug: string };
  sector: { name: string; slug: string; position: number };
  /** Nome, categoria, sinónimos, especialidades e morada, para a pesquisa. */
  keywords: string;
  description: string;
};

export type NearbyResult<T = NearbyBusiness> = T & { distance: number };

/** Praça da República: ponto de partida de quem não partilha a localização. */
export const MONTIJO_CENTER: Coordinates = {
  latitude: 38.7063,
  longitude: -8.9738
};

/** A partir daqui, a distância já não ajuda a escolher um negócio. */
const MAX_NEARBY_METERS = 10_000;

/**
 * Serviços prestados em casa do cliente. A morada pode ser a casa do dono e
 * ninguém se desloca até lá, por isso não aparecem no mapa.
 */
const AT_HOME_CATEGORIES = new Set([
  "limpezas",
  "mudancas",
  "eletricidade",
  "canalizacao",
  "pintura",
  "reparacoes",
  "jardinagem",
  "construcao-remodelacoes"
]);

export function belongsOnNearbyMap(categorySlug: string) {
  return !AT_HOME_CATEGORIES.has(categorySlug);
}

export function hasValidCoordinates(
  value: { latitude: number | null; longitude: number | null }
): value is Coordinates {
  return (
    Number.isFinite(value.latitude) &&
    Number.isFinite(value.longitude) &&
    Math.abs(value.latitude!) <= 90 &&
    Math.abs(value.longitude!) <= 180
  );
}

/** Distância em metros, em linha reta. */
export function getDistance(a: Coordinates, b: Coordinates) {
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const latitudeDelta = toRadians(b.latitude - a.latitude);
  const longitudeDelta = toRadians(b.longitude - a.longitude);
  const h =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(toRadians(a.latitude)) *
      Math.cos(toRadians(b.latitude)) *
      Math.sin(longitudeDelta / 2) ** 2;

  return 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function formatDistance(meters: number) {
  const rounded = Math.max(10, Math.round(meters / 10) * 10);
  if (rounded < 1000) return `${rounded} m`;

  return `${(meters / 1000).toLocaleString("pt-PT", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  })} km`;
}

/** O mais perto primeiro. O plano só desempata negócios à mesma distância. */
export function sortByDistance<
  T extends Coordinates & { plan: BusinessPlan; name: string }
>(businesses: T[], origin: Coordinates): NearbyResult<T>[] {
  return businesses
    .map((business) => ({
      ...business,
      distance: getDistance(origin, business)
    }))
    .sort((a, b) => a.distance - b.distance || compareByPlanAndName(a, b));
}

/** Usa os negócios e não o centro, porque o concelho tem duas partes separadas. */
export function isNearAnyBusiness(
  origin: Coordinates,
  businesses: Coordinates[]
) {
  return businesses.some(
    (business) => getDistance(origin, business) <= MAX_NEARBY_METERS
  );
}

const IGNORED_WORDS = new Set(
  "a o as os um uma de da do das dos e em na no nas nos ao aos para por com perto mim".split(
    " "
  )
);

/** Palavras sem acentos nem plural: "Farmácias" e "farmacia" são iguais. */
function getWords(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word && !IGNORED_WORDS.has(word))
    .map((word) => (word.length > 3 ? word.replace(/s$/, "") : word));
}

/**
 * Todas as palavras escritas têm de existir no negócio. As curtas têm de ser
 * iguais, para "bar" não mostrar barbearias. A descrição só conta quando não há
 * mais nada, porque fala muitas vezes de outros serviços.
 */
export function searchNearby<
  T extends { keywords: string; description: string }
>(businesses: T[], query: string): T[] {
  const queryWords = getWords(query);
  if (queryWords.length === 0) return query.trim() ? [] : businesses;

  const findIn = (getText: (business: T) => string, exactShort: boolean) =>
    businesses.filter((business) => {
      const words = getWords(getText(business));

      return queryWords.every((queryWord) =>
        words.some((word) =>
          exactShort && queryWord.length <= 3
            ? word === queryWord
            : word.startsWith(queryWord)
        )
      );
    });

  const attempts = [
    () => findIn(({ keywords }) => keywords, true),
    // Quem ainda está a escrever: "far" já mostra as farmácias.
    () => findIn(({ keywords }) => keywords, false),
    () =>
      findIn(({ keywords, description }) => `${keywords} ${description}`, false)
  ];

  for (const attempt of attempts) {
    const results = attempt();
    if (results.length > 0) return results;
  }

  return [];
}
