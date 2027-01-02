# Montras de outras terras

O código da Montra Montijo serve de base a sites iguais noutras terras. Cada terra tem o seu repositório, a sua base de dados, as suas contas e os seus textos. As melhorias nascem aqui e cada montra vai buscá-las com o Git.

O `main` deste repositório é a referência: só tem o que já está publicado. O que está em `develop` pode mudar ou estar escondido, por isso não se copia.

## Ao trabalhar no Montijo

Para uma alteração chegar às outras montras sem trabalho a mais:

- **Separa o que é da terra do que é do site.** Um commit com uma melhoria geral não deve trazer também negócios, publicações ou imagens do Montijo.
- **Não escrevas o nome da terra à mão.** Tudo o que é desta terra está na pasta `terra/`. Usa `TERRA.in` para «no Montijo», `TERRA.of` para «do Montijo» e `TERRA.siteName` para «Montra Montijo». `tests/terra.test.ts` falha se o nome aparecer fora dessa pasta.
- **Não escrevas cores à mão.** Usa as classes do Tailwind ou as variáveis de `terra/theme.css`. Nos emails, usa `terra/theme.ts`.
- **Escreve nos docs o que o Git não leva:** variáveis de ambiente (`README.md`), migrações (`docs/base-de-dados.md`), modelos de email colados no Supabase (`docs/emails.md`) e passos no Stripe, na Vercel ou na Meta. É por aí que as outras montras sabem o que falta fazer à mão.
- **Diz no título do commit o que muda para quem usa o site.** É a lista de novidades das outras montras.

Não escrevas neste repositório, que é público, nada sobre os planos ou os dados das outras montras.

## Falhas no código comum

Esta regra também serve para melhorias: ver «Melhorias que servem a todas», mais abaixo.

Uma falha corrige-se uma só vez, aqui, e chega às outras montras pela sincronização. O que é só de uma terra (textos, negócios, contas) resolve-se nessa terra e não passa por aqui.

**Quem encontra a falha** noutra montra não a corrige lá. Abre um issue **no repositório dessa montra**, com a etiqueta `codigo-comum`, e escreve o que acontece, como repetir e em que ficheiro. Nunca o abras aqui: este repositório é público e um issue pode revelar uma falha de segurança antes de estar corrigida. Pela mesma razão, se o repositório da montra também for público, as falhas de segurança vêm por mensagem entre os projetos e não por issue.

**Se for urgente**, a montra corrige logo no seu lado e escreve no issue o que mudou, com o endereço do pull request. Assim a correção daqui pode seguir o mesmo caminho e a sincronização não traz um conflito inesperado.

**Aqui**, uma tarefa agendada do projeto da Montra Montijo lê esses issues nos dias úteis de manhã. Para cada um:

1. Confirma que a falha existe no `main` daqui. Se só existir na outra montra, não é código comum e fica lá.
2. Corrige com um teste que falhe sem a correção, e publica em `develop` e `main`.
3. Escreve no pull request «Falha comum n.º X, de AAAA-MM-DD» (o número e a data do issue), sem dizer de que montra veio. Serve para não a corrigir duas vezes.
4. Se for urgente, avisa as montras para sincronizarem já. Se não for, chega-lhes na sincronização semanal.

**A montra** recebe a correção na sincronização seguinte, confirma que ficou resolvida e fecha o issue.

### Melhorias que servem a todas

Uma montra pode fazer primeiro no seu lado uma melhoria que serve às outras. Abre no seu repositório um issue com a etiqueta `codigo-comum`, diz o que melhora e junta o endereço do pull request. A tarefa daqui trata-o como uma falha: traz a melhoria com testes, sem os dados da terra, e as outras recebem-na na sincronização. Se mudar o que os clientes veem ou as regras do negócio, pede primeiro o sim do Sérgio.

### Receber as correções

Cada projeto de uma montra precisa de uma tarefa agendada que faça a sincronização todas as semanas, à segunda-feira. Sem ela, as correções ficam à espera de alguém se lembrar.

## O que é próprio de cada terra

Está quase tudo na pasta `terra/`. Nunca passa do Montijo para outra montra:

| O quê | Onde está aqui |
| --- | --- |
| Nome, domínio, email, Google Analytics, localidades, mapa, concelhos servidos, Câmara e redes sociais | `terra/config.ts` |
| Nome do responsável pelos dados (`ownerName`) | `terra/config.ts` |
| Nome, NIF e morada de quem vende os planos | Só na Vercel: ver `docs/informacao-legal.md` |
| Concelhos vizinhos pequenos, que entram nesta montra (`neighbours`; `[]` se não houver) | `terra/config.ts` |
| Zonas com página própria em `/zonas/<slug>`, com as localidades e ruas de cada uma (`[]` se não houver) | `terra/zones.ts` |
| Leitor da agenda da Câmara | `terra/events.ts` |
| Publicações nas redes sociais | `terra/posts.ts`, com as imagens em `public/social/` e `scripts/social/imagens/` |
| Negócios a convidar | `terra/invitations.ts` |
| Fotografias de rua dos negócios | `terra/open-license-photos.ts` e `public/images/fotografias-abertas/` |
| Lista de interessados na app (`appInterestSegmentId`; `null` esconde a página): ver `docs/app.md` | `terra/config.ts` |
| Cores do site | `terra/theme.css` |
| Cores dos emails e do browser | `terra/theme.ts` |
| Fotografias da terra e as suas descrições | `terra/photos.ts` e `public/images/` |
| Logótipo | `public/images/` e `app/icon.svg` |
| Negócios inseridos à mão | `scripts/import-curated-montijo-businesses.ts` |
| Frases aprovadas e público dos anúncios, para os skills do Claude | `docs/skills.md`, secção «Próprio do Montijo» |
| Nomes antigos de localidades | `lib/business-localities.ts` |
| Dados inseridos por migrações | `supabase/migrations/` |
| Chaves e contas | Vercel, Supabase, Stripe, Resend, InvoiceXpress, Meta e Cloudflare |

