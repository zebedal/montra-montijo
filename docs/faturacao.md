# Faturação

Cada mensalidade paga gera uma fatura-recibo no InvoiceXpress, enviada por email ao cliente. O recibo do Stripe só prova o pagamento: não é uma fatura.

## Como funciona

1. A página de pagamento do Stripe pede a morada, o nome da empresa e o NIF.
2. O Stripe avisa o site com `invoice.paid`, na primeira mensalidade e em cada renovação.
3. O site cria um rascunho, confirma que o total é igual ao valor pago e sem IVA, torna-o definitivo e pede ao InvoiceXpress que o envie.

A tabela `customer_invoices`, já criada em produção, guarda cada passo. Se algo falhar, o Stripe repete o aviso e o site continua onde parou, sem emitir outra fatura. À primeira falha, segue um aviso para o email da Montra.

Uma mensalidade coberta por crédito, sem pagamento, não gera documento. Um NIF com o dígito de controlo errado fica fora da fatura, e o caso aparece nos registos da Vercel.

## Aviso de pagamento

Cada pagamento envia um aviso para o email da Montra, com os dados necessários para a fatura. Com a emissão automática ligada, as renovações deixam de enviar aviso.

## Ativar

A emissão está desligada enquanto `INVOICEXPRESS_ENABLED` não for `true`. O webhook do Stripe já recebe `invoice.paid`, por isso a ordem importa:

1. Criar a conta no InvoiceXpress.
2. Definir `INVOICEXPRESS_ACCOUNT` e `INVOICEXPRESS_API_KEY` na Vercel, só em produção, e voltar a publicar.
3. Testar em `/admin/faturacao`, com a conta de administrador. O teste cria um rascunho e apaga-o. Se o imposto `IVA0` não existir na conta, o InvoiceXpress aplica outro e o teste avisa.
4. Com o primeiro cliente pagante: assinar o plano, configurar a comunicação à AT e registar a série. O período grátis não inclui a comunicação à AT.
5. Definir `INVOICEXPRESS_ENABLED` como `true` e voltar a publicar.

## Fica à mão

- **Reembolsos:** emitir a nota de crédito no InvoiceXpress.
- **Pagamentos anteriores à ativação:** emitir no Portal das Finanças.
- **Limite do plano:** com o limite de documentos esgotado, a emissão falha e chega o aviso. É preciso subir de plano em menos de três dias, ou emitir à mão.

## IVA

A Montra está isenta pelo artigo 53.º do CIVA (código `M10`). Se passar ao regime normal, muda as constantes de `lib/invoicexpress/invoice-receipt.ts`, a confirmação do total em `issueInvoiceReceipt.ts` e decide se os preços passam a incluir IVA.
