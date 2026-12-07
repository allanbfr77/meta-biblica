# Controle de Metas (GitHub Pages + Supabase) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Substituir o app Google Sheets + Apps Script por um site estático (GitHub Pages) com Supabase, onde o admin edita metas, fecha o mês do ritual VENCI e exporta a tabela como imagem.

**Architecture:** HTML + CSS + ES modules sem build. Regras de negócio em módulos puros (`js/regras.js`, `js/mensal.js`, `js/importar.js`) testados com `node --test`. Acesso a dados isolado em `js/dados.js` (supabase-js v2 via `https://esm.sh/@supabase/supabase-js@2`). Operações que gravam várias linhas de uma vez (fechar/reabrir mês, importar) são funções Postgres (RPC) para serem atômicas. Telas são módulos que recebem dados e chamam `dados.js`.

**Tech Stack:** HTML/CSS/JS (ES2020 modules), supabase-js v2 (CDN esm.sh), html2canvas 1.4.1 (cdnjs), Postgres/Supabase Auth + RLS, Node ≥ 18 só para rodar os testes (`node --test`).

**Spec:** `docs/superpowers/specs/2026-12-07-meta-biblica-supabase-design.md`

## Global Constraints

- Sem etapa de build: o que está no repositório é o que o GitHub Pages serve. Nenhuma dependência npm em runtime; `package.json` existe só com `"type": "module"` e o script de teste.
- Todo texto de interface em português do Brasil.
- Login obrigatório; um único perfil (admin). Cadastro público desligado no Supabase.
- RLS ligado em todas as tabelas; acesso só para `auth.jwt() ->> 'email'` presente em `admins`.
- 18 metas por pessoa (`posicao` 1..18). Status: `ok` (verde), `alerta` (amarelo), `critico` (vermelho); célula vazia = sem linha.
- Venceu = 18 metas `ok`. Nome vermelho = algum `alerta`/`critico` ou `ok` < `turmas.min_metas`. Sem regra fixa por nome.
- Turmas iniciais: **Outras Turmas** (`ordem` 1, `min_metas` 0, `agrupa_vencedores` false) e **Segunda Leitura** (`ordem` 2, `min_metas` 2, `agrupa_vencedores` true).
- Aba Mensal só aceita meses a partir de janeiro/2027. Só o último mês fechado pode ser reaberto.
- Fechar mês: remetente e quem reagiu → `ok`; quem não reagiu → `alerta`; na próxima coluna livre; quem não tem coluna livre não recebe nada.
- Resumo mensal: `TOTAL` = pessoas no mês (inclui remetente); `FALTAM` = não reagiram (remetente nunca falta); `INTERAÇÕES` = `TOTAL − FALTAM`.
- Paleta: escuro `#14110e`, dourado `#e6b23e`, dourado claro `#f6d27a`, off-white `#f6f5f1`, branco `#ffffff`; fonte Montserrat (Google Fonts). Status: verde `#22a06b`, amarelo `#f59e0b`, vermelho `#dc2626`.
- Exportação: PNG com largura 1080 px, altura mínima 1800 px; conteúdo menor → linhas crescem; maior → imagem cresce; nunca distorcer.

## Review Focus

1. CSV exportado pelo Sheets em pt-BR com `;` como separador, campos entre aspas, `x` minúsculo e espaços extras → importa igual a `,`/`X`. (Task 4)
2. Nome com acento/espaços duplos/maiúsculas diferentes no CSV → nome preservado como está, só com `trim` e espaços colapsados. (Task 4)
3. Fechar mês para alguém com 18 colunas cheias mas não vencido → nenhuma célula gravada para essa pessoa, as demais normais. (Task 3)
4. Fechar mês que completa a 18ª `ok` de alguém → pessoa aparece em `vencedores` de `montarTabela` logo após recarregar. (Tasks 2 e 3)
5. Duplo clique em "Fechar mês" / mês já fechado → a RPC recusa a segunda chamada com erro, sem gravar duas vezes. (Task 5)

---

## File Structure

