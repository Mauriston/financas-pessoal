# financas-pessoal — Design

## Intenção e porquê

App web privado e individual (uso exclusivo do dono) de acompanhamento
financeiro pessoal: saldos, gastos, faturas, orçamento/planejamento e
empréstimos. Fonte de dados primária: Banco MCP (adaptador Pluggy /
Open Finance), já conectado e conciliado por uma IA (Claude) em sessão
de automação — o app nunca guarda nem troca credenciais bancárias
diretamente. Motivação declarada: controle financeiro prático no
celular, com orçamento recorrente conciliado contra o que realmente
aconteceu nas contas, e categorização automática para reduzir trabalho
manual.

## Goals (v1)

1. Dashboard mobile-first com saldos consolidados (todas as contas/bancos
   conectados via MCP).
2. Extrato de transações (via MCP), com categoria automática por IA e
   edição manual da categoria.
3. Faturas de cartão de crédito (via MCP): valor, vencimento, itens.
4. Planejamento/orçamento recorrente: cadastro de valores recorrentes
   (salário, aluguel, assinaturas, etc.) com periodicidade, conciliados
   automaticamente contra as transações reais trazidas pelo MCP.
5. Fluxo de caixa projetado: saldo atual + recorrentes futuros + parcelas
   de fatura futura → "quanto sobra até o fim do mês".
6. Alertas de orçamento: aviso quando o gasto acumulado de uma categoria
   cruza um percentual do limite planejado (padrão 80%, ajustável).
7. Metas de economia: valor-alvo, prazo opcional, progresso visual.
8. Lembrete de vencimento de fatura/conta, exibido no app (push fica
   fora do v1 — ver Non-goals).
9. Tendência mês a mês por categoria (gráfico simples).
10. Detecção de duplicidade/anomalia: sinaliza (não bloqueia) lançamento
    fora do padrão da categoria.
11. Exportação de relatório (PDF e/ou CSV) sob demanda.
12. Seção dedicada a empréstimos: lista de empréstimos ativos (via MCP),
    saldo devedor, parcelas, taxa, histórico de evolução/amortização
    (construído a partir do histórico de syncs).
13. Login via Supabase Auth (e-mail/senha), uso restrito ao dono.
14. Sincronização automática diária (scheduled task) que chama o Banco
    MCP e grava/atualiza o Supabase — nenhuma etapa manual no dia a dia.
15. Lembrete mensal (por volta do dia 25) para upload do bilhete de
    pagamento (holerite) do mês seguinte — o dono é militar de carreira
    da Marinha e essa renda não aparece no Open Finance. Upload de
    PDF/foto; extração por IA dos valores (bruto, descontos — IR,
    INSS/contribuição, outros — e líquido); os valores extraídos
    atualizam automaticamente o item recorrente "salário líquido" do
    orçamento (goal 4), em vez de só serem exibidos.

## Non-goals (v1)

- Multi-moeda.
- Qualquer funcionalidade de investimentos além da visão consolidada de
  saldo (o MCP tem ferramentas de investimento, mas análise detalhada
  fica fora do v1).
- Push notification nativa (service worker + VAPID) — lembretes ficam
  como banner/badge dentro do app nesta versão; push é candidato natural
  de v2.
- Múltiplos usuários/contas compartilhadas.
- Edição de transações bancárias (o app reflete o que o MCP trouxe;
  only metadados como categoria são editáveis).

## Anti-goals

Mesmo funcionando tecnicamente, seria um fracasso se:

- Credenciais bancárias ou tokens do Open Finance acabassem expostos no
  frontend, no repositório ou em qualquer lugar fora do Banco MCP/Pluggy.
- O usuário precisasse digitar manualmente saldos ou transações no dia a
  dia (a automação via MCP é o ponto central do projeto).
- A categorização exigisse classificar cada lançamento manualmente sem
  nenhum auxílio de IA.
- O orçamento recorrente não se conciliasse de fato contra as
  movimentações reais (ficando só uma planilha de intenção, desconectada
  da realidade bancária).

