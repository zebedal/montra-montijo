import { getLocalTitle } from "@/lib/local-title";
import { TERRA } from "@/lib/terra";

/**
 * Expressões que as pessoas pesquisam, para os títulos no Google, quando o nome
 * da categoria ou do setor não chega. As restantes usam o próprio nome.
 * Cada expressão só refere serviços que existem nas fichas dessa página.
 */
const categorySearchNames: Record<string, string> = {
  calcado: "Sapatarias e calçado",
  canalizacao: "Canalizadores e desentupimentos",
  "centros-estudo": "Centros de estudo e explicações",
  contabilidade: "Contabilistas e contabilidade",
  creches: "Creches, infantários e colégios",
  fotografia: "Fotógrafos e fotografia",
  hoteis: "Hotéis e alojamento",
  imobiliarias: "Imobiliárias",
  "informatica-telemoveis": "Reparação de computadores e telemóveis",
  lavandarias: "Lavandarias self-service e engomadorias",
  limpezas: "Limpezas e desentupimentos",
  mudancas: "Empresas de mudanças",
  nails: "Unhas e manicure",
  oticas: "Óticas e oculistas",
  papelarias: "Papelarias e centros de cópias",
  pintura: "Pintores e pintura",
  spas: "Spas e massagens",
  stands: "Stands de automóveis",
  veterinarios: "Veterinários e clínicas veterinárias"
};

const sectorSearchNames: Record<string, string> = {
  "alimentacao-restauracao": "Restaurantes, cafés e pastelarias",
  animais: "Veterinários e lojas de animais",
  automovel: "Oficinas, pneus e stands",
  comercio: "Lojas e comércio"
};

export function getCategorySearchTitle(slug: string, name: string): string {
  return getLocalTitle(categorySearchNames[slug] ?? name);
}

export function getSectorSearchTitle(slug: string, name: string): string {
  return getLocalTitle(sectorSearchNames[slug] ?? name);
}

/** Mostra no Google nomes reais da categoria, em vez de uma frase genérica. */
export function getCategoryDescription(
  title: string,
  businessNames: string[]
): string {
  const details = `Veja contactos, moradas e horários na ${TERRA.siteName}.`;

  if (businessNames.length === 0) return `${title}. ${details}`;

  const names = businessNames
    .slice(0, 3)
    .map((name) => name.replace(/\s+/g, " ").trim());
  const remaining = businessNames.length - names.length;
  const list =
    remaining > 0
      ? `${names.join(", ")} e mais ${remaining}`
      : names.join(", ").replace(/, ([^,]*)$/, " e $1");

  return `${title}: ${list}. ${details}`;
}

const MAX_DESCRIPTION_LENGTH = 155;

export function getBusinessDescription({
  businessName,
  categoryName,
  description,
  locality
}: {
  businessName: string;
  locality?: string | null;
  categoryName?: string | null;
  description?: string | null;
}): string {
  const contacts = `Veja os contactos e outras informações na ${TERRA.siteName}.`;
  const text = description?.replace(/\s+/g, " ").trim();

  if (text && text.length > MAX_DESCRIPTION_LENGTH) {
    return `${text.slice(0, MAX_DESCRIPTION_LENGTH - 3).trimEnd()}...`;
  }

  if (text) {
    const sentence = /[.!?…]$/.test(text) ? text : `${text}.`;
    const complete = `${sentence} ${contacts}`;

    return complete.length <= MAX_DESCRIPTION_LENGTH ? complete : text;
  }

  const title = getLocalTitle(businessName, locality);

  return categoryName
    ? `${title}. Categoria: ${categoryName}. ${contacts}`
    : `${title}. ${contacts}`;
}