```
index.html              shell: login + navegação + <main id="tela">
css/estilo.css          paleta, layout, tabela, menu de status, telas
js/config.js            SUPABASE_URL, SUPABASE_ANON_KEY (preenchidos pelo usuário)
js/supabase.js          cria o client (esm.sh)
js/dados.js             todas as consultas/RPCs
js/regras.js            regras da tabela (puro)
js/mensal.js            regras do mês (puro)
js/importar.js          parser do CSV (puro)
js/exportar.js          gera PNG (html2canvas)
js/app.js               sessão, roteamento por hash (#tabela, #mensal, #pessoas, #importar)
js/tela-tabela.js
js/tela-mensal.js
js/tela-pessoas.js
js/tela-importar.js
sql/001_schema.sql      tabelas, RLS, RPCs, turmas iniciais
tests/regras.test.js
tests/mensal.test.js
tests/importar.test.js
package.json            {"type":"module","scripts":{"test":"node --test tests/"}}
README.md               guia de configuração em português
legado/                 index.html e code.gs antigos (só referência)
```

Formato de dados compartilhado pelos módulos puros (objetos simples vindos de `dados.js`):

```js
// Turma
{ id, nome, ordem, min_metas, agrupa_vencedores }
// Participante (com metas já agregadas)
{ id, nome, turma_id, ordem, ativo, metas: { [posicao: number]: 'ok'|'alerta'|'critico' } }
```

---

### Task 1: Repositório e esqueleto

**Files:**
- Move: `index.html` → `legado/index.html`, `code.gs` → `legado/code.gs`
- Create: `package.json`, `.gitignore`, `tests/esqueleto.test.js`

**Interfaces:**
- Produces: `npm test` roda `node --test tests/`.

- [ ] **Step 1:** `git init`, criar `legado/` e mover os dois arquivos antigos.
- [ ] **Step 2:** Criar `package.json` com `{"name":"meta-biblica","private":true,"type":"module","scripts":{"test":"node --test tests/"}}` e `.gitignore` com `node_modules/`.
- [ ] **Step 3:** Criar `tests/esqueleto.test.js` com `test('ambiente', () => assert.equal(1 + 1, 2))` usando `node:test` e `node:assert/strict`.
- [ ] **Step 4:** Run `npm test` → Expected: `pass 1`.
- [ ] **Step 5:** Commit `chore: inicia repositório e move app antigo para legado/` (inclui `docs/`).

---

### Task 2: Regras da tabela

**Files:**
- Create: `js/regras.js`, `tests/regras.test.js`
- Delete: `tests/esqueleto.test.js`

**Interfaces:**
- Produces (todos exportados de `js/regras.js`):
  - `TOTAL_METAS = 18`
  - `contarOk(metas) -> number`
  - `venceu(participante) -> boolean`
  - `nomeVermelho(participante, turma) -> boolean`
  - `proximaColunaLivre(participante) -> number | null` (1..18, ou `null` se cheia)
  - `montarTabela(turmas, participantes) -> Array<{ turma, linhas: Participante[], vencedores: Participante[] }>` — turmas por `ordem`; só `ativo`; participantes por `ordem` e depois `nome`; se `turma.agrupa_vencedores`, quem venceu vai para `vencedores` e sai de `linhas`; senão `vencedores` fica vazio e o vencedor fica em `linhas`.

- [ ] **Step 1: Testes que falham** em `tests/regras.test.js`:

```js
const p = (metas, extra = {}) => ({ id: 1, nome: 'A', turma_id: 2, ordem: 1, ativo: true, metas, ...extra });
const cheio = Object.fromEntries(Array.from({ length: 18 }, (_, i) => [i + 1, 'ok']));
const t2 = { id: 2, nome: 'Segunda Leitura', ordem: 2, min_metas: 2, agrupa_vencedores: true };
const t1 = { id: 1, nome: 'Outras Turmas', ordem: 1, min_metas: 0, agrupa_vencedores: false };

test('venceu só com 18 ok', () => {
  assert.equal(venceu(p(cheio)), true);
  assert.equal(venceu(p({ ...cheio, 18: 'alerta' })), false);
});
test('nome vermelho por alerta/critico ou abaixo do mínimo', () => {
  assert.equal(nomeVermelho(p({ 1: 'ok', 2: 'ok' }), t2), false);
  assert.equal(nomeVermelho(p({ 1: 'ok' }), t2), true);
  assert.equal(nomeVermelho(p({ 1: 'ok', 2: 'ok', 3: 'critico' }), t2), true);
  assert.equal(nomeVermelho(p({}), t1), false);
});
test('próxima coluna livre pula buracos do começo', () => {
  assert.equal(proximaColunaLivre(p({ 1: 'ok', 2: 'alerta', 4: 'ok' })), 3);
  assert.equal(proximaColunaLivre(p({ ...cheio, 18: 'alerta' })), null);
});
test('montarTabela separa vencedores só na turma que agrupa', () => {
  const r = montarTabela([t2, t1], [
    p(cheio, { id: 1, turma_id: 2, nome: 'Celiana' }),
    p({ 1: 'ok' }, { id: 2, turma_id: 2, nome: 'Jair' }),
    p(cheio, { id: 3, turma_id: 1, nome: 'Alan' }),
    p({}, { id: 4, turma_id: 2, nome: 'Inativo', ativo: false }),
  ]);
  assert.deepEqual(r.map(g => g.turma.nome), ['Outras Turmas', 'Segunda Leitura']);
  assert.deepEqual(r[0].linhas.map(x => x.nome), ['Alan']);
  assert.deepEqual(r[1].linhas.map(x => x.nome), ['Jair']);
  assert.deepEqual(r[1].vencedores.map(x => x.nome), ['Celiana']);
});
```

