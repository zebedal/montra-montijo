# Informação legal

A lei do comércio eletrónico (artigo 10.º do Decreto-Lei 7/2004) obriga quem vende num site a mostrar o nome, o NIF, a morada e o email. Aqui estão em `/informacao-legal`, com link no rodapé. A página pede ao Google para não a mostrar e fica fora do sitemap, mas qualquer pessoa com o link a pode abrir.

## Preencher, em cada montra

O repositório é público: não escrevas estes dados em código, commits, pull requests, issues nem mensagens. É o dono que os preenche, na Vercel do projeto dessa montra, em Settings > Environment Variables, só para **Production**:

| Nome | Valor |
| --- | --- |
| `LEGAL_OWNER_NAME` | Nome completo, como está nas Finanças |
| `LEGAL_OWNER_TAX_ID` | NIF |
| `LEGAL_OWNER_ADDRESS` | Morada completa, numa só linha, com código postal e localidade |

Depois é preciso uma publicação nova. Enquanto faltar um dos três, a página não existe e os links para ela não aparecem.

`ownerName`, em `terra/config.ts`, é só o nome do responsável pelos dados que aparece na Política de Privacidade.

## O que é igual em todas as montras

Os textos de `/termos-e-condicoes` e da Política de Privacidade. Antes de publicar, cada montra confirma que são verdade lá, em especial:

- **Reembolso nos primeiros 14 dias:** faz-se à mão no Stripe, com a nota de crédito (`docs/faturacao.md`). É preciso também terminar a subscrição.
- **Centro de arbitragem:** os termos dizem que a montra não aderiu a nenhum. Se aderir, a lei obriga a dizer qual e a pôr o link.
- **Avisos por email:** 30 dias antes de mudar um preço e 15 dias antes de mudar os termos.
