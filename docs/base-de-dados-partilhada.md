# Um projeto Supabase para mais do que um site

Por norma, cada site tem o seu projeto Supabase e nada disto é preciso: sem configuração, tudo fica no schema `public`, como sempre.

Se um projeto servir dois ou mais sites, cada um usa um schema seu, com as suas tabelas, regras, funções e pastas de imagens. O site escolhe-o com `NEXT_PUBLIC_SUPABASE_SCHEMA`, que só entra numa publicação nova. O nome leva só minúsculas, algarismos e `_`, até 30 caracteres.

| | `public` | Por exemplo, `outra_terra` |
| --- | --- | --- |
| Tabelas e funções | `public.…` | `outra_terra.…` |
| Imagens dos negócios | `business-media` | `outra-terra-business-media` |
| Imagens das categorias | `category-hero` | `outra-terra-category-hero` |

O `mediaUrl` de `terra/config.ts` tem de apontar para a pasta certa.

## O que é comum

- **As contas.** O mesmo email e palavra-passe servem em todos os sites. Quem já tem conta num não cria outra.
- **A escolha de receber relatórios e as boas-vindas já fechadas**, que ficam guardadas na conta.
- **Os modelos de email**, o remetente, os endereços de retorno, o Google e a proteção contra bots.
- **A chave de servidor**, que dá acesso aos dados de todos.

Cada site mantém o seu `ADMIN_USER_ID`, a sua conta do Stripe e os seus avisos.

## Converter o SQL

As migrações estão escritas para `public`. Este comando mostra-as convertidas para outro schema, sem se ligar a nenhuma base de dados:

```bash
yarn -s tsx scripts/render-sql.ts outra_terra > /tmp/migracoes.sql
yarn -s tsx scripts/render-sql.ts outra_terra ficheiro.sql > /tmp/ficheiro.sql
```

Dá erro se alguma parte ficasse presa a `public`. As regras de `storage.objects` ficam com o schema no nome, porque essa tabela é de todos os sites: com nomes iguais, um apagava as do outro.

As migrações partem de tabelas que já existiam e incluem dados desta terra: ver [base-de-dados.md](base-de-dados.md). O SQL das tabelas de partida converte-se com o mesmo comando, mas revê o resultado. O conversor trata do que é comum a todos os sites:

- As pastas de imagens que já existam são atualizadas, em vez de darem erro.
- Os gatilhos em `auth.users` ficam com o schema no nome. O que chama `handle_new_user()` é retirado, porque quem o cria é `2-contas-comuns.sql`, já sem risco de travar os registos dos outros sites.

## Juntar um site

Faz primeiro uma cópia de segurança e um ensaio fora da produção. A ordem importa.

1. Publica este código em todos os sites que já usam o projeto. Sem ele, apagar a conta num site apaga também os dados dos outros.
2. Corre `supabase/partilhada/1-novo-schema.sql`, convertido para o schema novo.
3. Cria as tabelas de partida e corre as migrações, também convertidas, sem os dados da outra terra.
4. Corre `supabase/partilhada/2-contas-comuns.sql` em **todos** os schemas, incluindo `public`. Antes, compara `handle_new_user()` com a que está na base de dados: este ficheiro substitui-a.
5. Só depois, acrescenta o schema em Settings > API > Exposed schemas. Um schema exposto que não existe pode parar a API de todos os sites.
6. Acrescenta os endereços de retorno do site novo e troca os modelos de email pelos conjuntos.
7. Publica o site novo com `NEXT_PUBLIC_SUPABASE_SCHEMA`.

Para retirar um site, tira primeiro o schema de Exposed schemas e só depois o apagues, com o seu gatilho em `auth.users` e as suas regras em `storage.objects`.

## Registo e número de contas

O perfil nasce só com o `id`: o email está na conta. O registo por email diz em que site foi feito, em `db_schema`, e só nesse se cria o perfil. Com o Google, ou para quem já tinha conta noutro site, o perfil nasce ao voltar do Google ou ao abrir o perfil na área de cliente. Assim, o resumo semanal conta só as contas de cada site. Quem entra com a palavra-passe de outro site e nunca abre o perfil não é contado.

A [app](app.md) liga-se ao Supabase por si: numa base partilhada, também tem de escolher o schema e as pastas de imagens, e de enviar `db_schema` no registo.

Um erro a criar o perfil fica nos registos do Supabase e não trava o registo.

## Apagar a conta

Apaga só os dados deste site. O login sai também, a não ser que outro schema tenha dados da pessoa: a função `account_has_data_elsewhere` procura-os em todas as tabelas ligadas a `auth.users`, exceto nas ligações `on delete set null`, que só guardam uma referência. Se essa verificação falhar, nada é apagado.

A conta não se apaga enquanto houver neste site uma subscrição por terminar. As dos outros sites continuam lá, com o login, e cancelam-se lá.

## Modelos de email

O Supabase tem um só modelo por email. Este comando junta os dos vários sites, e o modelo escolhe pelo endereço de retorno. O primeiro serve por omissão:

```bash
yarn -s tsx scripts/join-auth-templates.ts https://www.a.pt=a.html https://www.b.pt=b.html
```

Faz o mesmo com o assunto, com cada texto num ficheiro. O remetente é um só: usa um nome que sirva a todos.
