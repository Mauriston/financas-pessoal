# Fundação (financas-pessoal) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Colocar de pé o esqueleto de ponta a ponta do app financas-pessoal — repositório, auth, banco, deploy e sincronização automática de contas/transações do Banco MCP para o Supabase — validando as decisões de arquitetura mais arriscadas antes de investir em UI.

**Architecture:** React + TypeScript + Vite + Tailwind no frontend, Supabase (Postgres + Auth) como backend com RLS restrita ao usuário dono, deploy no Vercel a partir do GitHub. A sincronização bancária não roda no Vercel: é um scheduled task desta automação Claude que chama o Banco MCP, grava os dados via um script Node versionado no repo (`scripts/sync`) usando a chave de serviço do Supabase guardada como segredo do ambiente de automação.

**Tech Stack:** React, TypeScript, Vite, Tailwind CSS, React Router, Vitest + React Testing Library, Supabase (`@supabase/supabase-js`), Node/tsx para o script de sync, Vercel, GitHub.

**Spec:** `docs/superpowers/specs/2026-12-02-financas-pessoal-design.md` (design completo do financas-pessoal — este plano implementa só o subsistema de Fundação; os demais goals do design ficam para os Planos 2-5).

## Global Constraints

- Repositório GitHub privado `financas-pessoal`.
- Stack obrigatória: React + TypeScript + Vite + Tailwind CSS.
- Banco: Supabase (Postgres), projeto dedicado e isolado, RLS restrita ao `user_id` do dono em toda tabela.
- Hospedagem: GitHub Pages, deploy automático via GitHub Actions (ver Task 6 — decisão tomada após a Task 5, revertendo a escolha original de Vercel; Vercel só entra no Plano 4, para a function do holerite).
- Mobile-first (layout e testes manuais consideram viewport de celular).
- Nenhuma credencial bancária no app; extração de dados bancários só via Banco MCP.
- Chave de serviço do Supabase nunca no repositório nem no bundle do frontend; vive só como segredo do ambiente de automação.
- Auth: Supabase Auth e-mail/senha, usuário único.
- Horário do sync diário: 03:00 (horário de Recife, `America/Recife`).

## Review Focus

- Sync disparado duas vezes para o mesmo dia não deve duplicar transações (upsert idempotente por ID).
- Conexão com o Banco MCP falhar no meio do sync não deve corromper dados já gravados nem travar o próximo disparo agendado — falha parcial fica registrada em `sync_log`.
- Login com e-mail/senha incorretos mostra erro claro na UI, não fica em loading infinito.
- Usuário autenticado não consegue ler dado de outro `user_id` nem manipulando IDs na UI — RLS bloqueia no banco, não só esconde na tela.
- Variável de ambiente do Supabase ausente no Vercel falha o build/boot do app de forma clara, não silenciosamente em runtime.

---

## File Structure

```
financas-pessoal/
  package.json, vite.config.ts, tailwind.config.ts, tsconfig.json, index.html
  src/
    main.tsx, App.tsx
    lib/supabaseClient.ts
    auth/useAuth.ts, auth/LoginPage.tsx, auth/ProtectedRoute.tsx
    dashboard/DashboardPage.tsx
    types/database.ts
  scripts/sync/transform.ts, scripts/sync/upsert.ts, scripts/sync/run.ts
  supabase/schema.sql
  tests/
    auth/ProtectedRoute.test.tsx, auth/LoginPage.test.tsx
    lib/supabaseClient.test.ts
    dashboard/DashboardPage.test.tsx
    scripts/sync/transform.test.ts, scripts/sync/upsert.test.ts, scripts/sync/run.test.ts
  docs/superpowers/specs/2026-12-02-financas-pessoal-design.md
  docs/superpowers/plans/2026-12-02-fundacao-plan.md
```

---

### Task 1: Repositório e scaffold

**Files:**
- Create: repositório GitHub `financas-pessoal` (privado)
- Create: `package.json`, `vite.config.ts`, `tailwind.config.ts`, `tsconfig.json`, `index.html`, `src/main.tsx`, `src/App.tsx`
- Create: `docs/superpowers/specs/2026-12-02-financas-pessoal-design.md` (copiado do scratchpad)
- Create: `docs/superpowers/plans/2026-12-02-fundacao-plan.md` (copiado do scratchpad)

**Interfaces:**
- Produces: projeto Vite (`npm run dev`, `npm run build`, `npm run test` funcionando) que as próximas tasks estendem.

