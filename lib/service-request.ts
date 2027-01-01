import { z } from "zod";

import { BUSINESS_LOCALITIES } from "@/lib/business-localities";
import { QUOTE_REQUEST_TIMINGS } from "@/lib/quote-request";
import { getTextErrors } from "@/lib/service-request-filter";
import { TERRA } from "@/lib/terra";
import { normalizeText } from "@/lib/utils";

type RequestEnv = {
  SERVICE_REQUESTS_ENABLED?: string;
  VERCEL_ENV?: string;
  NODE_ENV?: string;
};

/**
 * Fora do site público, os pedidos são de experiência: ficam à parte, duram 7
 * dias e não enviam emails, porque a base de dados é a de produção.
 */
export function isServiceRequestTest(env: RequestEnv = process.env) {
  return env.VERCEL_ENV
    ? env.VERCEL_ENV !== "production"
    : env.NODE_ENV !== "production";
}

/**
 * O interruptor do lançamento. No site público, os pedidos só existem com
 * `SERVICE_REQUESTS_ENABLED=true`, que também liga os emails.
 */
export function areServiceRequestsEnabled(env: RequestEnv = process.env) {
  return isServiceRequestTest(env) || env.SERVICE_REQUESTS_ENABLED === "true";
}

export const REQUEST_SERVICE_GROUPS = [
  "Casa e jardim",
  "Carro e aparelhos",
  "Família e animais",
  "Festas e imagem",
  "Documentos e seguros"
] as const;

export type RequestService = {
  /** Igual ao `slug` da categoria principal, quando existe. */
  slug: string;
  label: string;
  /** Vazio só em "Outro serviço". */
  group: (typeof REQUEST_SERVICE_GROUPS)[number] | null;
  /** Categorias que recebem o pedido. Sem nenhuma, a Montra escolhe à mão. */
  categories: string[];
  example: string;
  /** Inícios de palavras, sem acentos. Com espaço, procura a expressão. */
  keywords: string[];
};

/** Para nunca perder um pedido que não cabe nos outros tipos. */
export const OTHER_REQUEST_SERVICE: RequestService = {
  slug: "outro",
  label: "Outro serviço",
  group: null,
  categories: [],
  example: "Afinar um piano",
  keywords: []
};

/**
 * Os primeiros aparecem logo no formulário; os restantes em "Ver todos". A
 * ordem segue os pedidos de 2026 em grupos do Montijo no Facebook.
 */
