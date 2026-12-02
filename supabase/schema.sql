-- Schema inicial do financas-pessoal: accounts, transactions, sync_log.
-- RLS: cada usuário só acessa suas próprias linhas em accounts/transactions
-- (auth.uid() = user_id). sync_log é operacional (sem user_id), sem RLS;
-- acesso apenas via chave de serviço.

create table accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  mcp_account_id text not null,
  institution text not null,
  label text,
  balance numeric,
  updated_at timestamptz not null default now(),
  unique (user_id, mcp_account_id)
);

create table transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  account_id uuid not null references accounts(id),
  mcp_transaction_id text not null,
  description text not null,
  amount numeric not null,
  occurred_at date not null,
  category text,
  category_is_override boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, mcp_transaction_id)
);

create table sync_log (
  id uuid primary key default gen_random_uuid(),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null check (status in ('running', 'success', 'partial_failure', 'failure')),
  accounts_upserted int not null default 0,
  transactions_upserted int not null default 0,
  error_detail text
);

alter table accounts enable row level security;
alter table transactions enable row level security;

create policy "accounts_owner_only" on accounts
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "transactions_owner_only" on transactions
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