- [ ] **Step 1: Criar repositório privado `financas-pessoal` no GitHub**

Run: `gh repo create financas-pessoal --private --description "Painel financeiro pessoal"`
Expected: repositório criado, URL retornada.

- [ ] **Step 2: Clonar e scaffoldar com Vite (template react-ts)**

Run: `npm create vite@latest . -- --template react-ts` dentro do clone, depois `npm install`.
Expected: `npm run dev` sobe em `localhost:5173` sem erro.

- [ ] **Step 3: Adicionar Tailwind CSS**

Seguir o setup oficial do Tailwind para Vite (`tailwindcss`, `postcss`, `autoprefixer`, `tailwind.config.ts`, diretivas em `src/index.css`).
Expected: uma classe Tailwind (ex. `bg-red-500`) aplicada em `App.tsx` aparece visualmente ao rodar `npm run dev`.

- [ ] **Step 4: Adicionar Vitest + React Testing Library + React Router**

Run: `npm install -D vitest @testing-library/react @testing-library/jest-dom jsdom` e `npm install react-router-dom`.
Configurar `vite.config.ts` com `test: { environment: 'jsdom' }` e um `tests/setup.ts` importando `@testing-library/jest-dom`.
Expected: `npm run test -- --run` executa (0 testes, sem erro de configuração).

- [ ] **Step 5: Copiar design doc e este plano para `docs/superpowers/`**

Copiar os dois arquivos do scratchpad para os caminhos indicados em Files.

- [ ] **Step 6: Commit e push**

```bash
git add -A
git commit -m "chore: scaffold do projeto com Vite, Tailwind, Vitest e docs do design"
git push -u origin main
```

---

### Task 2: Projeto Supabase, schema e RLS

**Files:**
- Create: `supabase/schema.sql`

**Interfaces:**
- Produces: projeto Supabase com tabelas `accounts`, `transactions`, `sync_log`, todas com coluna `user_id uuid references auth.users` e RLS `using (auth.uid() = user_id)`; URL do projeto, chave anon e chave de serviço anotadas para as próximas tasks.

- [ ] **Step 1: Criar o projeto Supabase dedicado**

Obter um access token do Supabase via `request_credential` (host `api.supabase.com`) se necessário, depois:

Run: `supabase orgs list` (achar o org id), em seguida `supabase projects create financas-pessoal --org-id <ORG_ID> --region sa-east-1 --db-password <senha gerada>`.
Expected: projeto criado, `project_ref` retornado.

- [ ] **Step 2: Escrever `supabase/schema.sql`**

Tabelas desta task (as demais tabelas do design completo entram nos Planos 2-4):

```sql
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
```

`sync_log` não tem `user_id` (é operacional, de uso único) — RLS não se aplica; acesso só pela chave de serviço.

- [ ] **Step 2b: Aplicar o schema**

Run: `supabase db push` (ou `psql` direto com a connection string do projeto) apontando para o projeto criado.
Expected: as três tabelas existem no projeto; `select * from accounts` como anon (sem sessão) retorna vazio/erro de permissão, não todas as linhas.

- [ ] **Step 3: Verificar RLS com dois usuários de teste**

Criar dois usuários (`supabase.auth.admin.createUser`) e, autenticado como cada um, inserir uma linha em `accounts` para si e tentar ler a do outro.
Expected: usuário A não vê a linha de B (0 linhas retornadas), confirmando a RLS do Review Focus "usuário não lê dado de outro user_id".

- [ ] **Step 4: Habilitar provedor e-mail/senha no Auth**

Confirmar no projeto Supabase que o provedor "Email" está habilitado e "Confirm email" conforme preferência (uso individual — pode desabilitar confirmação por e-mail para simplificar o primeiro login).

- [ ] **Step 5: Criar o usuário do dono**

Run: criar o usuário único do app (e-mail do dono) via `supabase.auth.admin.createUser` com senha inicial.

- [ ] **Step 6: Commit**

```bash
git add supabase/schema.sql
git commit -m "feat: schema inicial do Supabase (accounts, transactions, sync_log) com RLS"
```

---

### Task 3: Cliente Supabase e configuração de ambiente no frontend

**Files:**
- Create: `src/lib/supabaseClient.ts`
- Create: `.env.local` (não commitado — adicionar ao `.gitignore`), `.env.example`
- Test: `tests/lib/supabaseClient.test.ts`