export const REQUEST_SERVICES: RequestService[] = [
  {
    slug: "construcao-remodelacoes",
    label: "Obras e remodelações",
    group: "Casa e jardim",
    categories: ["construcao-remodelacoes"],
    example: "Quero remodelar a casa de banho",
    keywords: ["obra", "remodel", "renov", "constru", "azulej", "pladur", "telhado", "pavimento", "ladrilh", "pedreiro", "mosaico", "impermeabiliz", "demoli"]
  },
  {
    slug: "limpezas",
    label: "Limpezas",
    group: "Casa e jardim",
    categories: ["limpezas"],
    example: "Limpeza da casa, uma vez por semana",
    keywords: ["limp", "aspirar"]
  },
  {
    slug: "canalizacao",
    label: "Canalização",
    group: "Casa e jardim",
    categories: ["canalizacao"],
    example: "Tenho uma torneira a pingar na cozinha",
    keywords: ["canaliz", "torneir", "cano", "esgot", "sanita", "autoclism", "entupi", "desentup", "esquentador", "fuga de agua", "ralo", "lavatorio"]
  },
  {
    slug: "eletricidade",
    label: "Eletricidade",
    group: "Casa e jardim",
    categories: ["eletricidade"],
    example: "Preciso de instalar duas tomadas na sala",
    keywords: ["eletricid", "eletricist", "electric", "tomada", "disjuntor", "curto circuito", "candeeiro", "interruptor", "quadro eletrico", "sem luz", "luzes", "paineis solares", "alarme", "painel solar"]
  },
  {
    slug: "eventos",
    label: "Festas e eventos",
    group: "Festas e imagem",
    categories: ["eventos", "dj"],
    example: "Festa de anos para 20 crianças",
    keywords: ["festa", "evento", "casamento", "batizado", "aniversario", "insuflav", "catering", "dj", "bolo", "salgados", "espaco para"]
  },
  {
    slug: "mudancas",
    label: "Mudanças e transportes",
    group: "Casa e jardim",
    categories: ["mudancas"],
    example: `Mudança de um T2 dentro ${TERRA.of}`,
    keywords: ["mudanca", "mudar de casa", "transport"]
  },
  {
    slug: "engomar-lavandaria",
    label: "Engomar e lavandaria",
    group: "Casa e jardim",
    categories: ["lavandarias"],
    example: "Passar a ferro um cesto de roupa por semana",
    keywords: ["engom", "passar a ferro", "passar roupa", "lavandaria", "lavar roupa", "lavar tapete"]
  },
  {
    slug: "apoio-idosos-criancas",
    label: "Apoio a idosos e crianças",
    group: "Família e animais",
    categories: [],
    example: "Companhia para a minha mãe durante a tarde",
    keywords: ["idos", "bebe", "babysit", "baby sit", "cuidador", "crianca", "acamad", "apoio domiciliario", "ama "]
  },
  {
    slug: "pintura",
    label: "Pintura",
    group: "Casa e jardim",
    categories: ["pintura"],
    example: "Quero pintar a sala e o corredor",
    keywords: ["pint", "tinta"]
  },
  {
    slug: "jardinagem",
    label: "Jardinagem",
    group: "Casa e jardim",
    categories: ["jardinagem"],
    example: "Cortar a relva e podar duas árvores",
    keywords: ["jardi", "relva", "poda", "sebe", "arvore", "quintal", "rega", "terreno"]
  },
  {
    slug: "reparacoes",
    label: "Reparações em casa",
    group: "Casa e jardim",
    categories: ["reparacoes"],
    example: "Montar uma prateleira e fixar um espelho",
    keywords: ["arranj", "repar", "montar", "montagem", "prateleira", "dobradica"]
  },
  {
    slug: "janelas-estores",
    label: "Janelas e estores",
    group: "Casa e jardim",
    categories: [],
    example: "O estore do quarto não sobe",
    keywords: ["janela", "estore", "persiana", "marquise", "caixilh", "mosquiteir", "vidro", "vidrac", "fechar varanda", "fechar a varanda"]
  },
  {
    slug: "serralharia-chaves",
    label: "Serralharia e chaves",
    group: "Casa e jardim",
    categories: [],
    example: "Fiquei com a porta trancada",
    keywords: ["serralh", "fechadura", "chave", "trancad", "portao", "portoes", "corrimao", "gradeamento", "solda", "abrir a porta", "abrir porta"]
  },
  {
    slug: "carpintaria-moveis",
    label: "Carpintaria e móveis",
    group: "Casa e jardim",
    categories: [],
    example: "Quero um roupeiro à medida",
    keywords: ["carpint", "marcen", "movel", "moveis", "armario", "roupeiro", "soalho", "rodape", "madeira"]
  },
  {
    slug: "ar-condicionado",
    label: "Ar condicionado e aquecimento",
    group: "Casa e jardim",
    categories: [],
    example: "Instalar ar condicionado no quarto",
    keywords: ["ar condicionado", "climatiz", "aquecimento", "bomba de calor", "caldeira", "lareira", "recuperador de calor"]
  },
  {
    slug: "desinfestacao",
    label: "Desinfestação",
    group: "Casa e jardim",
    categories: [],
    example: "Tenho baratas na cozinha",
    keywords: ["desinfest", "desbarat", "baratas", "rato", "praga", "formiga", "percevejo", "vespa", "pulga"]
  },
  {
    slug: "eletrodomesticos",
    label: "Eletrodomésticos",
    group: "Carro e aparelhos",
    categories: [],
    example: "A máquina de lavar não centrifuga",
    keywords: ["eletrodomestic", "frigorific", "maquina de lavar", "maquina da roupa", "maquina da loica", "maquina de secar", "forno", "fogao", "microondas", "micro ondas", "arca", "exaustor", "televis"]
  },
  {
    slug: "informatica-telemoveis",
    label: "Informática e telemóveis",
    group: "Carro e aparelhos",
    categories: ["informatica-telemoveis"],
    example: "Trocar o ecrã partido do telemóvel",
    keywords: ["computador", "portatil", "telemovel", "telemoveis", "ecra", "impressora", "informatic", "tablet", "wifi", "virus"]
  },
  {
    slug: "oficinas",
    label: "Oficinas",
    group: "Carro e aparelhos",
    categories: ["oficinas"],
    example: "O carro faz barulho a travar",
    keywords: ["carro", "automovel", "travo", "travar", "oleo", "mudanca de oleo", "motor", "embraiagem", "mecanic", "oficina", "revisao", "mota", "inspecao", "reboque", "bate chapa"]
  },
  {
    slug: "pneus",
    label: "Pneus",
    group: "Carro e aparelhos",
    categories: ["pneus"],
    example: "Trocar os quatro pneus do carro",
    keywords: ["pneu", "alinhamento da direcao", "jantes"]
  },
  {
    slug: "explicacoes",
    label: "Explicações e aulas",
    group: "Família e animais",
    categories: ["explicacoes", "centros-estudo"],
    example: "Explicações de Matemática do 9.º ano",
    keywords: ["explica", "matematica", "exame nacional", "estudar", "aula", "professor", "centro de estudo"]
  },
  {
    slug: "animais",
    label: "Animais",
    group: "Família e animais",
    categories: [],
    example: "Passear o cão durante a semana",
    keywords: ["cao", "caes", "cadela", "gato", "gata", "animal", "animais", "tosquia", "petsit", "pet sit", "canin"]
  },
  {
    slug: "costura",
    label: "Costura e arranjos",
    group: "Família e animais",
    categories: [],
    example: "Fazer a bainha de umas calças",
    keywords: ["costur", "bainha", "vestido", "calcas", "alfaiat", "modista", "cortinad"]
  },
  {
    slug: "fotografia",
    label: "Fotografia e vídeo",
    group: "Festas e imagem",
    categories: ["fotografia", "video"],
    example: "Fotógrafo para um batizado em maio",
    keywords: ["fotograf", "fotos", "video", "filmar", "filmagem"]
  },
  {
    slug: "graficas-publicidade",
    label: "Gráficas e publicidade",
    group: "Festas e imagem",
    categories: ["graficas-publicidade"],
    example: "Cem cartões de visita para o meu negócio",
    keywords: ["grafica", "cartoes de visita", "flyer", "folheto", "panfleto", "lona", "estampa", "imprimir", "logotipo"]
  },
  {
    slug: "contabilidade",
    label: "Contabilidade",
    group: "Documentos e seguros",
    categories: ["contabilidade"],
    example: "Contabilista para uma pequena empresa",
    keywords: ["contabil", "irs", "iva", "impostos", "recibos verdes"]
  },
  {
    slug: "advogados-solicitadores",
    label: "Advogados e solicitadores",
    group: "Documentos e seguros",
    categories: ["advogados-solicitadores"],
    example: "Ajuda com os papéis de uma herança",
    keywords: ["advogad", "solicitador", "divorcio", "heranca", "testamento", "escritura"]
  },
  {
    slug: "seguros",
    label: "Seguros",
    group: "Documentos e seguros",
    categories: ["seguros"],
    example: "Seguro para a casa",
    keywords: ["seguro"]
  },
  {
    slug: "cabelo-maquilhagem",
    label: "Cabelo e maquilhagem",
    group: "Festas e imagem",
    categories: ["cabeleireiros", "estetica"],
    example: "Penteado e maquilhagem para uma noiva",
    keywords: ["cabel", "pentead", "maquilh", "manicure", "unhas"]
  },
  OTHER_REQUEST_SERVICE
];

