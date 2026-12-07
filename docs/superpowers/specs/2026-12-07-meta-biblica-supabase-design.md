# Controle de Metas — Leitura Bíblica (GitHub Pages + Supabase)

Data: 2026-12-07 · Status: rascunho para aprovação

## Intenção e porquê

Hoje o controle da meta de leitura bíblica da INVB vive numa planilha do Google Sheets lida por um app do Google Apps Script (`code.gs` + `index.html`), que só exibe a tabela e gera uma imagem. Toda edição é feita na planilha, e a contagem mensal de interações no WhatsApp é feita à mão em outra aba.

O objetivo é abandonar definitivamente o Google Sheets e o Apps Script e ter **um único site**, simples e independente, onde o admin:

1. edita o status de cada meta de cada pessoa clicando na tabela;
2. faz a contabilização mensal (quem mandou o "VENCI" no grupo e quem reagiu);
3. exporta a tabela como imagem legível no celular para postar no grupo do WhatsApp.

O público (participantes) **não acessa o site**: só vê a imagem que o admin posta no grupo.

## Como funciona hoje (referência)

- Cada pessoa tem 18 metas (colunas 1–18). Valor de cada célula: `X` (concluída), `A` (alerta), `!` (crítico) ou vazio.
- Pessoas agrupadas em duas turmas: **Outras Turmas** e **Segunda Leitura**.
- Nome em vermelho quando: tem algum `A` ou `!`; ou tem menos metas concluídas que o mínimo da turma (Segunda Leitura = 2, Outras Turmas = 0). A regra fixa do "Fulano" **não existe mais**.
- Quem tem as 18 metas concluídas "venceu". Na Segunda Leitura, os vencedores saem das linhas e aparecem num bloco "VENCI · N" no fim da turma, depois de uma linha dourada.
- A imagem exportada tem 1080×1800 px (formato usado no WhatsApp); se o conteúdo não couber, cresce na altura em vez de espremer.
- Aba mensal (planilha): `MSG VENCI: <quem enviou>`, mês, `INTERAÇÕES`, `TOTAL`, `FALTAM`, e `( = ) <quem não interagiu>`. Ex.: setembro — Jair enviou, total 34, interações 33, faltam 1 (Raquel M.).

## Ritual mensal (como o usuário descreveu)

Todo mês alguém posta uma mensagem "VENCI" no grupo do WhatsApp e todos os outros participantes devem reagir com joinha. Hoje restam 17 pessoas: 1 envia e 16 devem reagir. Quem não reage fica registrado como "faltou".

**Cada mês preenche a próxima coluna livre de cada pessoa.** A partir de **janeiro de 2027**, a primeira coluna vazia de cada pessoa é janeiro, a seguinte fevereiro, e assim por diante. Cada pessoa está num ponto diferente (uma tem 6 metas, outra 17), mas todas começam janeiro na sua própria próxima coluna livre.

## Objetivos

- Login obrigatório antes de qualquer tela; **um único perfil: admin**.
- Tabela de metas idêntica em estrutura à atual (turmas, 18 colunas, nome vermelho, bloco VENCI), editável clicando numa célula e escolhendo: vazio, verde (concluída), amarelo (alerta) ou vermelho (crítico).
- Cadastro de pessoas e turmas pelo próprio site (adicionar, renomear, mudar de turma, desativar).
- Aba **Mensal**: escolher o mês e quem enviou o VENCI, marcar quem reagiu, ver Interações / Total / Faltam e o nome de quem faltou, e **fechar o mês**, o que grava as metas na tabela.
- Exportar a tabela como imagem PNG legível no celular, sem cortes.
- Visual alinhado à identidade do site invbotafogo.com.br.

## Fora do escopo

- Acesso de participantes ao site (leitura pública, contas por pessoa).
- Integração automática com WhatsApp (o admin marca as reações à mão).
- Notificações, e-mails, relatórios além da tabela e da aba mensal.
- Manter qualquer sincronização com o Google Sheets.

## Anti-objetivos (seria fracasso mesmo funcionando)

- Imagem exportada ilegível ou cortada no celular.
- Precisar de terminal, Node ou build para publicar uma mudança.
- Dados editáveis por quem não é admin (a chave do Supabase é pública no código; a proteção tem que estar no banco).

## Abordagens consideradas

| Abordagem | Prós | Contras |
|---|---|---|
| **1. HTML/CSS/JS puro + supabase-js via CDN (escolhida)** | Sobe os arquivos no GitHub e está no ar; qualquer um edita depois; sem dependências locais | Menos estrutura se o sistema crescer muito |
| 2. React/Vite + GitHub Actions | Mais organizado para projetos grandes | Exige Node e pipeline de build; complexidade sem retorno para um painel de um admin |
| 3. Editar direto no painel do Supabase | Quase sem código | Perde tabela clicável, aba mensal e exportação; não atende |