**Interfaces:**
- Consumes: nenhuma (primeira peça de app code).
- Produces: `supabaseClient: SupabaseClient` exportado de `src/lib/supabaseClient.ts`, usado por todas as tasks seguintes que leem/escrevem no Supabase pelo navegador.

- [ ] **Step 1: Escrever o teste de falha clara sem env vars**

```typescript
// tests/lib/supabaseClient.test.ts
import { describe, it, expect, vi } from 'vitest'

describe('supabaseClient', () => {
  it('throws a clear error when VITE_SUPABASE_URL is missing', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', '')
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anykey')
    await expect(import('../../src/lib/supabaseClient')).rejects.toThrow(
      /VITE_SUPABASE_URL/
    )
  })
})
```

- [ ] **Step 2: Rodar o teste e confirmar que falha**

Run: `npm run test -- --run tests/lib/supabaseClient.test.ts`
Expected: FAIL (arquivo `src/lib/supabaseClient.ts` não existe ainda).

- [ ] **Step 3: Implementar `src/lib/supabaseClient.ts`**

Exporta `supabaseClient: SupabaseClient`, criado com `createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY)`. No topo do módulo, lança `Error` com mensagem contendo `VITE_SUPABASE_URL` se a variável estiver vazia/ausente (mesmo para `VITE_SUPABASE_ANON_KEY`).

- [ ] **Step 4: Rodar o teste e confirmar que passa**

Run: `npm run test -- --run tests/lib/supabaseClient.test.ts`
Expected: PASS.

- [ ] **Step 5: Preencher `.env.local` com os valores reais do projeto (Task 2) e criar `.env.example` com placeholders**

Adicionar `.env.local` ao `.gitignore`.

- [ ] **Step 6: Commit**

```bash
git add src/lib/supabaseClient.ts tests/lib/supabaseClient.test.ts .env.example .gitignore
git commit -m "feat: cliente Supabase com validação explícita de env vars"
```

---

### Task 4: Autenticação (login, logout, rota protegida)

**Files:**
- Create: `src/auth/useAuth.ts`, `src/auth/LoginPage.tsx`, `src/auth/ProtectedRoute.tsx`
- Modify: `src/App.tsx` (rotas)
- Test: `tests/auth/ProtectedRoute.test.tsx`, `tests/auth/LoginPage.test.tsx`

**Interfaces:**
- Consumes: `supabaseClient` de `src/lib/supabaseClient.ts` (Task 3).
- Produces: hook `useAuth(): { user: User | null, loading: boolean, signIn(email, password): Promise<{ error: string | null }>, signOut(): Promise<void> }`; componente `ProtectedRoute({ children }: { children: ReactNode })`. A Task 5 (dashboard) é renderizada dentro de `ProtectedRoute`.

- [ ] **Step 1: Escrever o teste de `ProtectedRoute` sem sessão**

```tsx
// tests/auth/ProtectedRoute.test.tsx
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { vi } from 'vitest'
import { ProtectedRoute } from '../../src/auth/ProtectedRoute'
import * as useAuthModule from '../../src/auth/useAuth'

it('redirects to /login when there is no user', () => {
  vi.spyOn(useAuthModule, 'useAuth').mockReturnValue({
    user: null, loading: false, signIn: vi.fn(), signOut: vi.fn(),
  })
  render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <ProtectedRoute><div>Conteúdo privado</div></ProtectedRoute>
    </MemoryRouter>
  )
  expect(screen.queryByText('Conteúdo privado')).not.toBeInTheDocument()
})
```

- [ ] **Step 2: Rodar e confirmar falha**

Run: `npm run test -- --run tests/auth/ProtectedRoute.test.tsx`
Expected: FAIL (módulo não existe).

- [ ] **Step 3: Implementar `useAuth` e `ProtectedRoute`**

`useAuth` assina `supabaseClient.auth.onAuthStateChange` e expõe `user`/`loading` via estado; `signIn` chama `supabaseClient.auth.signInWithPassword` retornando `{ error: error?.message ?? null }`; `signOut` chama `supabaseClient.auth.signOut()`. `ProtectedRoute` usa `useAuth()`; enquanto `loading` renderiza nada (ou um spinner simples); sem `user`, `<Navigate to="/login" />`; com `user`, renderiza `children`.

- [ ] **Step 4: Rodar e confirmar que passa**

