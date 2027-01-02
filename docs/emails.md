# Emails

Todos os emails do site usam o modelo de `lib/emails/template.ts` (logótipo, toldo, botão e rodapé). Cada email em `lib/resend/` só define o texto. O que vier de fora, como nomes de negócios, tem de passar por `escapeHtml`.

## O que sai e quando

As horas são UTC. Os envios agendados estão em `vercel.json`.

### Para os donos dos negócios e quem usa o site

| Email | Quando sai |
| --- | --- |
| Boas-vindas | Ao confirmar uma conta nova criada com email |
| Negócio publicado | Ao publicar uma página |
| Completar a página | Uma vez, cerca de 7 dias depois de publicar, se faltar informação |
| Relatório mensal | Dia 1, às 09:00, com uma só sugestão. Não sai com menos de 5 visitas e nenhum contacto |
| Reivindicação recebida, aprovada ou recusada | Em cada passo do pedido |
| Fim do mês grátis | A menos de 4 dias do fim |
| Plano ativado, cobrança falhada, cancelamento agendado, subscrição terminada | Quando acontece no Stripe ou na Área de Cliente |
| Novo pedido de orçamento | Logo, para o negócio |
| Pedido de orçamento enviado | Logo, para quem pediu, se deixou email |
| Lembrete de orçamento | Uma só vez, às 09:00, 48 a 72 horas depois, se o pedido continuar como novo |
| Convite a reivindicar | Uma só vez, e só às fichas aprovadas em `terra/invitations.ts` |

O botão «Já respondi», na Área de Cliente, tira o pedido de novo e evita o lembrete. O relatório mensal desliga-se na Área de Cliente ou no link do próprio email; quem o desliga também deixa de receber o lembrete para completar a página.

Quem entra pela primeira vez vê ainda uma mensagem de boas-vindas no site (`lib/welcome.ts`). Não é um email.

### Para o email da Montra

Negócio novo, reivindicação nova, pagamento recebido, fatura por emitir, erro na app (no máximo cinco por dia), um negócio a pagar no site e na app ao mesmo tempo e, às segundas-feiras às 08:00, o resumo da semana.

### Para quem quer saber da app

Quem deixa o email em `/app` não recebe nada logo. Está prometido um só email quando a app sair, enviado à mão pelo Resend com o sim do Sérgio: ver `docs/app.md`.

## Emails do Supabase

A confirmação de registo e a recuperação da palavra-passe são enviadas pelo Supabase. Os modelos estão em `supabase/templates/`, mas **não são publicados com o site**: têm de ser colados no painel do Supabase, em Authentication > Emails > Templates.

| Modelo no painel | Assunto | Ficheiro |
| --- | --- | --- |
| Confirm sign up | Confirme o seu email na Montra Montijo | `confirmacao-registo.html` |
| Reset password | Defina uma nova palavra-passe na Montra Montijo | `recuperacao-palavra-passe.html` |

O botão usa `{{ .RedirectTo }}&token_hash={{ .TokenHash }}`, que abre `/auth/callback`. Assim o link funciona mesmo quando o email é aberto noutro browser ou telemóvel. Depende de o site enviar sempre `redirectTo` com `?next=...&flow=...` e de esse endereço estar autorizado em Authentication > URL Configuration.
