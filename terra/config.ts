import type { Neighbour } from "@/lib/neighbours";

/**
 * O nome, os lugares e as contas desta terra. Com os outros ficheiros desta
 * pasta, é tudo o que muda de uma montra para outra: ver
 * `docs/outras-montras.md`. O resto do código lê isto de `lib/terra.ts`.
 */
export const TERRA = {
  siteName: "Montra Montijo",
  /** Usados quando faltam as variáveis de ambiente. */
  siteUrl: "https://www.montramontijo.pt",
  contactEmail: "geral@montramontijo.pt",
  googleAnalyticsId: "G-RJ075Y0TZF" as string | undefined,
  /** Responsável pelos dados, na Política de Privacidade. */
  ownerName: "Sérgio Neves",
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
  /** Limites do concelho e dos vizinhos para procurar moradas: oeste, norte, este, sul. */
  geocodingViewbox: "-9.02,38.86,-8.55,38.52",

  /** A primeira é a que aparece escolhida. */
  localities: [
    "Montijo",
    "Sarilhos Grandes",
    "Atalaia e Alto Estanqueiro-Jardia",
    "Canha",
    "Pegões"
  ],

  /**
   * Concelhos vizinhos pequenos, sem montra própria: os negócios de lá também
   * podem criar página aqui. `[]` quando não há nenhum.
   */
  neighbours: [
    {
      slug: "alcochete",
      name: "Alcochete",
      of: "de Alcochete",
      in: "em Alcochete",
      localities: ["Alcochete", "Samouco", "São Francisco"]
    }
  ] as const satisfies readonly Neighbour[],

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
    string | null,
  /**
   * Lista do Resend com quem quer saber quando sai a app. `null` esconde a
   * página `/app`. Não é um segredo. Ver `docs/app.md`.
   */
  appInterestSegmentId: "7ce545db-2ad9-4a56-8b8f-383fae8abd65" as string | null,
  instagramUrl: "https://www.instagram.com/montramontijo/" as string | null,

  /**
   * A app de telemóvel (`zebedal/montra-app`), igual para todas as montras. Com
   * estes dados, o telemóvel sabe que o regresso do Google só abre a app
   * verdadeira: ver `docs/app.md`. São públicos.
   */
  mobileApp: {
    /** `android.package` e `ios.bundleIdentifier`, no `app.json` da app. */
    id: "pt.montramontijo.app",
    /** Google Play Console > Integridade da app > certificado de assinatura, SHA-256. */
    androidFingerprints: [] as string[],
    /** «Team ID» da conta Apple Developer. */
    appleTeamId: ""
  }
} as const;