- [ ] **Step 2:** Run `npm test` → FAIL (módulo inexistente).
- [ ] **Step 3:** Implementar as funções acima em `js/regras.js`; apagar `tests/esqueleto.test.js`.
- [ ] **Step 4:** Run `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: regras da tabela de metas`.

---

### Task 3: Regras do mês

**Files:**
- Create: `js/mensal.js`, `tests/mensal.test.js`

**Interfaces:**
- Consumes: `proximaColunaLivre`, `venceu` de `js/regras.js`.
- Produces (exportados de `js/mensal.js`):
  - `MES_INICIAL = { ano: 2027, mes: 1 }`
  - `mesPermitido(ano, mes) -> boolean`
  - `participantesPadrao(participantes) -> Participante[]` — ativos e não vencidos.
  - `resumoMes(itens, remetenteId) -> { total, interacoes, faltam, faltaram: string[] }` onde `itens = Array<{ participante, reagiu: boolean }>`; remetente nunca conta como falta.
  - `planoFechamento(itens, remetenteId) -> Array<{ participante_id, posicao, status }>` — remetente e `reagiu` → `ok`, senão `alerta`, na `proximaColunaLivre`; quem tem `null` fica de fora.

- [ ] **Step 1: Testes que falham** em `tests/mensal.test.js`:

```js
test('mês permitido só a partir de jan/2027', () => {
  assert.equal(mesPermitido(2026, 12), false);
  assert.equal(mesPermitido(2027, 1), true);
});
test('resumo bate com a planilha (remetente + 15 + 1 faltou = 17)', () => {
  const itens = Array.from({ length: 17 }, (_, i) => ({ participante: { id: i + 1, nome: `P${i + 1}` }, reagiu: i !== 16 }));
  itens[0].reagiu = false; // remetente sem marcação ainda conta como interação
  assert.deepEqual(resumoMes(itens, 1), { total: 17, interacoes: 16, faltam: 1, faltaram: ['P17'] });
});
test('plano grava ok/alerta na próxima coluna e ignora quem está cheio', () => {
  const cheio = Object.fromEntries(Array.from({ length: 18 }, (_, i) => [i + 1, i === 0 ? 'alerta' : 'ok']));
  const itens = [
    { participante: { id: 1, metas: { 1: 'ok' } }, reagiu: false },
    { participante: { id: 2, metas: { 1: 'ok', 2: 'ok' } }, reagiu: true },
    { participante: { id: 3, metas: {} }, reagiu: false },
    { participante: { id: 4, metas: cheio }, reagiu: true },
  ];
  assert.deepEqual(planoFechamento(itens, 1), [
    { participante_id: 1, posicao: 2, status: 'ok' },
    { participante_id: 2, posicao: 3, status: 'ok' },
    { participante_id: 3, posicao: 1, status: 'alerta' },
  ]);
});
test('fechar a 18ª ok faz a pessoa vencer', () => {
  const quase = Object.fromEntries(Array.from({ length: 17 }, (_, i) => [i + 1, 'ok']));
  const [cel] = planoFechamento([{ participante: { id: 9, metas: quase }, reagiu: true }], 1);
  assert.equal(venceu({ metas: { ...quase, [cel.posicao]: cel.status } }), true);
});
test('participantes padrão = ativos não vencidos', () => {
  const cheio18 = Object.fromEntries(Array.from({ length: 18 }, (_, i) => [i + 1, 'ok']));
  const r = participantesPadrao([
    { id: 1, ativo: true, metas: cheio18 },
    { id: 2, ativo: false, metas: {} },
    { id: 3, ativo: true, metas: { 1: 'ok' } },
  ]);
  assert.deepEqual(r.map(x => x.id), [3]);
});
```