## Constraints

- Uso individual e privado; dados financeiros sensíveis — repositório
  GitHub **privado** (`financas-pessoal`).
- Stack: React + TypeScript + Vite + Tailwind CSS (padrão já usado pelo
  dono em outros projetos).
- Banco de dados: Supabase (Postgres) com Row Level Security restrita ao
  usuário dono.
- Hospedagem: Vercel, deploy automático a partir do GitHub.
- Mobile-first (tela de celular é o caso de uso principal).
- Nenhuma credencial bancária guardada pelo app — toda extração de dados
  bancários passa exclusivamente pelo Banco MCP.

## Approaches consideradas

### Onde persistir os dados
- Google Sheets como "banco" — descartado: fricção de OAuth do Sheets
  API sem ganho real para dados sensíveis.
- JSON/SQLite estático versionado no repo — descartado: histórico
  financeiro no histórico do git, sem updates em tempo real pela UI.
- Firebase Firestore — descartado: modelo NoSQL menos natural para dados
  tabulares (extratos, faturas, parcelas).
- **Supabase (Postgres)** — escolhido: SQL real, RLS fácil de travar para
  um único usuário, free tier suficiente para uso individual.

### Como os dados chegam ao banco
- Sincronização manual (o dono pede para sincronizar quando quiser) —
  descartado: dados ficam parados entre pedidos.
- App com integração própria direto no Pluggy — descartado: reintroduz
  credenciais bancárias no backend do app, o problema que o uso do MCP
  evita.
- **Scheduled task diário** nesta sessão/ambiente Claude, que chama o
  Banco MCP (contas, saldos, transações, faturas, empréstimos) e faz
  upsert no Supabase via API — escolhido: automático, mantém o MCP como
  única porta de entrada de dados bancários.

## Decisões de "como" já fechadas

- **Auth**: Supabase Auth, e-mail/senha, usuário único (o dono). RLS
  restringe todas as tabelas ao `user_id` dele.
- **Hospedagem**: GitHub Pages (deploy automático via GitHub Actions) a partir do Plano 1 — hospedagem só estática, suficiente enquanto o app não precisa de backend próprio. O Plano 4 (holerite) precisa de uma function serverless com segredo (chave da API da Claude), que o GitHub Pages não hospeda; nesse ponto o projeto migra para Vercel só para essa function (ou mantém o app estático no Pages e usa uma function Vercel à parte — decisão de implementação do Plano 4).
- **Sync**: scheduled task (cron diário, horário a definir) que roda
  nesta automação, chama as ferramentas do Banco MCP e grava no
  Supabase. Histórico de syncs é preservado (não sobrescreve, faz
  upsert por transação/conta com timestamp), permitindo reconstruir
  evolução de saldo e amortização de empréstimo ao longo do tempo.
- **Categorização automática**: ao chegar uma transação nova, o
  processo de sync tenta classificar categoria de receita/despesa.
  Reclassificação manual feita pelo usuário é guardada e passa a valer
  como regra preferencial para lançamentos semelhantes no futuro
  (descrição/estabelecimento parecido) — sem necessidade de retraining
  de modelo, só uma tabela de overrides consultada antes da classificação
  automática.
- **Conciliação orçamento x realidade**: cada item recorrente cadastrado
  é comparado contra as transações do período por valor aproximado e
  categoria/descrição; quando o match é ambíguo, fica pendente de
  confirmação manual na UI (não concilia "no escuro").
- **Alertas e lembretes**: calculados no carregamento do app
  (cliente ou função Supabase) a partir dos dados já sincronizados;
  exibidos como banner/badge. Nenhuma notificação push nesta versão.
- **Exportação de relatório**: gerada a partir dos dados já carregados
  na sessão do app (sob demanda, sem necessidade de job assíncrono).