A autorização para publicar em `main`, no `AGENTS.md`, também é só do Montijo: cada montra mantém a sua regra.

Nos conflitos dentro de `terra/`, a montra fica sempre com a sua versão. Se o Montijo juntar lá um campo novo, a verificação de tipos falha e mostra o que falta preencher.

**A agenda é diferente em cada terra.** `terra/events.ts` só tem de exportar `fetchTownEvents()`, que devolve uma lista de `TownEvent` (`lib/events/event-rows.ts`). Pode ler um RSS, um calendário ou outra fonte; o resto do site não precisa de saber qual é.

As regras e os desenhos das publicações são iguais em todas as montras: os temas, a ordem, as imagens dos eventos e a identificação dos envolvidos (`docs/redes-sociais.md`, `lib/social/post.ts`, `lib/social/meta.ts` e `scripts/social/render-images.mjs`). O que muda é o conteúdo de `terra/posts.ts`, as fotografias e os dados de `terra/config.ts`, incluindo a cor, a frase e a pasta das fotografias. Cada montra tem a sua app e o seu token da Meta, e cada publicação precisa de aprovação para essa terra.

Os planos pagos prometem uma publicação nas redes, em todas as montras. Antes de vender planos, cada montra precisa de ter as redes prontas e quem confirme todas as semanas as subscrições novas: ver «Publicação incluída nos planos pagos» em `docs/redes-sociais.md`.

O modelo do plano de marketing também é comum (`docs/plano-de-marketing.md`). Cada montra faz o seu plano no projeto dela, com os seus números, as suas metas e a sua revisão semanal.

O limite de negócios gratuitos por conta é igual em todas as montras. Está em `lib/free-business-limit.ts`, os textos do site leem-no de lá e não precisa de migração nem de variáveis. Cada montra só tem de confirmar que `ADMIN_USER_ID` está preenchido, porque a conta da Montra fica fora do limite.

Os interruptores (`..._ENABLED`) também são de cada terra: uma funcionalidade aberta no Montijo não fica aberta nas outras por causa disso. Atenção aos que já vêm ligados por omissão, como `NEARBY_MAP_ENABLED`.

### Proteção contra bots

Com a sincronização entram o código, os textos e o teste. Não dependem da terra, e sem chave nada muda no site. Para a ligar, cada montra faz à parte, **por esta ordem**:

1. Um widget próprio na Cloudflare, com os domínios dessa montra.
2. `NEXT_PUBLIC_TURNSTILE_SITE_KEY` na Vercel, com a chave pública, e uma publicação nova.
3. Só depois de o login funcionar no site publicado, a chave secreta no Supabase dessa montra.

Se o passo 3 vier antes, ninguém consegue entrar com palavra-passe. Os pormenores estão em `docs/protecao-contra-bots.md`. Os formulários próprios de uma montra que usem o Supabase Auth também têm de enviar o código: o teste falha se faltar.

## Sincronizar uma montra

Faz-se no repositório da outra montra. Este é só para leitura.

O clone tem de ter o histórico completo. Se `git rev-parse --is-shallow-repository` responder `true`, corre primeiro `git fetch --unshallow`.

### Uma vez, para ligar os dois históricos

```bash
git remote add montijo https://github.com/zebedal/montra-montijo.git
git fetch montijo main
git merge-base HEAD montijo/main
```

Se o último comando mostrar um commit, já estão ligados. Se não mostrar nada, o site nasceu de uma cópia dos ficheiros. Regista de que commit veio, sem alterar nenhum ficheiro:

```bash
git merge -s ours --allow-unrelated-histories <commit de origem>
```

O commit tem de ser mesmo o da cópia. Com um mais recente, as alterações entre os dois ficam de fora sem aviso.

Uma montra nova deve começar por um clone com o histórico completo, e não por uma cópia. Assim este passo não é preciso.

### De cada vez

Num ramo novo, criado a partir do `develop` da montra:

```bash
git fetch montijo main
git log --oneline --no-merges HEAD..montijo/main
git diff HEAD...montijo/main -- README.md docs vercel.json supabase
git merge --no-ff --no-commit montijo/main
```

1. Lê a lista e as diferenças nos docs, para saber o que há de novo e o que é preciso fazer à mão.
2. Nos conflitos, fica com a melhoria do Montijo e com os textos e dados da terra. Em `terra/`, fica com a versão da terra. O que foi apagado por ser do Montijo continua apagado.
3. Procura `montijo` em tudo o que entrou, mesmo sem conflitos: o Git junta ficheiros novos sem avisar.
4. Revê `vercel.json`. Uma tarefa automática nova não pode começar a enviar emails ou a publicar sem autorização. Mantém o `git.deploymentEnabled` da tua montra: cada uma decide que ramos publica na Vercel. Em `regions`, usa a região mais próxima da tua base de dados.
5. Passa as migrações novas para a base de dados da montra, sem os dados do Montijo. Não as apliques sem autorização.
6. Corre os testes, o lint e a verificação de tipos.
7. Integra com um **merge commit**. Com squash ou rebase, o Git esquece o que já entrou e repete os conflitos na vez seguinte.
8. Fecha os issues com a etiqueta `codigo-comum` que ficaram resolvidos.

Se uma novidade não servir à terra, desfá-la dentro do próprio merge e escreve o motivo na mensagem. O Git não a volta a trazer.
