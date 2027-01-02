# App para telemóvel

A app está noutro repositório, `zebedal/montra-app`, e usa a base de dados deste site. Lê e grava quase tudo diretamente no Supabase, com a sessão da pessoa e as regras RLS.

Estas rotas do site também aceitam a sessão da app, porque fazem o que só o servidor pode fazer:

| Rota | O que faz |
| --- | --- |
| `POST /api/publish-business` | Publica um negócio gratuito a partir de um rascunho |
| `POST /api/business-claims` | Reivindica uma ficha |
| `PATCH /api/business-claims/[claimId]/cancel` | Desiste do pedido |
| `DELETE /api/delete-business` | Apaga um negócio |
| `DELETE /api/account/delete` | Apaga a conta |
| `POST /api/business-events` | Conta uma visita ou um clique, menos os do próprio dono |
| `PUT` e `DELETE /api/business-campaigns` | Guarda e apaga uma campanha, só no Premium |
| `POST /api/store/check` | Diz se um negócio pode comprar um plano na app: ver [compras-na-app.md](compras-na-app.md) |
| `POST /api/app-errors` | Avisa por email que a app falhou. Não pede sessão |
| `POST /api/service-requests/services` | Diz que negócios há em cada tipo de serviço e quais recebem pedidos. Não pede sessão |
| `POST /api/service-requests` e `/tracking` | Faz e acompanha um pedido, com o código guardado no telemóvel. Não pedem sessão |
| `POST /api/service-requests/received` e `/business` | Mostra ao dono os pedidos que recebeu e guarda a resposta |

As rotas dos pedidos de serviço respondem 404 enquanto os pedidos estiverem fechados, e a app esconde tudo o que lhes diz respeito: ver `docs/pedidos-de-servico.md`.

## Regras

- A app envia a sessão no cabeçalho `Authorization: Bearer …`. `createRequestClient`, em `lib/supabase/request.ts`, aceita essa sessão ou a dos cookies.
- As rotas do Stripe usam só os cookies. Na app, o Destaque compra-se com a Apple ou a Google, por causa das regras delas, e nunca com o Stripe.
- Quem já instalou a app pode demorar a atualizá-la. Nestas rotas, não mudes nem retires campos do pedido ou da resposta sem confirmar que a versão publicada da app continua a funcionar.

- As colunas da subscrição em `businesses` não se leem com a chave pública. Uma coluna nova só chega à app com `grant select`: ver `docs/base-de-dados.md`.

## Avisos de erros

Quando a app falha, mostra um ecrã para tentar outra vez e chama `/api/app-errors`. O email leva o erro, o ecrã, a versão e o modelo do sistema, sem a conta nem a localização. O Resend recusa o sexto email do dia, por causa da chave de `lib/app-error.ts`. Todos os erros ficam também nos registos da Vercel, como «Erro na app».

## Regresso do Google

Na app instalada, o Google volta por `https://www.montramontijo.pt/app/google`. O Android e o iPhone só entregam esse endereço à app verdadeira, porque a confirmam em `/.well-known/assetlinks.json` e em `/.well-known/apple-app-site-association`. Se o telemóvel não abrir a app sozinho, a página tem um botão para isso.

Passos manuais, quando houver contas nas lojas:

1. Preencher `androidFingerprints` e `appleTeamId` em `terra/config.ts` e publicar. Até lá, os dois ficheiros respondem 404.
2. No Supabase, em **Authentication > URL Configuration > Redirect URLs**, juntar `https://www.montramontijo.pt/app/google` e apagar `montra://google` e os endereços `exp://`.

Não há variáveis de ambiente novas.

## Página `/app`, antes de a app sair

Mostra o que a app vai fazer e guarda o email de quem quer ser avisado. Os emails ficam numa lista do Resend, sem passar pela base de dados. Aparece quando `appInterestSegmentId`, em `terra/config.ts`, tem o id da lista; com `null`, a página, o link no rodapé, a entrada no sitemap e o texto da política de privacidade desaparecem.

Para abrir a página noutra montra:

1. No Resend, criar uma lista (segment) só dessa montra.
2. Confirmar que a chave em `RESEND_API_KEY` tem acesso total. Uma chave só de envio não guarda contactos.
3. Pôr o id da lista em `appInterestSegmentId` e uma captura da app em `PHOTOS.appScreen`.

O que foi prometido a quem se inscreve: um só email, quando a app sair. Não uses a lista para mais nada. Depois do aviso, apaga os contactos e põe `appInterestSegmentId` a `null`. Os envios precisam do sim do Sérgio.

Não há variáveis de ambiente nem migrações novas.

## Apagar a conta sem a app

A Google Play pede o endereço de uma página pública que explique como apagar a conta: é `/apagar-conta`. Se os passos mudarem no site ou na app, muda também essa página.