Run: `npm run test -- --run tests/auth/ProtectedRoute.test.tsx`
Expected: PASS.

- [ ] **Step 5: Escrever o teste de erro de login (Review Focus: credenciais inválidas)**

```tsx
// tests/auth/LoginPage.test.tsx
it('shows a clear error message on invalid credentials', async () => {
  vi.spyOn(useAuthModule, 'useAuth').mockReturnValue({
    user: null, loading: false,
    signIn: vi.fn().mockResolvedValue({ error: 'Invalid login credentials' }),
    signOut: vi.fn(),
  })
  render(<LoginPage />)
  await userEvent.type(screen.getByLabelText(/e-mail/i), 'a@b.com')
  await userEvent.type(screen.getByLabelText(/senha/i), 'wrong')
  await userEvent.click(screen.getByRole('button', { name: /entrar/i }))
  expect(await screen.findByText(/invalid login credentials/i)).toBeInTheDocument()
})
```

- [ ] **Step 6: Rodar e confirmar falha, depois implementar `LoginPage`**

`LoginPage` é um formulário controlado (e-mail, senha) que chama `signIn` do `useAuth()` no submit e exibe `error` retornado num elemento de texto visível. Rodar o teste até passar.

- [ ] **Step 7: Ligar as rotas em `App.tsx`**

`/login` → `LoginPage`; `/dashboard` → `ProtectedRoute` envolvendo um placeholder inline (`<div>Dashboard</div>`) — a Task 5 substitui esse placeholder pelo `DashboardPage` real; rota raiz redireciona para `/dashboard`.

- [ ] **Step 8: Commit**

```bash
git add src/auth src/App.tsx tests/auth
git commit -m "feat: autenticação com Supabase Auth e rota protegida"
```

---

### Task 5: Dashboard mínimo (lista de contas/saldos)

**Files:**
- Create: `src/dashboard/DashboardPage.tsx`, `src/types/database.ts`
- Test: `tests/dashboard/DashboardPage.test.tsx`

**Interfaces:**
- Consumes: `supabaseClient` (Task 3); tabela `accounts` (Task 2) com colunas `institution: string`, `label: string | null`, `balance: number | null`.
- Produces: `DashboardPage` renderizado dentro da rota `/dashboard` (Task 4).

- [ ] **Step 1: Escrever o teste com contas mockadas**

```tsx
// tests/dashboard/DashboardPage.test.tsx
it('renders each account with its balance', async () => {
  vi.spyOn(supabaseClientModule.supabaseClient, 'from').mockReturnValue({
    select: vi.fn().mockResolvedValue({
      data: [{ id: '1', institution: 'Inter', label: 'Conta corrente', balance: 1234.56 }],
      error: null,
    }),
  } as any)
  render(<DashboardPage />)
  expect(await screen.findByText('Inter')).toBeInTheDocument()
  expect(await screen.findByText(/1\.234,56/)).toBeInTheDocument()
})
```

- [ ] **Step 2: Rodar e confirmar falha**

Run: `npm run test -- --run tests/dashboard/DashboardPage.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Definir `src/types/database.ts`**

`export type Account = { id: string; institution: string; label: string | null; balance: number | null }`.

- [ ] **Step 4: Implementar `DashboardPage`**

Busca `supabaseClient.from('accounts').select('*')` num `useEffect`; renderiza lista mobile-first (uma linha por conta: instituição, rótulo, saldo formatado em `Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })`). Estado vazio mostra "Nenhuma conta sincronizada ainda".

- [ ] **Step 5: Rodar e confirmar que passa**

Run: `npm run test -- --run tests/dashboard/DashboardPage.test.tsx`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/dashboard src/types tests/dashboard
git commit -m "feat: dashboard minimo listando contas e saldos"
```

---

### Task 6: Deploy no GitHub Pages

**Files:**
- Modify: `src/App.tsx` (trocar `BrowserRouter` por `HashRouter` — GitHub Pages não reescreve URLs no servidor, então rotas como `/dashboard` dariam 404 ao recarregar com `BrowserRouter`)
- Modify: `vite.config.ts` (adicionar `base: '/financas-pessoal/'`, path do projeto no GitHub Pages)
- Create: `.github/workflows/deploy.yml`

**Interfaces:**
- Consumes: repositório `financas-pessoal` (Task 1), variáveis `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` (Task 3) — aqui como **GitHub Actions secrets**, não env vars locais.
- Produces: URL pública do app em produção (`https://mauriston.github.io/financas-pessoal/`), usada para verificação manual nas próximas tasks.