O usuário escolheu a **abordagem 1**.

## Decisões do usuário

- Só o admin entra, com login.
- O status é **por meta, por pessoa** (18 células editáveis por pessoa).
- As 18 metas continuam como estão hoje; quem completa as 18 sai das linhas e vai para o bloco VENCI.
- Cada mês, a partir de janeiro/2027, preenche a próxima coluna livre de cada pessoa.
- Regra do Fulano removida.
- **Quem não reagiu ainda pode vencer:** o amarelo gravado por um mês não é definitivo; o admin pode trocar qualquer célula para verde a qualquer momento. O mês seguinte continua indo para a próxima coluna livre.
- **Quem participa do ritual mensal:** exatamente as pessoas que ainda estão na tabela (não venceram). Hoje são 17: 8 em Outras Turmas e 9 na Segunda Leitura. Quem já está no bloco VENCI não participa. O total de 34 de setembro é de antes dessa mudança.

## Decisões do Claude (propostas, podem ser corrigidas)

- **Fechar o mês grava as metas:** quem reagiu, e também quem enviou o VENCI, ganha **verde** na próxima coluna livre; quem não reagiu ganha **amarelo**. Vermelho é sempre manual. Qualquer célula pode ser corrigida depois clicando nela.
- **Ajustes na lista do mês:** a lista vem preenchida com quem está na tabela (decisão do usuário); o admin pode tirar alguém daquele mês específico.
- **Quem venceu durante o mês:** se fechar o mês completa a 18ª meta verde de alguém, a pessoa passa para o bloco VENCI e não entra no mês seguinte.
- **Turmas na importação:** agrupar como o app atual faz (todas as linhas-cabeçalho com "TURMA" viram **Outras Turmas**; as com "LEITURA" viram **Segunda Leitura**). Pode ser reorganizado depois na tela Pessoas.
- **Data da troca:** o usuário termina dezembro/2026 na planilha; a importação é feita depois disso; a aba Mensal só aceita meses a partir de janeiro/2027. Histórico mensal anterior (como setembro) não é importado.
- **Mês reaberto com meses posteriores fechados:** só é permitido reabrir o último mês fechado.
- **Contas da aba mensal** (batem com a imagem da planilha): `TOTAL` = pessoas no mês (incluindo quem enviou); `FALTAM` = quem não reagiu; `INTERAÇÕES` = `TOTAL − FALTAM`. A lista de nomes de quem faltou aparece ao lado.
- **Reabrir um mês fechado:** desfaz as metas que aquele mês gravou (só as células ligadas a ele) e volta para edição.
- **Importação inicial:** uma tela de importação (só admin, usada uma vez) que recebe o CSV exportado da planilha atual (colunas Nome + 18 metas, com as linhas-cabeçalho de turma) e cria turmas, pessoas e metas. Essas metas não ficam ligadas a nenhum mês.
- **Conta do admin:** cadastro público de usuários desligado; a conta do admin é criada no painel do Supabase.

## Arquitetura

- **Hospedagem:** GitHub Pages, servindo arquivos estáticos de um repositório (a pasta atual ainda não é um repositório git; precisa ser criado).
- **Front-end:** HTML + CSS + JavaScript em módulos (`<script type="module">`), sem build. Bibliotecas via CDN: `@supabase/supabase-js` v2 e `html2canvas` (exportação).
- **Back-end:** Supabase (Postgres + Auth). Login por e-mail e senha.
- **Segurança:** Row Level Security em todas as tabelas; leitura e escrita só para usuários autenticados cujo e-mail esteja na tabela `admins`. A chave pública (anon) fica no código, o que é seguro com RLS.
- **Aviso operacional:** no plano gratuito, o Supabase pausa projetos sem acesso por 7 dias. Com uso mensal/semanal pode acontecer; reativar é um clique no painel.

### Modelo de dados

- `admins(email PK)`
- `turmas(id, nome, ordem, min_metas, agrupa_vencedores bool)` — `agrupa_vencedores` = true na Segunda Leitura.
- `participantes(id, nome, turma_id → turmas, ordem, ativo bool, criado_em)`
- `metas(participante_id → participantes, posicao 1..18, status ∈ {ok, alerta, critico}, mes_id → meses NULL)` — PK (participante_id, posicao). Célula vazia = sem linha.
- `meses(id, ano, mes, remetente_id → participantes NULL, fechado bool, fechado_em)` — único por (ano, mes).
- `mes_participantes(mes_id, participante_id, reagiu bool)` — PK (mes_id, participante_id).

