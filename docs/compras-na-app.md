# Compras na app

O Destaque também se vai poder comprar na app, com a Apple ou a Google. O site está preparado, mas a compra está fechada: sem as variáveis abaixo, nada muda e a tabela nova nem é lida.

## Como funciona

1. A app chama `POST /api/store/check`, que diz se o negócio pode comprar.
2. A loja trata do pagamento.
3. O RevenueCat avisa `POST /api/store/webhook`.
4. O site pede ao RevenueCat o estado da compra e acerta o plano em `businesses`. O último estado fica em `store_subscriptions`.

O id do cliente no RevenueCat é o **id do negócio**. O conteúdo do aviso só serve para saber qual é: avisos repetidos, atrasados ou fora de ordem dão sempre o mesmo resultado.

Todos os dias, `manage-free-months` confirma as compras que já deviam ter renovado ou acabado, para o caso de um aviso se perder.

## Regras

- Um negócio não paga nos dois lados. `check` recusa quem já paga no site, e o site recusa quem paga na app. Se mesmo assim acontecer, fica o plano do site e a Montra recebe um email.
- Cada dono só pode ter um negócio com o Destaque comprado na app, porque a Apple só permite uma subscrição ativa do mesmo produto em cada conta.
- O cancelamento e o reembolso fazem-se na loja. Ao apagar um negócio ou a conta, o site avisa que a loja continua a cobrar e pede confirmação (`STORE_SUBSCRIPTION`, `acceptStoreBilling`).
- A loja envia o comprovativo ao cliente. O site não envia o email de plano ativado nem emite fatura-recibo nestas compras: confirma com o contabilista o que há a declarar.

`check` responde `{ canBuy: true, freeMonthEndsAt }` ou `{ canBuy: false, reason }`, com `closed`, `not_visible`, `already_paid` ou `other_business`.

## Passos para abrir

Cada passo precisa do sim do Sérgio.

1. Aplicar a migração `20270102130000_add_store_subscriptions.sql`.
2. Nas duas lojas e no RevenueCat, criar o produto mensal `destaque_mensal`.
3. No RevenueCat, em **Restore behavior**, escolher que a compra fica com o cliente original. Assim não passa de um negócio para outro.
4. No RevenueCat, criar o webhook para `https://www.montramontijo.pt/api/store/webhook`, com um valor secreto em **Authorization header**.
5. Na Vercel, pôr `REVENUECAT_API_KEY` (a chave secreta) e `REVENUECAT_WEBHOOK_SECRET`.
6. Durante os testes e a revisão das lojas, pôr `STORE_SANDBOX_ENABLED` a `true`. Depois da aprovação, apagar: com ela, quem testa a app fica com o plano sem pagar.
7. Pôr `STORE_PURCHASES_ENABLED` a `true` e publicar de novo.

Para fechar as compras novas, põe `STORE_PURCHASES_ENABLED` a `false`. Não retires `REVENUECAT_API_KEY` enquanto houver planos comprados na app, porque deixavam de ser acertados.
