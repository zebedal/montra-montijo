import type { Zone } from "@/lib/zones";

/**
 * Zonas com página própria em `/zonas/<slug>`. `[]` quando não há nenhuma. Um
 * negócio entra na zona pela localidade da sua morada e, se houver ruas, pela rua.
 */
export const ZONES: readonly Zone[] = [
  {
    slug: "baixa-do-montijo",
    name: "Baixa do Montijo",
    of: "da Baixa do Montijo",
    in: "na Baixa do Montijo",
    localities: ["Montijo"],
    title: "Lojas e comércio tradicional na Baixa do Montijo",
    photo: "street",
    streets: [
      "Praça da República",
      "Praça 5 de Outubro",
      "Praça Gomes Freire de Andrade",
      "Rua Almirante Cândido dos Reis",
      "Rua Afonso Palla",
      "Rua Bulhão Pato",
      "Rua Joaquim de Almeida",
      "Rua José Joaquim Marques",
      "Rua Luís Calado Nunes",
      "Rua Miguel Pais",
      "Rua Conde Paçô Vieira",
      "Rua Tenente Valadim",
      "Beco Tenente Valadim",
      "Rua Serpa Pinto",
      "Travessa Serpa Pinto",
      "Rua Machado Santos",
      "Rua da Misericórdia",
      "Rua do Hospital",
      "Avenida João de Deus",
      "Travessa do Cais",
      "Cais das Faluas"
    ],
    intro:
      "A Praça da República e as ruas à volta, até ao Cais das Faluas, juntam comércio tradicional, restaurantes, cafés e serviços.",
    association: {
      text: "A Comissão da Baixa do Montijo representa lojistas e promove iniciativas na cidade.",
      label: "Conhecer a Comissão",
      url: "https://baixadomontijo.pt/a-comissao/"
    }
  },
  {
    slug: "sarilhos-grandes",
    name: "Sarilhos Grandes",
    of: "de Sarilhos Grandes",
    in: "em Sarilhos Grandes",
    localities: ["Sarilhos Grandes"],
    title: "Restaurantes e comércio local em Sarilhos Grandes",
    intro:
      "Restaurantes, oficinas, lojas e outros serviços da freguesia de Sarilhos Grandes, no concelho do Montijo."
  },
  {
    slug: "atalaia-e-alto-estanqueiro-jardia",
    name: "Atalaia e Alto Estanqueiro-Jardia",
    of: "da Atalaia e do Alto Estanqueiro-Jardia",
    in: "na Atalaia e no Alto Estanqueiro-Jardia",
    localities: [
      "Atalaia e Alto Estanqueiro-Jardia",
      "Atalaia",
      "Alto Estanqueiro-Jardia"
    ],
    title: "Restaurantes e comércio local na Atalaia e no Alto Estanqueiro-Jardia",
    intro:
      "Restaurantes, lojas, oficinas e outros serviços da Atalaia, do Alto Estanqueiro e da Jardia, no concelho do Montijo."
  }
];
