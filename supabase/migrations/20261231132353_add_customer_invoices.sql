-- Uma linha por mensalidade paga, para nunca emitir duas faturas-recibo.
-- Sem ligação ao negócio: o registo tem de sobreviver à eliminação da conta.
create table public.customer_invoices (
  stripe_invoice_id text primary key,
  document_id bigint unique,
  claimed_at timestamptz,
  issued_at timestamptz,
  emailed_at timestamptz,
  completed_at timestamptz,
  failure_notified_at timestamptz,
  last_error text,
  created_at timestamptz not null default now()
);

-- Só o servidor usa esta tabela: fica sem regras de acesso.
alter table public.customer_invoices enable row level security;