export const POPULAR_REQUEST_SERVICES = REQUEST_SERVICES.slice(0, 8);

export function getRequestService(slug: string | null | undefined) {
  return REQUEST_SERVICES.find((service) => service.slug === slug) ?? null;
}

export function getRequestServiceByCategory(categorySlug: string) {
  return (
    REQUEST_SERVICES.find(({ categories }) =>
      categories.includes(categorySlug)
    ) ?? null
  );
}

/** "negócios de pintura", para usar a meio de uma frase. */
export function getServiceBusinessesLabel(service: RequestService) {
  return service.slug === OTHER_REQUEST_SERVICE.slug
    ? "negócios que façam este serviço"
    : `negócios de ${service.label.toLocaleLowerCase("pt-PT")}`;
}

/** Sugere serviços a partir do que a pessoa escreveu, do mais ao menos provável. */
export function suggestServices(text: string, limit = 3): RequestService[] {
  const normalized = normalizeText(text).replace(/[^a-z0-9]+/g, " ").trim();
  if (!normalized) return [];

  const words = normalized.split(" ");
  const phrase = ` ${normalized} `;

  return REQUEST_SERVICES.map((service) => {
    let score = 0;
    let first = Infinity;
    service.keywords.forEach((keyword) => {
      const isPhrase = keyword.includes(" ");
      const index = isPhrase
        ? phrase.indexOf(` ${keyword}`)
        : words.findIndex((word) => word.startsWith(keyword));
      if (index < 0) return;
      // Uma expressão ("ar condicionado") diz mais do que uma palavra solta.
      score += isPhrase ? 2 : 1;
      first = Math.min(
        first,
        isPhrase
          ? phrase.slice(0, index).split(" ").filter(Boolean).length
          : index
      );
    });
    return { service, score, first };
  })
    .filter(({ score }) => score > 0)
    .sort(
      (a, b) =>
        // "Arranjar" e "montar" servem para tudo: só contam se não houver melhor.
        Number(a.service.slug === "reparacoes") -
          Number(b.service.slug === "reparacoes") ||
        b.score - a.score ||
        a.first - b.first
    )
    .slice(0, limit)
    .map(({ service }) => service);
}

