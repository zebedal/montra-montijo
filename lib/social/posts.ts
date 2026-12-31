import type { SocialPost } from "@/lib/social/post";

/**
 * Publicações do Facebook e do Instagram da Montra, uma por dia no máximo.
 *
 * Só sai o que tiver `approved: true`, e só no próprio dia. Muda para `true`
 * apenas depois de o Sérgio ver o texto e a imagem e dizer que sim.
 * Cada publicação precisa da imagem `public/social/posts/<id>.jpg`: ver
 * `docs/redes-sociais.md`.
 */
export const SOCIAL_POSTS: SocialPost[] = [
  {
    id: "2027-01-07-sapataria-guadiana",
    date: "2027-01-07",
    approved: false,
    business: { slug: "sapataria-guadiana-montijo", name: "Sapataria Guadiana" },
    text: "Desde 1973 a calçar o Montijo. 👠\n\nNa Sapataria Guadiana, na Rua Joaquim de Almeida, encontra calçado, malas e acessórios de senhora. E se os seus sapatos preferidos precisam de arranjo, também tem oficina de reparação.",
    image: {
      icon: "shoe",
      category: "Calçado e reparação",
      facts: ["Aberta desde 1973", "Calçado, malas e acessórios", "Oficina de reparação"],
      address: "Rua Joaquim de Almeida, 72"
    }
  },
  {
    id: "2027-01-12-barbearia-guerreiro",
    date: "2027-01-12",
    approved: false,
    business: {
      slug: "barbearia-guerreiro-montijo",
      name: "Barbearia Guerreiro",
      instagram: "guerreiro_barber"
    },
    text: "Corte clássico, moderno ou só acertar a barba? 💈\n\nA Barbearia Guerreiro fica na Rua Joaquim de Almeida, no centro do Montijo. Recebe homens e crianças, faz barba com toalha quente e aceita marcações online.",
    image: {
      icon: "Scissors",
      category: "No centro do Montijo",
      facts: ["Homens e crianças", "Barba com toalha quente", "Marcações online"],
      address: "Rua Joaquim de Almeida, 161"
    }
  },
  {
    id: "2027-01-14-bless-bar",
    date: "2027-01-14",
    approved: false,
    business: {
      slug: "bless-bar-montijo",
      name: "Bless Bar",
      instagram: "blessbar_friends"
    },
    text: "Torradas de manhã, cocktails à noite. ☕🍸\n\nO Bless Bar fica na Praça 5 de Outubro e tem esplanada. Durante o dia é café, à noite há cocktails e noites de DJ. Não aceita reservas, é chegar e sentar.",
    image: {
      icon: "Coffee",
      category: "Café e bar",
      facts: ["Esplanada na praça", "Torradas e tostas", "Cocktails e noites de DJ"],
      address: "Praça 5 de Outubro, 27"
    }
  }
];
