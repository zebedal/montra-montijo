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
    id: "2027-01-07-formiga-gulosa",
    date: "2027-01-07",
    approved: false,
    business: {
      slug: "formiga-gulosa-montijo",
      name: "Formiga Gulosa",
      instagram: "formiggulosa"
    },
    text: "Difícil é comer só um. 🐜\n\nA Formiga Gulosa faz doçaria artesanal no Montijo desde 2017. A especialidade são os brigadeiros e o bolo de mousse, por encomenda. Para encomendar, basta enviar-lhe uma mensagem privada.",
    image: {
      photo: "businesses/3d920bcd-6f21-48a1-bf1a-1141dc5dd122/images/304706ff-6d59-41ab-ba03-c071e7125bb2.webp",
      position: "50% 60%",
      logo: "businesses/3d920bcd-6f21-48a1-bf1a-1141dc5dd122/logo/3f71a15e-727f-4570-bfd1-66d7de20025c.webp",
      place: "Doçaria artesanal, Montijo",
      headline: "Difícil é comer só um."
    }
  },
  {
    id: "2027-01-12-bubbles-n-roses",
    date: "2027-01-12",
    approved: false,
    business: {
      slug: "lavandaria-bubbles-n-roses-montijo",
      name: "Bubbles n’ Roses",
      instagram: "lavandaria_bubbles_n_roses"
    },
    text: "O edredão não cabe na máquina lá de casa? 🧺\n\nNa Bubbles n’ Roses, na Rua das Forças Armadas, há máquinas industriais de 16 kg para lavar e secar edredões, colchas, cobertores e mantas. É self-service: põe a roupa, escolhe o programa e já está.",
    image: {
      photo: "businesses/cd5e9ecf-67dd-4c77-a7ac-82a0c7cba544/images/ca10d669-c033-4cf7-9839-6b202885613e.webp",
      position: "50% 75%",
      logo: "businesses/cd5e9ecf-67dd-4c77-a7ac-82a0c7cba544/logo/d47337c6-eb27-4817-b442-1eecaee2e43f.webp",
      place: "Rua das Forças Armadas, 31C",
      headline: "O edredão não cabe na máquina? Aqui cabe."
    }
  },
  {
    id: "2027-01-14-glow-lounge",
    date: "2027-01-14",
    approved: false,
    business: {
      slug: "glow-lounge-montijo",
      name: "Glow Lounge",
      instagram: "glowlounge_beautycare"
    },
    text: "Janeiro também pode ter cor. 💅\n\nA Glow Lounge trata de unhas, pestanas e sobrancelhas, e também faz cuidados de pele, massagens de relaxamento e depilação a laser. Fica na Rua José Vito da Silva e trabalha só por marcação.",
    image: {
      photo: "businesses/11b70401-46bd-41f2-9db6-e6cfe02fdf6f/images/fd5d1b11-b228-458d-8c04-3c90be2dc181.webp",
      position: "50% 55%",
      logo: "businesses/11b70401-46bd-41f2-9db6-e6cfe02fdf6f/logo/cc62c66d-5a56-4f16-8524-88a7094340e2.webp",
      place: "Rua José Vito da Silva, 2",
      headline: "Janeiro também pode ter cor."
    }
  }
];
