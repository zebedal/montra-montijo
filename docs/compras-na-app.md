# Compras na app

O Destaque também se vai poder comprar na app, com a Apple ou a Google. O site está preparado, mas a compra está fechada: sem as variáveis abaixo, nada muda e a tabela nova nem é lida.

## Como funciona

1. A app chama `POST /api/store/check`, que diz se o negócio pode comprar e com que produto.
2. A loja trata do pagamento.
3. O RevenueCat avisa `POST /api/store/webhook`.
4. O site pede ao RevenueCat o estado da compra e acerta o plano em `businesses`. O último estado fica em `store_subscriptions`.

O id do cliente no RevenueCat é o **id da conta do dono**. Não pode ser o do negócio: a Apple junta no mesmo recibo todas as compras de um telemóvel, e o RevenueCat recusava a segunda. O conteúdo do aviso só serve para saber qual é a conta: avisos repetidos, atrasados ou fora de ordem dão sempre o mesmo resultado.

Para testar sem pôr nada no site, usa um negócio escondido (`is_visible` a `false`) e a chave pública da loja de testes (`test_…`): só com ela um negócio escondido pode comprar.

## Vários negócios do mesmo dono

A Apple e a Google só deixam ter uma subscrição ativa de cada produto. Por isso há cinco produtos iguais (`STORE_PRODUCT_IDS`, em `lib/store/store-subscription.ts`), cada um no seu grupo de subscrições da Apple, e cada negócio usa o seu. A [Apple indica esta solução](https://developer.apple.com/forums/thread/651532) para quem paga por cada espaço que tem na app.

- `check` escolhe o produto e guarda a escolha em `store_subscriptions` antes do pagamento. É essa linha que liga a compra ao negócio, também ao renovar, cancelar e reembolsar.
- Um negócio fica sempre com o mesmo produto. Só quando os cinco já foram usados é que se aproveita um que tenha acabado, ou que esteja reservado há mais de 7 dias sem pagamento.
- O produto de um negócio apagado continua ocupado até a loja deixar de o cobrar.
- No telemóvel, as subscrições chamam-se «Destaque», «Destaque 2», e assim por diante. Os avisos dizem sempre qual é.
- Para permitir mais de cinco, cria o produto nas lojas e no RevenueCat e junta o id à lista. Não é preciso publicar outra versão da app.

Ao enviar a app para revisão, explica à Apple nas notas que cada subscrição é de um negócio diferente, para não pedir que fiquem todas no mesmo grupo.

Todos os dias, `manage-free-months` confirma as compras que já deviam ter renovado ou acabado, para o caso de um aviso se perder.

## Regras

- Um negócio não paga nos dois lados. `check` recusa quem já paga no site, e o site recusa quem paga na app. Se mesmo assim acontecer, fica o plano do site e a Montra recebe um email.
- O cancelamento e o reembolso fazem-se na loja. Ao apagar um negócio ou a conta, o site avisa que a loja continua a cobrar e pede confirmação (`STORE_SUBSCRIPTION`, `acceptStoreBilling`).
- A loja envia o comprovativo ao cliente. O site não envia o email de plano ativado nem emite fatura-recibo nestas compras: confirma com o contabilista o que há a declarar.

`check` responde `{ canBuy: true, freeMonthEndsAt }`, com `productId` se o pedido levar `buy: true`, ou `{ canBuy: false, reason }`, com `closed`, `not_visible`, `already_paid` ou `limit`. Se o plano foi comprado na app, `already_paid` traz também `purchase`, com a loja, o nome do produto e se está cancelado.

## Passos para abrir

Cada passo precisa do sim do Sérgio.

1. Aplicar a migração `20270102130000_add_store_subscriptions.sql`.
2. Nas duas lojas e no RevenueCat, criar os cinco produtos mensais de `STORE_PRODUCT_IDS`, todos ao mesmo preço. Na Apple, cada um fica no seu grupo de subscrições. No RevenueCat, entram todos na oferta `default`, cada um no seu pacote.
3. No RevenueCat, em **Restore behavior**, escolher que a compra fica com o cliente original. Assim não passa de uma conta para outra.
4. No RevenueCat, criar o webhook para `https://www.montramontijo.pt/api/store/webhook`, com um valor secreto em **Authorization header**.
5. Na Vercel, pôr `REVENUECAT_API_KEY` (a chave secreta) e `REVENUECAT_WEBHOOK_SECRET`.
6. Durante os testes e a revisão das lojas, pôr `STORE_SANDBOX_ENABLED` a `true`. Depois da aprovação, apagar: com ela, quem testa a app fica com o plano sem pagar.
7. Pôr `STORE_PURCHASES_ENABLED` a `true` e publicar de novo.

Para fechar as compras novas, põe `STORE_PURCHASES_ENABLED` a `false`. Não retires `REVENUECAT_API_KEY` enquanto houver planos comprados na app, porque deixavam de ser acertados.
