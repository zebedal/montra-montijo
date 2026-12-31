import { z } from "zod";

import { BUSINESS_LOCALITIES } from "@/lib/business-localities";
import { QUOTE_REQUEST_TIMINGS } from "@/lib/quote-request";
import { normalizeText } from "@/lib/utils";

/**
 * Os pedidos de serviço ainda são um protótipo: não gravam nada nem enviam
 * emails. Ficam escondidos no site público, mesmo que o código chegue a `main`.
 */
export function isServiceRequestPreviewEnabled(
  env: { VERCEL_ENV?: string; NODE_ENV?: string } = process.env
) {
  return env.VERCEL_ENV
    ? env.VERCEL_ENV !== "production"
    : env.NODE_ENV !== "production";
}

export type RequestService = {
  /** Igual ao `slug` da categoria. */
  slug: string;
  label: string;
  example: string;
  /** Inícios de palavras, sem acentos. Com espaço, procura a expressão. */
  keywords: string[];
};

/** Só categorias em que faz sentido pedir o mesmo a vários negócios. */
export const REQUEST_SERVICES: RequestService[] = [
  {
    slug: "canalizacao",
    label: "Canalização",
    example: "Tenho uma torneira a pingar na cozinha",
    keywords: ["canaliz", "torneir", "cano", "esgot", "sanita", "autoclism", "entupi", "desentup", "esquentador", "fuga de agua", "ralo", "lavatorio"]
  },
  {
    slug: "eletricidade",
    label: "Eletricidade",
    example: "Preciso de instalar duas tomadas na sala",
    keywords: ["eletric", "electric", "tomada", "disjuntor", "curto", "candeeiro", "interruptor", "quadro eletrico", "sem luz", "luzes"]
  },
  {
    slug: "pintura",
    label: "Pintura",
    example: "Quero pintar a sala e o corredor",
    keywords: ["pint", "tinta"]
  },
  {
    slug: "construcao-remodelacoes",
    label: "Obras e remodelações",
    example: "Quero remodelar a casa de banho",
    keywords: ["obra", "remodel", "renov", "constru", "azulej", "pladur", "telhado", "pavimento", "ladrilh", "pedreiro", "mosaico"]
  },
  {
    slug: "reparacoes",
    label: "Reparações em casa",
    example: "Preciso de arranjar um estore",
    keywords: ["estore", "arranj", "repar", "fechadura", "montar", "montagem", "prateleira", "dobradica", "persiana"]
  },
  {
    slug: "limpezas",
    label: "Limpezas",
    example: "Limpeza da casa, uma vez por semana",
    keywords: ["limp", "aspirar", "engomar"]
  },
  {
    slug: "jardinagem",
    label: "Jardinagem",
    example: "Cortar a relva e podar duas árvores",
    keywords: ["jardi", "relva", "poda", "sebe", "arvore", "quintal", "rega"]
  },
  {
    slug: "mudancas",
    label: "Mudanças",
    example: "Mudança de um T2 dentro do Montijo",
    keywords: ["mudanca", "mudar de casa", "transportar", "transporte"]
  },
  {
    slug: "oficinas",
    label: "Oficinas",
    example: "O carro faz barulho a travar",
    keywords: ["carro", "automovel", "travo", "travar", "oleo", "motor", "embraiagem", "mecanic", "oficina", "revisao", "mota", "inspecao"]
  },
  {
    slug: "informatica-telemoveis",
    label: "Informática e telemóveis",
    example: "Trocar o ecrã partido do telemóvel",
    keywords: ["computador", "portatil", "telemovel", "ecra", "impressora", "informatic", "tablet", "wifi", "virus"]
  },
  {
    slug: "fotografia",
    label: "Fotografia",
    example: "Fotógrafo para um batizado em maio",
    keywords: ["fotograf", "fotos"]
  },
  {
    slug: "eventos",
    label: "Festas e eventos",
    example: "Festa de anos para 20 crianças",
    keywords: ["festa", "evento", "casamento", "batizado", "aniversario", "insuflav", "catering"]
  },
  {
    slug: "explicacoes",
    label: "Explicações",
    example: "Explicações de Matemática do 9.º ano",
    keywords: ["explica", "matematica", "exame", "estudar"]
  },
  {
    slug: "contabilidade",
    label: "Contabilidade",
    example: "Contabilista para uma pequena empresa",
    keywords: ["contabil", "irs", "iva", "impostos", "recibos verdes"]
  }
];

export function getRequestService(slug: string | null | undefined) {
  return REQUEST_SERVICES.find((service) => service.slug === slug) ?? null;
}