- [ ] **Step 1: Trocar `BrowserRouter` por `HashRouter` em `src/App.tsx`**

Só troca o import e o componente wrapper (`BrowserRouter` → `HashRouter`); `Routes`/`Route`/`Navigate` não mudam. Rodar a suíte de testes existente (Tasks 4/5) para confirmar que nada quebrou — os testes usam `MemoryRouter`, não são afetados pela troca, mas rode mesmo assim.

- [ ] **Step 2: Adicionar `base` em `vite.config.ts`**

`base: '/financas-pessoal/'` na config do Vite (nome do repositório — GitHub Pages de projeto serve a partir desse subpath).

- [ ] **Step 3: Criar os secrets do repositório**

Run: `gh secret set VITE_SUPABASE_URL --body "https://pjypkoduzjjuiojuiuqo.supabase.co"` e `gh secret set VITE_SUPABASE_ANON_KEY --body "<valor fornecido pelo dono>"`. **Nunca** usar a chave de serviço aqui — só a publishable/anon.

- [ ] **Step 4: Criar `.github/workflows/deploy.yml`**

Workflow com trigger `on: push: branches: [main]` e `workflow_dispatch:` (permite disparo manual para testar antes do merge); job de build (`actions/setup-node`, `npm ci`, `npm run build` com `env: VITE_SUPABASE_URL: ${{ secrets.VITE_SUPABASE_URL }}` e `VITE_SUPABASE_ANON_KEY: ${{ secrets.VITE_SUPABASE_ANON_KEY }}`), depois `actions/upload-pages-artifact@v3` apontando para `dist/` e `actions/deploy-pages@v4` num job separado com `permissions: pages: write, id-token: write` e `environment: github-pages`.

- [ ] **Step 5: Habilitar GitHub Pages via Actions**

Run: `gh api -X POST repos/mauriston/financas-pessoal/pages -f "build_type=workflow"` (se já existir, usar `-X PUT` no mesmo endpoint). Precisa rodar só uma vez por repositório.

- [ ] **Step 6: Disparar o workflow manualmente para testar (antes do merge)**

Run: `gh workflow run deploy.yml --ref feature/fundacao` e acompanhar com `gh run watch`.
Expected: workflow verde, artifact publicado.

- [ ] **Step 7: Verificar a página de login em produção**

Run: `curl -s https://mauriston.github.io/financas-pessoal/#/login | grep -i "entrar"` (ou abrir no navegador — com `HashRouter`, a URL de login é `.../#/login`)
Expected: a página carrega e contém o formulário de login, não uma tela de erro.

- [ ] **Step 8: Commit**

```bash
git add src/App.tsx vite.config.ts .github/workflows/deploy.yml
git commit -m "feat: deploy automatico no GitHub Pages via Actions"
```

---

### Task 7: Transformação e upsert do sync (Banco MCP → Supabase)

**Files:**
- Create: `scripts/sync/transform.ts`, `scripts/sync/upsert.ts`
- Test: `tests/scripts/sync/transform.test.ts`, `tests/scripts/sync/upsert.test.ts`
- Create: `tests/fixtures/mcp-accounts.json`, `tests/fixtures/mcp-transactions.json` (capturadas de uma chamada real às ferramentas do Banco MCP antes de escrever os testes)

**Interfaces:**
- Produces: `transformAccounts(raw: unknown[], userId: string): AccountRow[]`, `transformTransactions(raw: unknown[], userId: string, accountIdByMcpId: Record<string, string>): TransactionRow[]`, `upsertAccounts(client: SupabaseClient, rows: AccountRow[]): Promise<{ id: string; mcp_account_id: string }[]>` (retorna as linhas upsertadas, não só a contagem — a Task 8 usa `id`/`mcp_account_id` de cada uma para montar `accountIdByMcpId` antes de transformar as transações), `upsertTransactions(client: SupabaseClient, rows: TransactionRow[]): Promise<number>`. Consumidas pela Task 8 (`scripts/sync/run.ts`).

- [ ] **Step 1: Capturar payloads reais do MCP como fixtures**