/** Número português com 9 algarismos, com ou sem indicativo. */
export function parseRequestPhone(input: string) {
  const value = input.trim();
  if (value.length > 30 || /[^\d\s+().-]/.test(value)) return null;

  const digits = value.replace(/\D/g, "").replace(/^(00)?351(?=\d{9}$)/, "");
  return /^[239]\d{8}$/.test(digits)
    ? digits.replace(/(\d{3})(?=\d)/g, "$1 ")
    : null;
}

export const REQUEST_CALL_TIMES = [
  "any",
  "morning",
  "afternoon",
  "evening"
] as const;

export type RequestCallTime = (typeof REQUEST_CALL_TIMES)[number];

export const requestCallTimeLabels: Record<RequestCallTime, string> = {
  any: "A qualquer hora",
  morning: "De manhã",
  afternoon: "À tarde",
  evening: "Ao fim do dia"
};

/** "call": os negócios veem o telefone. "choose": só o vê quem a pessoa escolher. */
export const REQUEST_CONTACT_MODES = ["call", "choose"] as const;

export type RequestContactMode = (typeof REQUEST_CONTACT_MODES)[number];

export const requestContactModes: Record<
  RequestContactMode,
  { label: string; description: string }
> = {
  call: {
    label: "Podem ligar-me já",
    description: "Os negócios veem o seu telefone e ligam-lhe."
  },
  choose: {
    label: "Quero ver primeiro quem está interessado",
    description:
      "O seu telefone fica escondido. Vê quem respondeu e escolhe com quem quer falar."
  }
};

const PHOTO_PREFIX = "data:image/jpeg;base64,";

/** Só fotografias reduzidas no browser (components/service-requests/photo.ts). */
export function isRequestPhoto(value: string) {
  return value.startsWith(PHOTO_PREFIX) && value.length <= 1_500_000;
}

