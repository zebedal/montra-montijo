import { getNeighbourByLocality } from "@/lib/neighbours";
import { TERRA } from "@/lib/terra";

function hasPlaceName(name: string, place: string) {
  return new RegExp(`(?<!\\p{L})${place}(?!\\p{L})`, "iu").test(name);
}

/**
 * Junta «no Montijo» a um nome, exceto quando o nome já diz a terra. Com a
 * localidade do negócio, diz o concelho vizinho quando é de lá.
 */
export function getLocalTitle(name: string, locality?: string | null): string {
  const neighbour = getNeighbourByLocality(locality);
  const cleanName = name.replace(/\s+/g, " ").trim();

  return hasPlaceName(cleanName, neighbour?.name ?? TERRA.shortName)
    ? cleanName
    : `${cleanName} ${neighbour?.in ?? TERRA.in}`;
}