- [ ] **Step 2:** Run `npm test` → FAIL.
- [ ] **Step 3:** Implementar `js/mensal.js`.
- [ ] **Step 4:** Run `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: regras do ritual mensal`.

---

### Task 4: Parser da importação CSV

**Files:**
- Create: `js/importar.js`, `tests/importar.test.js`

**Interfaces:**
- Produces (exportados de `js/importar.js`):
  - `parseCsv(texto) -> string[][]` — detecta separador (`;` se a primeira linha tiver mais `;` que `,`), aceita aspas com separador/aspas escapadas dentro, `\r\n`.
  - `interpretarPlanilha(linhas) -> { turmas: Array<{ nome, pessoas: Array<{ nome, metas: {[posicao]: status} }> }>, avisos: string[] }`
    - Detecta coluna do nome: se a linha 1 tiver um cabeçalho e/ou a coluna A estiver vazia em todas as linhas, usa a coluna B (como o `code.gs`: nome em B, metas em C..T); senão a A. Pula a 1ª linha (cabeçalho), como o `code.gs`.
    - Linha cujo nome contém `LEITURA` (sem acento, maiúsculas) → turma atual = `Segunda Leitura`; contém `TURMA` → `Outras Turmas`. Pessoas antes de qualquer cabeçalho → `Outras Turmas` + aviso.
    - Célula `x`/`X` → `ok`, `a`/`A` → `alerta`, `!` → `critico`, vazio → ausente; outro valor → ausente + aviso com nome e coluna.
    - Nome: `trim` e espaços múltiplos colapsados; acentos e caixa preservados. Linhas sem nome ignoradas.

- [ ] **Step 1: Testes que falham** em `tests/importar.test.js`:

```js
test('csv com ; aspas e x minúsculo', () => {
  assert.deepEqual(parseCsv('a;"b; c";"d ""e"""\r\n1;2;3'), [['a', 'b; c', 'd "e"'], ['1', '2', '3']]);
});
test('interpreta turmas, metas e nomes como o code.gs', () => {
  const linhas = [
    ['', 'NOME', '1', '2'],
    ['', 'TURMA 1', '', ''],
    ['', '  Nana   Silva ', 'x', 'A'],
    ['', 'SEGUNDA LEITURA', '', ''],
    ['', 'Zéma', 'X', '!'],
    ['', 'Rose', 'X', '?'],
  ].map(l => [...l, ...Array(18 - (l.length - 2)).fill('')]);
  const r = interpretarPlanilha(linhas);
  assert.deepEqual(r.turmas.map(t => t.nome), ['Outras Turmas', 'Segunda Leitura']);
  assert.deepEqual(r.turmas[0].pessoas[0], { nome: 'Nana Silva', metas: { 1: 'ok', 2: 'alerta' } });
  assert.deepEqual(r.turmas[1].pessoas[0].metas, { 1: 'ok', 2: 'critico' });
  assert.deepEqual(r.turmas[1].pessoas[1].metas, { 1: 'ok' });
  assert.equal(r.avisos.length, 1);
});
```

- [ ] **Step 2:** Run `npm test` → FAIL.
- [ ] **Step 3:** Implementar `js/importar.js`.
- [ ] **Step 4:** Run `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: parser de importação da planilha`.

---

### Task 5: Banco no Supabase

**Files:**
- Create: `sql/001_schema.sql`

