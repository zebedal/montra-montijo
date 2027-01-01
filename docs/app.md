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

Não há variáveis de ambiente nem migrações novas.