Chamar `mcp__Banco_MCP__openfinance_list_accounts` e `mcp__Banco_MCP__openfinance_list_transactions` (ou `_by_item`) para a conexão existente ("Inter") e salvar as respostas em `tests/fixtures/mcp-accounts.json` e `tests/fixtures/mcp-transactions.json`. Anotar no topo de cada fixture os nomes de campo observados (ex.: `id`, `name`, `balance`) — esses nomes é que os testes do Step 2 usam.

- [ ] **Step 2: Escrever o teste de transformação de contas**

```typescript
// tests/scripts/sync/transform.test.ts
import fixture from '../../fixtures/mcp-accounts.json'

it('maps MCP account fields to AccountRow', () => {
  const [row] = transformAccounts(fixture, 'user-1')
  expect(row).toMatchObject({
    user_id: 'user-1',
    mcp_account_id: fixture[0].id, // ajustar ao campo real observado no Step 1
    balance: fixture[0].balance,
  })
})
```

- [ ] **Step 3: Rodar e confirmar falha**

Run: `npm run test -- --run tests/scripts/sync/transform.test.ts`
Expected: FAIL.

- [ ] **Step 4: Implementar `transformAccounts` e `transformTransactions` em `scripts/sync/transform.ts`**

Funções puras (sem I/O); usam os nomes de campo reais anotados no Step 1. `transformTransactions` ignora (não lança) transações cujo `account_id` não é encontrado em `accountIdByMcpId`, e retorna também a contagem de ignoradas (para o `sync_log` da Task 8 registrar).

- [ ] **Step 5: Rodar e confirmar que passa**

Run: `npm run test -- --run tests/scripts/sync/transform.test.ts`
Expected: PASS.

- [ ] **Step 6: Escrever o teste de upsert idempotente (Review Focus: sync duplicado não duplica linhas)**

```typescript
// tests/scripts/sync/upsert.test.ts
it('upserts the same transaction twice without creating a duplicate', async () => {
  const client = makeFakeSupabaseClient() // helper de teste com tabela em memória
  const row = { user_id: 'u1', mcp_transaction_id: 't1', account_id: 'a1', description: 'x', amount: 10, occurred_at: '2026-12-01' }
  await upsertTransactions(client, [row])
  await upsertTransactions(client, [row])
  expect(client.__table('transactions')).toHaveLength(1)
})
```

- [ ] **Step 7: Rodar e confirmar falha**

Run: `npm run test -- --run tests/scripts/sync/upsert.test.ts`
Expected: FAIL.

- [ ] **Step 8: Implementar `upsertAccounts`/`upsertTransactions` em `scripts/sync/upsert.ts`**

Usam `client.from('accounts').upsert(rows, { onConflict: 'user_id,mcp_account_id' }).select('id, mcp_account_id')` e o equivalente para `transactions` com `onConflict: 'user_id,mcp_transaction_id'` (os `unique` constraints da Task 2); `upsertAccounts` retorna o array `{ id, mcp_account_id }[]` resultante do `.select()`, `upsertTransactions` retorna a contagem de linhas afetadas.

- [ ] **Step 9: Rodar e confirmar que passa**

Run: `npm run test -- --run tests/scripts/sync/upsert.test.ts`
Expected: PASS.

- [ ] **Step 10: Commit**

```bash
git add scripts/sync tests/scripts/sync tests/fixtures
git commit -m "feat: transformacao e upsert idempotente de contas e transacoes do MCP"
```

---

### Task 8: Orquestração do sync, agendamento e verificação de estabilidade de IDs

**Files:**
- Create: `scripts/sync/run.ts`
- Test: `tests/scripts/sync/run.test.ts`

**Interfaces:**
- Consumes: `transformAccounts`, `transformTransactions`, `upsertAccounts`, `upsertTransactions` (Task 7); tabela `sync_log` (Task 2).
- Produces: CLI `node scripts/sync/run.ts <arquivo-json-com-dados-do-mcp>`, chamada pelo prompt do scheduled task.

- [ ] **Step 1: Escrever o teste de registro de falha parcial (Review Focus: falha no meio do sync não corrompe nem trava o próximo disparo)**

```typescript
// tests/scripts/sync/run.test.ts
it('logs a partial_failure and still records what succeeded before the error', async () => {
  const client = makeFakeSupabaseClient()
  const input = { accounts: validAccountsFixture, transactions: malformedTransactionsFixture }
  const result = await runSync(client, input, 'user-1')
  expect(result.status).toBe('partial_failure')
  expect(client.__table('sync_log')[0]).toMatchObject({ status: 'partial_failure' })
  expect(client.__table('accounts').length).toBeGreaterThan(0)
})
```