**Interfaces:**
- Produces (nomes exatos usados por `js/dados.js`):
  - Tabelas `admins(email text pk)`, `turmas`, `participantes`, `metas`, `meses`, `mes_participantes` conforme o spec (§ Modelo de dados), com `status` como `check (status in ('ok','alerta','critico'))`, `posicao check between 1 and 18`, `unique(ano, mes)` em `meses`, FKs com `on delete cascade` de `metas`/`mes_participantes` para `participantes`.
  - Função `public.eh_admin() returns boolean` (security definer, `exists(select 1 from admins where email = auth.jwt() ->> 'email')`) usada em todas as políticas (`for all to authenticated using (eh_admin()) with check (eh_admin())`).
  - RPC `fechar_mes(p_mes_id bigint, p_celulas jsonb) returns void` — verifica `eh_admin()`, trava a linha do mês (`for update`), erro `'Mês já fechado'` se `fechado`; erro `'Só pode fechar a partir de janeiro/2027'` se antes; insere cada `{participante_id, posicao, status}` em `metas` com `mes_id = p_mes_id` (erro se a célula já existir); marca `fechado = true, fechado_em = now()`.
  - RPC `reabrir_mes(p_mes_id bigint) returns void` — erro `'Só o último mês fechado pode ser reaberto'` se existir mês fechado posterior; apaga `metas where mes_id = p_mes_id`; `fechado = false`.
  - RPC `importar_planilha(p_dados jsonb) returns void` — formato de `interpretarPlanilha().turmas`; erro `'Já existem participantes; importação só pode ser feita uma vez'` se `participantes` não estiver vazia; cria pessoas (ordem = posição no CSV) e metas (`mes_id` nulo) nas turmas pelo nome.
  - Inserts iniciais das duas turmas (valores em Global Constraints).

- [ ] **Step 1:** Escrever `sql/001_schema.sql`.
- [ ] **Step 2:** No SQL Editor de um projeto Supabase de teste, rodar o arquivo → sem erros.
- [ ] **Step 3: Verificar RLS e RPCs** com estas consultas no SQL Editor (simulando usuários via `set local role authenticated; set local request.jwt.claims = '{"email":"..."}';` dentro de `begin … rollback`):
  - e-mail fora de `admins`: `select count(*) from turmas` → `0`; `insert into turmas …` → erro de RLS.
  - admin: `select count(*) from turmas` → `2`.
  - admin: criar mês 2027-01, `fechar_mes` com 2 células → 2 linhas em `metas`; chamar de novo → erro `Mês já fechado`.
  - admin: `reabrir_mes` → linhas do mês apagadas, `fechado = false`.
  - admin: `importar_planilha` duas vezes → segunda falha com a mensagem acima.
- [ ] **Step 4:** Commit `feat: esquema do banco, RLS e RPCs`.

---

### Task 6: Login, shell e acesso a dados

**Files:**
- Create: `index.html`, `css/estilo.css`, `js/config.js`, `js/supabase.js`, `js/dados.js`, `js/app.js`

**Interfaces:**
- Consumes: SQL da Task 5.
- Produces:
  - `js/config.js`: `export const SUPABASE_URL = 'COLE_AQUI'; export const SUPABASE_ANON_KEY = 'COLE_AQUI';`
  - `js/supabase.js`: `export const supabase` (createClient).
  - `js/dados.js` (todas `async`, lançam `Error` com mensagem em português):
    - `entrar(email, senha)`, `sair()`, `sessaoAtual() -> session|null`, `aoMudarSessao(cb)`
    - `carregarBase() -> { turmas, participantes }` — participantes já com `metas` agregadas no formato do topo do plano.
    - `definirMeta(participanteId, posicao, status|null)` — `null` apaga; senão upsert.
    - `salvarTurma(turma)`, `salvarParticipante(p)` (insert se sem `id`), `reordenar(ids: number[])`
    - `carregarMes(ano, mes) -> { mes: {id, ano, mes, remetente_id, fechado}|null, itens: Array<{participante_id, reagiu}> }`
    - `listarMeses() -> Array<{id, ano, mes, fechado}>` (mais recente primeiro)
    - `salvarMes(ano, mes, remetenteId, itens) -> mesId` — cria/atualiza mês aberto e substitui `mes_participantes`.
    - `fecharMes(mesId, celulas)`, `reabrirMes(mesId)`, `importarPlanilha(turmas)` → RPCs.
  - `js/app.js`: sem sessão mostra só o formulário de login; com sessão mostra navegação (Tabela, Mensal, Pessoas, Importar, Sair) e chama `render(main, base)` do módulo de tela conforme `location.hash` (padrão `#tabela`). Cada tela exporta `export async function render(main) {}`.
  - `css/estilo.css`: variáveis da paleta (Global Constraints), Montserrat, cabeçalho escuro com título "LEITURA BÍBLICA" em dourado, fundo off-white.

