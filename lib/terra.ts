/**
 * Tudo o que é próprio desta terra. O resto do código usa estes valores, para as
 * montras de outras terras só precisarem de outro ficheiro como este, tema e
 * imagens: ver `docs/outras-montras.md`.
 *
 * O domínio está em `lib/site-url.ts` e o email em `lib/montra-email.ts`.
 */
export const TERRA = {
  siteName: "Montra Montijo",
  hashtags: "#Montijo #ComércioLocal #MontraMontijo",
  /** Nas imagens das publicações. */
  slogan: "O que é nosso, mostra-se",
  brandColor: "#0a7a3b",
  /** Pasta pública das fotografias dos negócios, no Supabase desta montra. */
  mediaUrl:
    "https://tegalhhmnwqidjupgpgo.supabase.co/storage/v1/object/public/business-media",

  /** O nome e as suas contrações, para as frases ficarem bem escritas. */
  name: "Montijo",
  the: "o Montijo",
  of: "do Montijo",
  in: "no Montijo",
  /** Um nome que já tenha isto não precisa de «no Montijo». */
  shortName: "Montijo",

  slug: "montijo",
  district: "Setúbal",

  /** Praça da República: ponto de partida de quem não partilha a localização. */
  center: { latitude: 38.7063, longitude: -8.9738 },
  /** Limites do concelho para procurar moradas: oeste, norte, este, sul. */
  geocodingViewbox: "-9.02,38.86,-8.55,38.52",

  /** A primeira é a que aparece escolhida. */
  localities: [
    "Montijo",
    "Sarilhos Grandes",
    "Atalaia e Alto Estanqueiro-Jardia",
    "Canha",
    "Pegões"
  ],

  /** Têm de ser iguais às linhas da tabela `service_areas`. */
  serviceAreas: [
    { slug: "alcochete", name: "Alcochete" },
    { slug: "almada", name: "Almada" },
    { slug: "barreiro", name: "Barreiro" },
    { slug: "moita", name: "Moita" },
    { slug: "montijo", name: "Montijo" },
    { slug: "palmela", name: "Palmela" },
    { slug: "seixal", name: "Seixal" },
    { slug: "sesimbra", name: "Sesimbra" },
    { slug: "setubal", name: "Setúbal" }
  ],

  council: {
    name: "Câmara Municipal do Montijo",
    url: "https://www.mun-montijo.pt"
  },

  facebookUrl: "https://www.facebook.com/profile.php?id=61591976767278" as
    | string
    | null,
  instagramUrl: "https://www.instagram.com/montramontijo/" as string | null
} as const;
