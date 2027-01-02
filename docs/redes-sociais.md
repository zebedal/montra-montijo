# Publicações nas redes sociais

A rota `/api/cron/publish-social-posts` publica na página de Facebook e na conta de Instagram da Montra o que estiver aprovado para o dia. Corre às 17:00 e às 19:00 UTC. A segunda passagem só publica o que falhou na primeira.

## Temas

Uma publicação por dia, no máximo. O objetivo é dar a conhecer a plataforma e o que ela faz, por isso não ponhas dois negócios seguidos: entre eles entra sempre uma funcionalidade, um convite ou um evento. Um evento próximo tem prioridade sobre o resto. Há três temas:

- **Negócios:** mostram o que se encontra na Montra. Os que têm plano pago (Destaque ou Premium) saem primeiro; os gratuitos entram nas vagas que sobrarem. Vê o plano de cada um em `businesses.plan` quando preparares um lote. A ordem muda, mas as outras regras são iguais para todos: fotografia do dono, aprovação do Sérgio e nunca dois negócios seguidos.
- **Funcionalidades da Montra:** só as que já estão abertas ao público. Mostra uma captura real do site (`image.screen`) e leva à página certa (`link`). A exceção é a app para telemóvel, a pedido do Sérgio: enquanto não estiver nas lojas, diz sempre que está em preparação, sem data, sem os símbolos das lojas e sem prometer os pedidos de serviço. As capturas são da própria app.
- **Eventos:** um resumo do fim de semana, com `image.events` e `link: "/eventos/fim-de-semana"`. Confirma a data, a hora e o preço de cada evento na página do organizador e indica a fonte. Mostra sempre a imagem oficial de cada evento (`events[].image`), tirada da página do organizador ou da Câmara: sem imagem, o evento não entra. O texto de cada evento fica por cima da sua imagem, sem toldo nem fundo verde. Publica antes de sexta-feira. Se um evento for cancelado ou mudar, trava a publicação.

## Publicação incluída nos planos pagos

Os planos Destaque e Premium prometem «Uma publicação nas redes da Montra, com uma fotografia da sua página» (`SOCIAL_POST_FEATURE`, em `lib/business-plan.ts`). É uma promessa a quem paga:

- **Uma por negócio**, no Facebook e no Instagram, durante o primeiro mês pago. Mudar de plano ou renovar não dá outra.
- **O mês de Destaque oferecido não a inclui.** Esses negócios ocupam as vagas, como os gratuitos.
- **Todas as semanas**, vê se há subscrições novas sem publicação em `terra/posts.ts` e marca-as antes de acabar o primeiro mês. Se não houver vaga, troca a data de um negócio gratuito.
- **Sem uma fotografia posta pelo dono, não há publicação.** Diz logo ao Sérgio qual é o negócio, para ele a pedir ao dono. Se a fotografia chegar mais tarde, publica na vaga seguinte.

Uma montra só pode mostrar esta promessa se tiver as redes ligadas, ou alguém que publique à mão.

## Fotografias

Uma publicação sobre um negócio leva sempre uma fotografia real dele. Usa só as que o dono pôs na ficha: não servem as fichas que ainda são da Montra, nem imagens tiradas do site, do Google ou das redes do negócio. Os termos autorizam a mostrar essas imagens enquanto a ficha estiver ativa. Por isso, se o dono apagar a fotografia, a publicação não sai. Evita fotografias em que se reconheçam clientes.

As imagens dos eventos são de quem os organiza. Antes de as usar, procura as condições de uso e diz ao Sérgio se falta autorização. Mostra-as sem as alterar além do recorte, com a origem indicada e as entidades identificadas.

As outras publicações usam ficheiros de `scripts/social/imagens/`. Só entram fotografias com autor e licença conhecidos; se a licença o exigir, preenche `image.credit`. As capturas do site são feitas sem sessão iniciada, para não mostrarem dados de ninguém.

## Acrescentar uma publicação

1. Junta a publicação a `terra/posts.ts`, com `approved: false`.
2. Cria a imagem com `npx tsx scripts/social/render-images.mjs` e vê-a antes de a mostrar. Para refazer uma, junta o `id` ao comando.
3. Mostra o texto e a imagem ao Sérgio. Depois do sim, muda para `approved: true` e publica o site.

Para cancelar, volta a `approved: false` ou apaga a entrada, e publica o site antes das 17:00 UTC desse dia.

O texto guardado é só a parte escrita. O link, a identificação no Instagram, o convite a reivindicar e os hashtags são acrescentados por `buildCaption`, em `lib/social/post.ts`. O convite só aparece enquanto a ficha for da Montra. Se a ficha deixar de estar visível, a publicação não sai.

O motivo para visitar o site é descobrir outros negócios da terra, escrita pelo nome. Evita «da nossa terra», que soa demasiado pessoal. Não prometas contactos nem moradas: para isso, as pessoas usam o Google.

## Grupos do Facebook

O site não publica em grupos: a Meta não o permite. Essas publicações fazem-se no Chrome do Sérgio, com o computador ligado, como página da Montra e nunca com o perfil pessoal. O texto, a imagem e a lista de grupos precisam do sim dele. As regras estão no skill `publicar-redes-montra`.

## Ligação à Meta

Só é preciso `META_ACCESS_TOKEN`, na Vercel, em Production. Deve ser o token de um utilizador do sistema do portefólio empresarial da Montra, com acesso só à página e à conta de Instagram da Montra, e com estas permissões: `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `instagram_basic` e `instagram_content_publish`.

A app da Meta tem de estar no modo ativo ("Live"). Em desenvolvimento, as publicações podem ficar visíveis só para quem tem um papel na app.

Nos dias sem publicação, a rota só confirma a ligação: permissões e leitura das duas contas. Se o token deixar de funcionar, a rota responde 500 e o erro fica nos registos da Vercel.

## Limites da Meta

- **Facebook:** identificar outras páginas exige a funcionalidade Page Mentioning, que obriga a verificação da empresa e a uma aprovação da Meta. Por isso, o texto leva o nome e o link. A identificação tem de ser feita na própria página, depois de publicado.
- **Instagram:** as contas em `business.instagram` e `tags` são identificadas no texto e na imagem, e recebem uma notificação. Usa só contas oficiais, confirmadas no site ou na ficha da entidade. Se a Meta recusar uma etiqueta, a publicação sai na mesma, só com o @ no texto. As imagens têm de ser JPEG, entre 4:5 e 1.91:1.