- [ ] **Step 1:** Implementar os arquivos; telas ainda como placeholders `render(main) { main.textContent = 'Em breve' }`.
- [ ] **Step 2:** Servir localmente (`npx serve .` ou `python -m http.server`) com `config.js` apontando ao projeto de teste.
- [ ] **Step 3: Verificar no navegador:** abrir `/` sem sessão → só login; senha errada → mensagem "E-mail ou senha incorretos"; login do admin → navegação aparece; recarregar → continua logado; Sair → volta ao login; usuário autenticado fora de `admins` → telas vazias e aviso "Sem permissão".
- [ ] **Step 4:** Commit `feat: login, navegação e camada de dados`.

---

### Task 7: Tela Tabela

**Files:**
- Create: `js/tela-tabela.js`; Modify: `css/estilo.css`

**Interfaces:**
- Consumes: `carregarBase`, `definirMeta`; `montarTabela`, `nomeVermelho`, `TOTAL_METAS`.
- Produces: `export function desenharTabela(grupos, { editavel: boolean }) -> HTMLElement` (reaproveitada pela exportação), além de `render(main)`.

Layout por grupo (mesmo do app atual): tarja da turma (escuro, texto dourado claro, grande, negrito, centralizado); linhas com nome (vermelho se `nomeVermelho`) + 18 células com ícone verde/amarelo/vermelho; quem venceu numa turma sem agrupamento mostra "VENCI!" ocupando as 18 colunas. Turma com `vencedores`: linha dourada, tarja `VENCI · N`, nomes em 3 colunas com check verde. No celular, rolagem horizontal com a coluna de nomes `position: sticky`.

- [ ] **Step 1:** Implementar. Clique numa célula (só `editavel`) abre um menu com 4 botões grandes (vazio, verde, amarelo, vermelho, mínimo 44 px de toque). Ao escolher: atualiza a célula na hora, chama `definirMeta`; em erro, desfaz a célula e mostra a mensagem. Depois de salvar, recalcula a tabela (pessoa pode ter vencido ou mudado a cor do nome).
- [ ] **Step 2: Verificar no navegador** com dados de teste: trocar uma célula → recarregar mantém; completar a 18ª verde na Segunda Leitura → pessoa vai para o bloco VENCI e o número aumenta; colocar amarelo → nome fica vermelho; em 375 px de largura, nomes ficam visíveis enquanto as colunas rolam; derrubar a sessão (Sair em outra aba) e clicar numa célula → célula volta e aparece erro.
- [ ] **Step 3:** Commit `feat: tabela de metas editável`.

---

### Task 8: Exportar imagem

**Files:**
- Create: `js/exportar.js`; Modify: `js/tela-tabela.js` (botão "Exportar imagem")

**Interfaces:**
- Consumes: `desenharTabela(grupos, { editavel: false })`.
- Produces: `export async function exportarImagem(grupos) -> void`

Monta fora da tela (`position:absolute; left:-10000px`) um contêiner de 1080 px com título "LEITURA BÍBLICA", a tabela não editável e a legenda (Meta cumprida / Alerta / Crítico); se a altura for < 1800, distribui a sobra igualmente na altura das linhas (exceto a linha dourada); captura com html2canvas (`scale: 2`), desenha num canvas de 1080 × max(1800, altura proporcional) sem distorcer; gera `Controle_de_Metas.png`. Se `navigator.canShare?.({ files: [arquivo] })`, usa `navigator.share`; senão baixa. Remove o contêiner ao final, mesmo em erro.

- [ ] **Step 1:** Implementar.
- [ ] **Step 2: Verificar:** exportar com os 34 nomes de teste → PNG de 1080 × 1800, texto sem distorção, 18 colunas inteiras, nomes longos ("Pra. RENATA MENDES", "PATRÍCIA LOPES") sem corte; com 60 pessoas de teste → altura > 1800 e nada espremido; no celular (Chrome Android ou emulação), abre o compartilhamento.
- [ ] **Step 3:** Commit `feat: exportação da tabela como imagem`.

---

### Task 9: Tela Mensal

