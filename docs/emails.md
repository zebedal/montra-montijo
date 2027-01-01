# Emails

Todos os emails do site usam o modelo de `lib/emails/template.ts` (logótipo, toldo, botão e rodapé). Cada email em `lib/resend/` só define o texto. O que vier de fora, como nomes de negócios, tem de passar por `escapeHtml`.

## Emails do Supabase

A confirmação de registo e a recuperação da palavra-passe são enviadas pelo Supabase. Os modelos estão em `supabase/templates/`, mas **não são publicados com o site**: têm de ser colados no painel do Supabase, em Authentication > Emails > Templates.

| Modelo no painel | Assunto | Ficheiro |
| --- | --- | --- |
| Confirm sign up | Confirme o seu email na Montra Montijo | `confirmacao-registo.html` |
| Reset password | Defina uma nova palavra-passe na Montra Montijo | `recuperacao-palavra-passe.html` |

O botão usa `{{ .RedirectTo }}&token_hash={{ .TokenHash }}`, que abre `/auth/callback`. Assim o link funciona mesmo quando o email é aberto noutro browser ou telemóvel. Depende de o site enviar sempre `redirectTo` com `?next=...&flow=...` e de esse endereço estar autorizado em Authentication > URL Configuration.

Se o projeto Supabase servir mais do que um site, o modelo tem de escolher o site: ver [base-de-dados-partilhada.md](base-de-dados-partilhada.md).