export const requestNeedSchema = z.object({
  description: z
    .string()
    .trim()
    .max(600, "O texto não pode ter mais de 600 caracteres."),
  service: z
    .string()
    .refine((slug) => getRequestService(slug), "Escolha o tipo de serviço ou escreva o que precisa."),
  photo: z
    .string()
    .refine(
      (value) => value === "" || isRequestPhoto(value),
      "Escolha outra fotografia."
    )
});

export const requestPlaceSchema = z.object({
  locality: z.enum(BUSINESS_LOCALITIES, { message: "Escolha a zona." }),
  timing: z.enum(QUOTE_REQUEST_TIMINGS, { message: "Escolha para quando é." })
});

export const requestContactModeSchema = z.object({
  contactMode: z.enum(REQUEST_CONTACT_MODES, {
    message: "Escolha como quer ser contactado."
  }),
  callTime: z.enum(REQUEST_CALL_TIMES, {
    message: "Escolha a que horas podem ligar."
  })
});

export const requestContactSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Escreva o seu nome.")
    .max(120, "O nome não pode ter mais de 120 caracteres."),
  phone: z
    .string()
    .refine(
      (value) => parseRequestPhone(value),
      "Escreva um telefone com 9 algarismos."
    ),
  email: z.union([
    z.string().trim().length(0),
    z.string().trim().max(160).email()
  ], { message: "Confirme o email ou deixe em branco." })
});

export type ServiceRequestDraft = {
  /** Facultativa, menos em "Outro serviço". */
  description: string;
  /** Opções rápidas (lib/service-request-details.ts). */
  details: string;
  service: string;
  locality: string;
  timing: string;
  name: string;
  phone: string;
  email: string;
  /** Vazia, ou uma imagem JPEG em `data:`. */
  photo: string;
  callTime: string;
  contactMode: string;
};

export type ServiceRequestErrors = Partial<
  Record<keyof ServiceRequestDraft, string>
>;

export const EMPTY_SERVICE_REQUEST: ServiceRequestDraft = {
  description: "",
  details: "",
  service: "",
  locality: "",
  timing: "",
  name: "",
  phone: "",
  email: "",
  photo: "",
  callTime: "any",
  contactMode: "call"
};

export const REQUEST_STEPS = [
  requestNeedSchema,
  requestPlaceSchema,
  requestContactModeSchema,
  requestContactSchema
] as const;

export function getStepErrors(
  step: number,
  draft: ServiceRequestDraft
): ServiceRequestErrors {
  const result = REQUEST_STEPS[step - 1]?.safeParse(draft);
  if (!result) return {};

  const errors: ServiceRequestErrors = {};
  result.error?.issues.forEach((issue) => {
    const field = issue.path[0] as keyof ServiceRequestDraft;
    errors[field] ??= issue.message;
  });
  // O passo só mostra os erros dos seus campos.
  const textErrors = getTextErrors(draft);
  if (step === 1 && textErrors.description) {
    errors.description ??= textErrors.description;
  }
  if (step === REQUEST_STEPS.length && textErrors.name) {
    errors.name ??= textErrors.name;
  }
  // O nome "Outro serviço" não diz nada a quem o recebe.
  if (
    step === 1 &&
    draft.service === OTHER_REQUEST_SERVICE.slug &&
    draft.description.trim().length < 10
  ) {
    errors.description = "Escreva o que precisa, para o negócio perceber.";
  }
  // Sem email, não havia como avisar a pessoa de que já pode escolher.
  if (
    step === REQUEST_STEPS.length &&
    draft.contactMode === "choose" &&
    !draft.email.trim()
  ) {
    errors.email = "Escreva o seu email, para o avisarmos dos interessados.";
  }
  return errors;
}

/** Impede que um link ou o botão de recuar abra um passo com dados em falta. */
export function getAllowedStep(requested: number, draft: ServiceRequestDraft) {
  const wanted = Math.min(
    Math.max(Math.trunc(requested) || 1, 1),
    REQUEST_STEPS.length
  );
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