- [ ] **Step 2: Rodar e confirmar falha**

Run: `npm run test -- --run tests/scripts/sync/run.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementar `runSync(client, input, userId)` e o CLI em `scripts/sync/run.ts`**

`runSync` grava uma linha `sync_log` com `status: 'running'`, chama `transformAccounts` + `upsertAccounts` (Task 7) e usa o array retornado por `upsertAccounts` para montar `accountIdByMcpId: Record<string, string>` (`mcp_account_id → id`) antes de chamar `transformTransactions` + `upsertTransactions` — cada etapa dentro do seu próprio `try/catch` (uma etapa falhar não impede a outra de já ter sido tentada), atualiza a linha ao final com `status` (`success`, `partial_failure` ou `failure`), contagens e `error_detail` quando houver. O CLI lê o caminho do JSON de entrada (`process.argv[2]`), monta um client Supabase com `SUPABASE_SERVICE_ROLE_KEY` do ambiente, chama `runSync` e imprime o resultado.

- [ ] **Step 4: Rodar e confirmar que passa**

Run: `npm run test -- --run tests/scripts/sync/run.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add scripts/sync/run.ts tests/scripts/sync/run.test.ts
git commit -m "feat: orquestracao do sync com registro de sucesso/falha parcial em sync_log"
```

- [ ] **Step 6: Guardar a chave de serviço do Supabase no ambiente de automação**

Usar `request_credential` para o host do projeto Supabase (`<project_ref>.supabase.co`), para que chamadas feitas por este ambiente levem a credencial automaticamente, sem ela aparecer em texto no repositório ou na conversa.

- [ ] **Step 7: Criar o scheduled task diário**

Usar `create_trigger` com `cron_expression` correspondente a 03:00 em `America/Recife` (`CRON_TZ=America/Recife 0 3 * * *`), prompt instruindo: chamar as ferramentas do Banco MCP para contas e transações, salvar a resposta num JSON temporário, rodar `node scripts/sync/run.ts <arquivo>`, reportar o resultado.

- [ ] **Step 8: Disparar o scheduled task manualmente duas vezes (mesmo dia, horas de diferença) via `fire_trigger`**

Expected: a segunda execução não cria linhas novas em `accounts`/`transactions` para os mesmos registros (confirma a suposição de estabilidade de IDs do Pluguy — ver Decisão de Implementação do design). Verificar via `select count(*)` antes/depois da segunda chamada.

- [ ] **Step 9: Registrar o resultado da verificação**

Se os IDs se mostrarem estáveis: nada a fazer, a suposição do design se confirma. Se algum recurso (conta, transação) tiver ID instável entre chamadas: documentar isso no design (`docs/superpowers/specs/...`) e ajustar `transform.ts` desse recurso para snapshot diário em vez de upsert por ID, antes de prosseguir para o Plano 2.

---

## Self-Review

**1. Cobertura do spec:** este plano cobre só o subsistema de Fundação do design (repositório, auth, schema inicial, deploy, sync de contas/transações). Os demais goals (categorização por IA, orçamento recorrente, fluxo de caixa, alertas, metas, holerite, exportação, empréstimos) ficam, de propósito, para os Planos 2-5 — não é lacuna, é a divisão em subsistemas já acordada.

**2. Steps:** cada step de código tem assinatura e teste correspondente antes da implementação; nenhum step deixa "TBD" em aberto — o único ponto de incerteza real (nomes de campo exatos do payload do MCP) é resolvido no próprio Step 1 da Task 7, antes de qualquer teste ser escrito contra eles.

**3. Consistência de tipos:** `AccountRow`/`TransactionRow` usados nas Tasks 2 (schema SQL), 5 (`Account` em `types/database.ts`) e 7-8 (transform/upsert/run) usam os mesmos nomes de coluna (`mcp_account_id`, `mcp_transaction_id`, `balance`, `occurred_at`, `category`).

**4. Review Focus:** as cinco entradas listadas acima têm teste na task que é dona do código — idempotência (Task 7, Step 6), falha parcial (Task 8, Step 1), login invalido (Task 4, Step 5), RLS entre usuários (Task 2, Step 3), env var ausente (Task 3, Step 1).

**5. Proporção:** plano maior que o design porque implementa, em detalhe testável, só a primeira de cinco fatias do design — proporcional ao que entrega, não ao design inteiro.
