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

## Regras

- A app envia a sessão no cabeçalho `Authorization: Bearer …`. `createRequestClient`, em `lib/supabase/request.ts`, aceita essa sessão ou a dos cookies.
- As rotas do Stripe usam só os cookies: os planos pagos compram-se no site, por causa das regras da Apple e da Google.
- Quem já instalou a app pode demorar a atualizá-la. Nestas rotas, não mudes nem retires campos do pedido ou da resposta sem confirmar que a versão publicada da app continua a funcionar.

## Página `/app`, antes de a app sair

Mostra o que a app vai fazer e guarda o email de quem quer ser avisado. Os emails ficam numa lista do Resend, sem passar pela base de dados. Aparece quando `appInterestSegmentId`, em `terra/config.ts`, tem o id da lista; com `null`, a página, o link no rodapé, a entrada no sitemap e o texto da política de privacidade desaparecem.

Para abrir a página noutra montra:

1. No Resend, criar uma lista (segment) só dessa montra e a propriedade de contacto `app_testar_android`, do tipo texto. A propriedade é da conta toda: só se cria uma vez.
2. Confirmar que a chave em `RESEND_API_KEY` tem acesso total. Uma chave só de envio não guarda contactos.
3. Pôr o id da lista em `appInterestSegmentId` e uma captura da app em `PHOTOS.appScreen`.

O que foi prometido a quem se inscreve: um email quando a app sair e, só a quem marcou a caixa, um convite para a experimentar antes no Android. Não uses a lista para mais nada. Depois do aviso, apaga os contactos e põe `appInterestSegmentId` a `null`. Os envios precisam do sim do Sérgio.

Não há variáveis de ambiente nem migrações novas.
