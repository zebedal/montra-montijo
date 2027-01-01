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
    id: "2027-01-05-fim-de-semana",
    date: "2027-01-05",
    approved: true,
    link: "/eventos/fim-de-semana",
    tags: [
      "orquestrametropolitanadelisboa",
      "bd2jbandademocratica2janeiro",
      "municipiodomontijo"
    ],
    text: "Já tem planos para o fim de semana? 🎻\n\nNa sexta, dia 8, às 21h00, a Orquestra Metropolitana de Lisboa dá o Concerto de Ano Novo. No domingo, dia 10, às 16h30, o Teatro Sem Limites apresenta «Da Odisseia no Espaço ao Dia Seguinte». São os dois no Cinema-Teatro Joaquim d’Almeida e cada bilhete custa 5 €.\n\nFonte: agenda da Câmara Municipal do Montijo.",
    image: {
      headline: "Este fim de semana no Montijo",
      events: [
        {
          day: "Sex 8",
          time: "21h00",
          title: "Concerto de Ano Novo",
          place: "Orquestra Metropolitana de Lisboa, no Cinema-Teatro Joaquim d’Almeida",
          image: "https://www.mun-montijo.pt/cmmontijo/uploads/event/image/2518/1024_ano_novo.jpg"
        },
        {
          day: "Dom 10",
          time: "16h30",
          title: "Da Odisseia no Espaço ao Dia Seguinte",
          place: "Teatro Sem Limites, no Cinema-Teatro Joaquim d’Almeida",
          image: "https://www.mun-montijo.pt/cmmontijo/uploads/event/image/2520/teatro_sem_limites_1024.jpg",
          position: "50% 95%"
        }
      ],
      source: "Câmara Municipal do Montijo"
    }
  },
  {
    id: "2027-01-07-perto-de-mim",
    date: "2027-01-07",
    approved: true,
    link: "/perto-de-mim",
    text: "Está na rua e precisa de um café, de uma farmácia ou de um sapateiro? 📍\n\nA Montra Montijo já mostra os negócios que estão mais perto de si, com a distância a que ficam. Escolha o que procura e veja o que há à sua volta. Não precisa de criar conta e a sua localização não fica guardada.",
    image: {
      photo: "praca-da-republica.jpg",
      credit: "Foto: Vitor Oliveira, CC BY-SA 2.0, adaptada",
      position: "0% 50%",
      screen: "ecra-perto-de-mim.jpg",
      headline: "O que há aqui perto?"
    }
  },
  {
    id: "2027-01-12-formiga-gulosa",
    date: "2027-01-12",
    approved: true,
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
    id: "2027-01-14-mostre-o-seu-negocio",
    date: "2027-01-14",
    approved: true,
    link: "/criar-negocio",
    text: "Tem um negócio no Montijo? O próximo a aparecer aqui pode ser o seu.\n\nCrie a página do seu negócio na Montra Montijo e junte fotografias suas. É grátis. Depois, escolhemos negócios com boas fotografias para mostrar no Facebook e no Instagram.",
    image: {
      photo: "praca-da-republica.jpg",
      credit: "Foto: Vitor Oliveira, CC BY-SA 2.0, adaptada",
      position: "100% 50%",
      screen: "ecra-criar-negocio.jpg",
      screenSide: "left",
      headline: "O próximo pode ser o seu."
    }
  },
  {
    id: "2027-01-19-bubbles-n-roses",
    date: "2027-01-19",
    approved: true,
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
    id: "2027-01-21-fim-de-semana",
    date: "2027-01-21",
    approved: true,
    link: "/eventos/fim-de-semana",
    tags: [
      "casadamusicajorgepeixinho",
      "mascarenhasmartins",
      "municipiodomontijo"
    ],
    text: "Música nova e leitura em família, tudo no mesmo fim de semana. 🎶\n\nNa sexta, dia 22, às 21h30, os Encontros de Música Nova juntam o Grupo de Música Contemporânea de Lisboa a quatro jovens criadores. No domingo, dia 24, às 10h30, há Clube de Leitura em Família, com a Companhia Mascarenhas-Martins. São os dois na Casa da Música Jorge Peixinho e são gratuitos. Para o clube, é preciso marcar.\n\nFonte: agenda da Câmara Municipal do Montijo.",
    image: {
      headline: "Este fim de semana no Montijo",
      events: [
        {
          day: "Sex 22",
          time: "21h30",
          title: "Encontros de Música Nova",
          place: "Grupo de Música Contemporânea de Lisboa, na Casa da Música Jorge Peixinho",
          image: "https://www.mun-montijo.pt/cmmontijo/uploads/event/image/2510/encontrosmusicanova2.png"
        },
        {
          day: "Dom 24",
          time: "10h30",
          title: "Clube de Leitura em Família",
          place: "Companhia Mascarenhas-Martins, na Casa da Música Jorge Peixinho",
          image: "https://www.mun-montijo.pt/cmmontijo/uploads/event/image/2511/clubeleitura1.png"
        }
      ],
      source: "Câmara Municipal do Montijo"
    }
  },
  {
    id: "2027-01-26-glow-lounge",
    date: "2027-01-26",
    approved: true,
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
  },
  {
    id: "2027-01-09-app-em-breve",
    date: "2027-01-09",
    approved: false,
    link: "/app",
    text: "A Montra Montijo vai ter app. 📱\n\nVai poder procurar negócios do Montijo, ver o que está aberto perto de si, guardar os seus preferidos e consultar a agenda. Estamos a prepará-la para iPhone e Android.\n\nQuer saber quando sair? Deixe o seu email no nosso site e avisamos.",
    image: {
      photo: "praca-da-republica.jpg",
      credit: "Foto: Vitor Oliveira, CC BY-SA 2.0, adaptada",
      position: "0% 50%",
      screen: "app-explorar.jpg",
      headline: "Em breve, também em app."
    }
  },
  {
    id: "2027-01-23-app-para-negocios",
    date: "2027-01-23",
    approved: false,
    link: "/criar-negocio",
    text: "Mudou de horário? Vai poder atualizá-lo na app, sem sair do balcão.\n\nA app da Montra Montijo, em preparação para iPhone e Android, também vai servir para os donos tratarem da página do seu negócio: horários, fotografias, serviços e contactos.\n\nAinda não tem página? Crie-a já no site, é grátis, e ela aparece também na app quando sair.",
    image: {
      photo: "praca-da-republica.jpg",
      credit: "Foto: Vitor Oliveira, CC BY-SA 2.0, adaptada",
      position: "100% 50%",
      screen: "app-conta.jpg",
      screenSide: "left",
      headline: "O seu negócio na app, em breve."
    }
  }
];