### Regras de negócio

- **Venceu:** 18 metas com status `ok`.
- **Nome vermelho:** algum `alerta` ou `critico`, ou número de `ok` menor que `turma.min_metas`.
- **Próxima coluna livre:** menor `posicao` de 1 a 18 sem meta. Se não houver (18 preenchidas mas com algum amarelo/vermelho), a pessoa continua na tabela e na lista do mês, mas fechar o mês não grava nada para ela; o admin resolve trocando as células para verde à mão.
- **Importação:** o CSV é a exportação da aba `Planilha1` como está lida hoje pelo `code.gs` (coluna B = nome, C..T = 18 metas com `X`, `A`, `!` ou vazio; linhas-cabeçalho de turma identificadas por conter "TURMA" ou "LEITURA"). A prévia mostra a contagem por turma antes de gravar, para conferir com a tabela atual (hoje: 17 na tabela + 17 vencedores).
- **Ordem na tabela:** por turma (`turmas.ordem`), depois `participantes.ordem`. Turmas com `agrupa_vencedores`: primeiro os que não venceram, linha dourada, tarja `VENCI · N` e os nomes em 3 colunas com check verde. Turmas sem `agrupa_vencedores` mostram o vencedor na própria linha com "VENCI!" (comportamento atual de Outras Turmas).

## Telas

1. **Login** — e-mail e senha. Sem sessão, nenhuma outra tela abre.
2. **Tabela** (tela inicial) — tabela igual à atual. Clicar numa célula abre um pequeno menu com as 4 opções; salva na hora. Botão **Exportar imagem**.
3. **Mensal** — seletor de mês (padrão: mês atual); seletor "MSG VENCI"; lista de pessoas do mês com caixa "reagiu"; painel com `INTERAÇÕES · TOTAL · FALTAM` e nomes de quem faltou; botão **Fechar mês** (com confirmação mostrando o que será gravado) e **Reabrir**. Histórico dos meses anteriores na mesma tela.
4. **Pessoas** — lista por turma; adicionar, renomear, mudar de turma, reordenar, desativar. Editar mínimo de metas da turma.
5. **Importar** — colar ou enviar o CSV da planilha atual; mostra prévia antes de gravar.

```
┌ Controle de Metas ─ [Tabela] [Mensal] [Pessoas] ─ sair ┐
│ SEGUNDA LEITURA                                        │
│ GERALDA   ✓ ✓ ✓ … ✓ ·     ← clique → ○ ● ● ●          │
│ JAIR       ✓ ✓ … ✓ ! ! ! !                             │
│ ──────────── (dourado)                                 │
│ VENCI · 15                                             │
│ ✓ TERESA   ✓ GLÓRIA   ✓ LÚCIA …                        │
│                                   [Exportar imagem]    │
└────────────────────────────────────────────────────────┘
```

## Visual

Identidade do invbotafogo.com.br (levantada do site em 2026-12-07):

- Escuro da marca: `#14110e` (também `#0b0b0c`)
- Dourado: `#e6b23e`; dourado claro: `#f6d27a`
- Off-white: `#f6f5f1`; branco `#ffffff`
- Fonte: **Montserrat**

Interface clean: fundo off-white, cabeçalho escuro, dourado para destaques e tarjas de turma. Os ícones de status mantêm verde / amarelo / vermelho atuais (`#22a06b`, `#f59e0b`, `#dc2626`) por serem semânticos. Tarjas de turma e VENCI com texto dourado claro grande e em negrito, como ajustado no app atual.

Responsivo: no celular, a tabela rola na horizontal com a coluna de nomes fixa; o menu de status abre grande o suficiente para o toque.

## Exportação

- PNG com 1080 px de largura, montado a partir de uma versão da tabela própria para exportação (não da tela), com nomes legíveis e as 18 colunas inteiras.
- Altura mínima de 1800 px; se o conteúdo for menor, as linhas crescem para preencher sem distorcer; se for maior, a imagem cresce na altura.
- Inclui título "LEITURA BÍBLICA", turmas, tabela e legenda (Meta cumprida / Alerta / Crítico).
- No celular, oferece compartilhar direto (Web Share API) quando disponível; senão, baixa o arquivo.

## Deixado para quem construir

- Estrutura de arquivos e organização do JS.
- Detalhes visuais finos (espaçamentos, menu de status) dentro da paleta acima.
- SQL de criação das tabelas, políticas RLS e índices.
- Mensagens de erro e estados de carregamento.
- Passo a passo de configuração (criar projeto Supabase, conta admin, repositório e GitHub Pages), escrito em português para o usuário.
