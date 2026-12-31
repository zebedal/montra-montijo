# Faturação

Cada mensalidade paga gera uma fatura-recibo no InvoiceXpress, enviada por email ao cliente. O recibo do Stripe só prova o pagamento: não é uma fatura.

## Como funciona

1. A página de pagamento do Stripe pede a morada, o nome da empresa e o NIF.
2. O Stripe avisa o site com `invoice.paid`, na primeira mensalidade e em cada renovação.
3. O site cria um rascunho, confirma que o total é igual ao valor pago e sem IVA, torna-o definitivo e pede ao InvoiceXpress que o envie.

`customer_invoices` guarda cada passo. Se algo falhar, o Stripe repete o aviso e o site continua onde parou, sem emitir outra fatura. À primeira falha, segue um aviso para o email da Montra.

Uma mensalidade coberta por crédito, sem pagamento, não gera documento. Um NIF com o dígito de controlo errado fica fora da fatura, e o caso aparece nos registos da Vercel.

## Ativar

A emissão está desligada enquanto faltarem as variáveis. A ordem importa:

1. Criar a conta no InvoiceXpress, configurar a comunicação à AT e registar a série. O período grátis não inclui a comunicação à AT.
2. Aplicar `20261231140000_add_customer_invoices.sql`, com autorização.
3. Confirmar que existe na conta um imposto chamado `IVA0`, com 0%. Se o nome não existir, o InvoiceXpress aplica o imposto por omissão, e o site recusa-se a emitir.
4. Definir `INVOICEXPRESS_ACCOUNT` e `INVOICEXPRESS_API_KEY` na Vercel, só em produção, e voltar a publicar.
5. Juntar `invoice.paid` aos avisos do webhook no Stripe.

## Fica à mão

- **Reembolsos:** emitir a nota de crédito no InvoiceXpress.
- **Pagamentos anteriores à ativação:** emitir no Portal das Finanças.
- **Limite do plano:** com o limite de documentos esgotado, a emissão falha e chega o aviso. É preciso subir de plano em menos de três dias, ou emitir à mão.

## IVA

A Montra está isenta pelo artigo 53.º do CIVA (código `M10`). Se passar ao regime normal, muda as constantes de `lib/invoicexpress/invoice-receipt.ts`, a confirmação do total em `issueInvoiceReceipt.ts` e decide se os preços passam a incluir IVA.
