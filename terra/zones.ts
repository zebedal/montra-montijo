import type { Zone } from "@/lib/zones";

/**
 * Zonas de comércio com página própria em `/zonas/<slug>`. `[]` quando não há
 * nenhuma. Um negócio entra na zona pela rua da sua morada.
 */
export const ZONES: readonly Zone[] = [
  {
    slug: "baixa-do-montijo",
    name: "Baixa do Montijo",
    of: "da Baixa do Montijo",
    in: "na Baixa do Montijo",
    locality: "Montijo",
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
  }
];
