import { TERRA } from "@/lib/terra";

const HAS_TOWN_NAME = new RegExp(
  `(?<!\\p{L})${TERRA.shortName}(?!\\p{L})`,
  "iu"
);

/** Junta «no Montijo» a um nome, exceto quando o nome já diz a terra. */
export function getLocalTitle(name: string): string {
  const cleanName = name.replace(/\s+/g, " ").trim();

  return HAS_TOWN_NAME.test(cleanName)
    ? cleanName
    : `${cleanName} ${TERRA.in}`;
}