/** Sugere serviços a partir do que a pessoa escreveu, do mais ao menos provável. */
export function suggestServices(text: string, limit = 3): RequestService[] {
  const normalized = normalizeText(text).replace(/[^a-z0-9]+/g, " ").trim();
  if (!normalized) return [];

  const words = normalized.split(" ");
  const phrase = ` ${normalized} `;

  return REQUEST_SERVICES.map((service) => {
    // A primeira palavra reconhecida costuma ser a ação: "pintar", "limpar".
    const positions = service.keywords.flatMap((keyword) => {
      if (keyword.includes(" ")) {
        const index = phrase.indexOf(` ${keyword}`);
        return index < 0
          ? []
          : [phrase.slice(0, index).split(" ").filter(Boolean).length];
      }
      const index = words.findIndex((word) => word.startsWith(keyword));
      return index < 0 ? [] : [index];
    });
    return { service, hits: positions.length, first: Math.min(...positions) };
  })
    .filter(({ hits }) => hits > 0)
    .sort((a, b) => b.hits - a.hits || a.first - b.first)
    .slice(0, limit)
    .map(({ service }) => service);
}

export type RequestContact = { type: "phone" | "email"; value: string };

/** Um só campo para telefone ou email: percebe qual dos dois foi escrito. */
export function parseRequestContact(input: string): RequestContact | null {
  const value = input.trim();
  if (value.length > 160) return null;

  if (value.includes("@")) {
    return z.string().email().safeParse(value).success
      ? { type: "email", value: value.toLowerCase() }
      : null;
  }

  if (/[^\d\s+().-]/.test(value)) return null;
  const digits = value.replace(/\D/g, "").replace(/^(00)?351(?=\d{9}$)/, "");
  if (!/^[239]\d{8}$/.test(digits)) return null;

  return { type: "phone", value: digits.replace(/(\d{3})(?=\d)/g, "$1 ") };
}

export const requestNeedSchema = z.object({
  description: z
    .string()
    .trim()
    .min(10, "Conte um pouco mais, para o negócio perceber o que precisa.")
    .max(600, "O texto não pode ter mais de 600 caracteres."),
  service: z
    .string()
    .refine((slug) => getRequestService(slug), "Escolha o tipo de serviço.")
});

export const requestPlaceSchema = z.object({
  locality: z.enum(BUSINESS_LOCALITIES, { message: "Escolha a zona." }),
  timing: z.enum(QUOTE_REQUEST_TIMINGS, { message: "Escolha para quando é." })
});

export const requestContactSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Escreva o seu nome.")
    .max(120, "O nome não pode ter mais de 120 caracteres."),
  contact: z
    .string()
    .refine(
      (value) => parseRequestContact(value),
      "Escreva um telefone com 9 algarismos ou um email válido."
    )
});

export type ServiceRequestDraft = {
  description: string;
  service: string;
  locality: string;
  timing: string;
  name: string;
  contact: string;
};

export type ServiceRequestErrors = Partial<
  Record<keyof ServiceRequestDraft, string>
>;

export const EMPTY_SERVICE_REQUEST: ServiceRequestDraft = {
  description: "",
  service: "",
  locality: "",
  timing: "",
  name: "",
  contact: ""
};

export const REQUEST_STEPS = [
  requestNeedSchema,
  requestPlaceSchema,
  requestContactSchema
] as const;

export function getStepErrors(
  step: number,
  draft: ServiceRequestDraft
): ServiceRequestErrors {
  const result = REQUEST_STEPS[step - 1]?.safeParse(draft);
  if (!result || result.success) return {};

  const errors: ServiceRequestErrors = {};
  result.error.issues.forEach((issue) => {
    const field = issue.path[0] as keyof ServiceRequestDraft;
    errors[field] ??= issue.message;
  });
  return errors;
}

/** Impede que um link ou o botão de recuar abra um passo com dados em falta. */
export function getAllowedStep(requested: number, draft: ServiceRequestDraft) {
  const wanted = Math.min(Math.max(Math.trunc(requested) || 1, 1), 3);
  for (let step = 1; step < wanted; step += 1) {
    if (Object.keys(getStepErrors(step, draft)).length > 0) return step;
  }
  return wanted;
}

export function parseServiceRequestDraft(raw: string | null) {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const source = parsed as Record<string, unknown>;
    const draft = { ...EMPTY_SERVICE_REQUEST };
    (Object.keys(draft) as (keyof ServiceRequestDraft)[]).forEach((key) => {
      if (typeof source[key] === "string") draft[key] = source[key];
    });
    return draft;
  } catch {
    return null;
  }
}