- **Onde o sync roda, de fato**: não é um cron de servidor (Vercel não
  tem acesso às ferramentas do Banco MCP). É um *scheduled task* desta
  automação Claude, vinculado à conta do dono: a cada disparo, a própria
  sessão chama o Banco MCP, transforma os dados e grava no Supabase via
  API REST — tudo dentro de uma única execução do agente, sem servidor
  próprio. É esse agente quem também faz a classificação automática de
  categoria (raciocínio da mesma execução, sem chamada separada a outra
  API de IA e sem custo adicional).
- **Credencial do Supabase usada no sync**: uma chave de serviço (service
  role, que ignora RLS) fica guardada como segredo do ambiente da
  automação — nunca no repositório `financas-pessoal` nem no frontend.
  O frontend (app que o usuário acessa) usa só a chave pública/anon,
  restrita pelo RLS ao próprio usuário autenticado.
- **Escopo do repositório**: `financas-pessoal` contém o código do
  frontend e, opcionalmente, um script auxiliar de transformação/escrita
  usado pelo sync (para ficar versionado e auditável) — mas esse script
  nunca embute a credencial de serviço; ela é injetada só em tempo de
  execução pela automação.
- **Progresso de metas de economia**: por padrão, automático — vinculado
  ao saldo de uma conta marcada como "reserva/meta" (trazida pelo MCP).
  Contribuição manual fica disponível como registro opcional (para metas
  sem conta dedicada), nunca como exigência diária.
- **Bilhete de pagamento (holerite)**: upload de PDF/foto guardado num
  bucket privado do Supabase Storage (RLS restrita ao dono), junto com os
  valores extraídos (bruto, cada desconto, líquido) numa tabela própria.
  A extração roda no momento do upload, numa function serverless do
  próprio app (não no scheduled task do MCP, já que o app roda sozinho
  no Vercel sem uma sessão Claude sempre ativa) chamando a API da Claude
  com visão; a chave de API da Anthropic fica como segredo do ambiente
  Vercel, nunca no repositório. O valor líquido extraído atualiza
  automaticamente o item recorrente "salário líquido"; os descontos
  ficam detalhados para consulta, sem exigir digitação manual. O lembrete
  mensal reaproveita o mecanismo de banner/badge já definido, disparado
  por data (dia 25) em vez de pelo sync diário.

## Decisões de implementação (fechadas pelo construtor)

- **Esquema Supabase** (tabelas principais, campos essenciais):
  `accounts`, `transactions` (fk account, categoria, categoria_override,
  flag_anomalia), `categories`, `category_overrides` (padrão
  descrição→categoria), `recurring_items` (orçamento/planejamento,
  inclui o item "salário líquido"), `budget_reconciliations` (vínculo
  recurring_item↔transaction, status confirmado/pendente), `goals`,
  `goal_contributions`, `loans`, `loan_snapshots` (histórico de
  saldo/amortização), `credit_card_bills`, `payslips` (holerite: arquivo,
  valores extraídos, mês de referência), `sync_log`.
- **Gráficos**: Recharts (integra bem com React/Tailwind, leve).
- **Detecção de anomalia**: z-score sobre o valor da transação dentro da
  mesma categoria (média e desvio móvel dos últimos ~90 dias); sinaliza
  quando |z| > 2 e a categoria já tem pelo menos 5 transações de
  histórico (evita falso positivo com amostra pequena). Fixo no v1, sem
  ajuste na UI.
- **Horário do sync**: 03:00 (horário de Recife), diariamente.
- **PDF/CSV**: CSV gerado por string simples no cliente (sem lib); PDF
  via `jspdf` + `jspdf-autotable` no cliente — leves, sem precisar de
  function serverless para isso.
- **Projeto Supabase**: novo projeto dedicado (`financas-pessoal`),
  isolado de qualquer outro projeto Supabase existente, por ser dado
  financeiro sensível.
- **Estabilidade de IDs do MCP**: assume-se que os IDs de transação/conta
  do Pluggy são estáveis (são UUIDs de registro, não de sessão) e o
  upsert por ID é a estratégia usada; isso é verificado já nos primeiros
  syncs reais durante a construção — se algum recurso se mostrar
  instável, cai para snapshot diário automaticamente só para esse
  recurso, sem mudar o resto da arquitetura.
