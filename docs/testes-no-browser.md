# Testes no browser

Abrem o site num browser e usam-no como um cliente. Apanham falhas nos ecrãs, nas regras de acesso da base de dados e na ligação ao Stripe, que os testes de `yarn test` só imitam. Correm em cada pull request e em cada push para `develop` e `main` (`.github/workflows/testes.yml`, tarefa `site`). Não têm custos.

## O que experimentam

| Ficheiro em `tests/site/` | Percurso |
| --- | --- |
| `negocio-gratuito.spec.ts` | Preencher o formulário sem conta, criar a conta, confirmar o email, publicar com logótipo, ser encontrado na pesquisa, receber um pedido de orçamento, editar e apagar. Confirma também que outra conta não muda o negócio nem vê o pedido |
| `reivindicacao.spec.ts` | Reivindicar uma ficha criada pela Montra, entrar na conta a meio, ser aprovado na administração e receber a ficha com o mês de Destaque |
| `plano-pago.spec.ts` | Publicar com o Destaque pago, mudar para Premium, cancelar, reativar e voltar ao Gratuito quando a subscrição acaba |

São poucos de propósito: são mais lentos e mudam com os ecrãs. Junta um percurso só se for essencial; o resto testa-se em `yarn test`. Não dependem dos dados de nenhuma terra: as contas, a categoria e os negócios são inventados.

## O que é verdadeiro e o que não é

- **Base de dados, contas e ficheiros:** um Supabase local, criado vazio em cada corrida com `supabase/esquema.sql` e as migrações mais recentes.
- **Stripe:** o verdadeiro, em modo de teste. Os avisos (webhooks) são lidos da conta de teste e entregues ao site pelo próprio teste.
- **Formulário do cartão:** não é preenchido, porque o Stripe o protege contra robôs. O teste confirma que a página abre com o preço certo e paga pela API de teste (`tests/site/stripe.ts`).
- **Emails:** ficam guardados no teste (`tests/site/correio.ts`). Nenhum é enviado.
- **Tudo o resto** (mapas, Google Analytics, Facebook, InvoiceXpress) está desligado. `tests/site/rede-segura.mjs` recusa qualquer ligação do site que não seja a este computador ou ao Stripe, e uma chave do Stripe que não seja de teste para logo os testes.

## Segredo no GitHub

`STRIPE_TEST_SECRET_KEY`: a chave secreta (`sk_test_…`) da área de testes do Stripe. Guarda-se no repositório, em Settings > Secrets and variables > Actions. Sem ela, o teste dos pagamentos é saltado e aparece um aviso na página da verificação. Os preços de teste são criados sozinhos na primeira vez.

Cada montra guarda a chave de teste da sua conta.

## Correr no computador

Com o Docker ligado:

```bash
yarn playwright install chromium   # só na primeira vez
yarn test:site
```

Para testar também os pagamentos, define `STRIPE_TEST_SECRET_KEY` no terminal. Depois da primeira vez, `yarn playwright test` repete os testes sem recompilar o site. Para desligar a base de dados: `npx supabase stop --no-backup --workdir tests/site`.

## Quando um teste falha

A página da verificação no GitHub guarda durante 7 dias o ficheiro `testes-no-browser`, com a imagem do ecrã e os passos até à falha.

## Atualizar `supabase/esquema.sql`

Não é preciso a cada migração: as que têm data posterior a `SCHEMA_VERSION`, em `tests/site/preparar.ts`, correm por cima. Se algum dia o ficheiro for renovado a partir de produção, muda também essa data.
