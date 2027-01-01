# Dados desta terra para os skills

Os skills do Claude que gerem a Montra (`voz-da-montra`, `responder-emails-montra`, `responder-comentarios-montra`, `gerir-anuncios-montra` e `publicar-redes-montra`) são iguais para todas as montras. Têm as regras, mas não o nome nem as contas da terra: leem-nos aqui, no repositório do projeto em que estão a trabalhar.

Ao melhorar um skill, não escrevas nele dados de uma terra. Uma regra que só sirva para esta terra fica neste ficheiro.

## Onde está cada dado

| Dado | Onde |
| --- | --- |
| Nome da montra e da terra, com as contrações («no», «do») | `terra/config.ts` |
| Páginas de Facebook e Instagram | `facebookUrl` e `instagramUrl`, em `terra/config.ts` |
| Site | `siteUrl`, em `terra/config.ts` |
| Email de contacto e remetente | `contactEmail`, em `terra/config.ts`; remetente em `lib/montra-email.ts` |
| Concelhos vizinhos que também entram na montra | `neighbours`, em `terra/config.ts` |
| Câmara, origem da agenda de eventos | `council`, em `terra/config.ts` |
| Calendário das publicações | `terra/posts.ts`; regras em `docs/redes-sociais.md` |
| Planos, preços e regras do negócio, como o mês grátis e o limite de negócios gratuitos | `AGENTS.md` |
| Emails que o site envia | `docs/emails.md` |
| O que está aberto ao público | O próprio site; os interruptores `..._ENABLED` só dizem o que devia estar |

Se uma página for `null`, a montra ainda não a tem: os skills não publicam nem respondem nessa rede.

## Próprio do Montijo

- **Como escrever o nome:** «do Montijo», em vez de «da nossa terra».
- **Zona:** os concelhos do Montijo e de Alcochete, com Samouco e São Francisco. Os negócios de Alcochete criam página da mesma forma e aparecem também em `/concelhos/alcochete`. Num texto sobre um deles, escreve «em Alcochete» e não «no Montijo».
- **Frases aprovadas:** «O comércio local faz o Montijo. Nós damos-lhe montra.», «O que é nosso, mostra-se.» e «Junte o seu negócio, é grátis.»
- **Imagem de referência:** `campanha-facebook/design/2-praca-do-montijo-final.png`, nos ficheiros do projeto.
- **Eventos:** a agenda do site vem de `https://www.mun-montijo.pt/rss-eventos.rss`. Confirma cada evento na página dele no site da Câmara, cujo link está na página do evento na Montra.
- **Público dos anúncios:** 10 km à volta do Montijo, 25 anos ou mais.

## Numa montra nova

1. Preenche os ficheiros de `terra/`.
2. Reescreve a secção «Próprio do Montijo» com o que o dono aprovar para essa terra. As frases daqui não ficam aprovadas lá.
3. Confirma que o projeto no Claude tem só o repositório dessa montra, para os skills não trocarem de terra.