**Files:**
- Create: `js/tela-mensal.js`; Modify: `css/estilo.css`

**Interfaces:**
- Consumes: `carregarBase`, `carregarMes`, `listarMeses`, `salvarMes`, `fecharMes`, `reabrirMes`; `participantesPadrao`, `resumoMes`, `planoFechamento`, `mesPermitido`, `MES_INICIAL`.

Topo: seletor de mês/ano (padrão: mês atual, ou `MES_INICIAL` se o atual for anterior; meses antes de jan/2027 desabilitados) e seletor "MSG VENCI". Lista: mês novo vem com `participantesPadrao`; cada pessoa com caixa "reagiu" e botão para tirar do mês; adicionar de volta quem foi tirado. Painel no formato da planilha: `MSG VENCI: <nome> · INTERAÇÕES n · TOTAL n · FALTAM n · ( = ) <nomes>`. Mudanças salvas com `salvarMes` (botão "Salvar"). "Fechar mês" exige remetente, mostra confirmação com o que será gravado (`planoFechamento` em texto: "Jair → coluna 15 verde" …), desabilita o botão durante a chamada. Mês fechado: tudo só leitura + "Reabrir" (só aparece no último fechado). Abaixo, histórico (`listarMeses`) com o resumo de cada um.

- [ ] **Step 1:** Implementar.
- [ ] **Step 2: Verificar:** jan/2027 com 17 pessoas, Jair remetente, todos reagem menos 1 → painel `INTERAÇÕES 16 · TOTAL 17 · FALTAM 1 · ( = ) <nome>`; fechar → Tabela mostra verde na próxima coluna de cada um e amarelo para quem faltou; clicar "Fechar" duas vezes rápido → só uma gravação; reabrir → células somem; fev/2027 fechado → reabrir jan não aparece; dezembro/2026 não selecionável.
- [ ] **Step 3:** Commit `feat: aba mensal do ritual VENCI`.

---

### Task 10: Telas Pessoas e Importar

**Files:**
- Create: `js/tela-pessoas.js`, `js/tela-importar.js`

**Interfaces:**
- Consumes: `carregarBase`, `salvarTurma`, `salvarParticipante`, `reordenar`, `importarPlanilha`; `parseCsv`, `interpretarPlanilha`.

Pessoas: lista por turma; adicionar (nome + turma); renomear; mudar de turma; subir/descer (botões, não arrastar); desativar/reativar (desativados aparecem esmaecidos numa seção "Inativos"); editar `min_metas` de cada turma. Importar: textarea + campo de arquivo `.csv`; botão "Pré-visualizar" mostra contagem por turma, quantos venceram, avisos, e a tabela via `desenharTabela`; botão "Importar" chama `importarPlanilha`; se já houver dados, mostra o erro da RPC.

- [ ] **Step 1:** Implementar.
- [ ] **Step 2: Verificar:** importar um CSV exportado da planilha real (Arquivo → Fazer download → CSV) → prévia mostra 17 na tabela e 17 vencedores (conferir com a imagem atual); importar → Tabela idêntica à do app antigo; importar de novo → erro; adicionar pessoa na Segunda Leitura → aparece na Tabela e na lista padrão do próximo mês; desativar → some da Tabela e do mês.
- [ ] **Step 3:** Commit `feat: cadastro de pessoas e importação da planilha`.

---

### Task 11: Guia de publicação

**Files:**
- Create: `README.md`

Passo a passo em português, com prints opcionais: (1) criar projeto no Supabase; (2) rodar `sql/001_schema.sql` no SQL Editor; (3) Authentication → desligar "Allow new users to sign up"; criar o usuário admin; `insert into admins values ('<email>')`; (4) copiar URL e anon key para `js/config.js`; (5) criar repositório no GitHub, enviar os arquivos, Settings → Pages → branch `main`, pasta `/ (root)`; (6) importar o CSV depois de fechar dezembro/2026; (7) aviso de pausa do plano gratuito após 7 dias sem acesso e como reativar; (8) rodar os testes com `npm test` (opcional).

- [ ] **Step 1:** Escrever o README.
- [ ] **Step 2: Verificar:** seguir o guia do zero num projeto Supabase novo e num repositório de teste → site publicado no GitHub Pages abre o login e funciona.
- [ ] **Step 3:** Commit `docs: guia de configuração e publicação`.
