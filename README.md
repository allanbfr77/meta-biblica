# Controle de Metas · Leitura Bíblica

Site para acompanhar a meta de leitura bíblica: tabela de metas, contagem mensal do VENCI e exportação da imagem para o grupo do WhatsApp. Funciona no **GitHub Pages** com o **Supabase** como banco. Não usa mais Google Sheets nem Apps Script (o app antigo está em `legado/`, só para consulta).

Só o administrador entra (com e-mail e senha). Os participantes veem apenas a imagem exportada.

---

## Configuração (uma vez)

### 1. Criar o projeto no Supabase
1. Entre em [supabase.com](https://supabase.com) e crie uma conta (pode usar a do GitHub).
2. **New project** → dê um nome (ex.: `meta-biblica`), escolha uma senha do banco (guarde) e a região **South America (São Paulo)**.
3. Espere o projeto ficar pronto (1–2 minutos).

### 2. Criar as tabelas
1. No menu lateral, **SQL Editor** → **New query**.
2. Copie todo o conteúdo de [`sql/001_schema.sql`](sql/001_schema.sql), cole e clique em **Run**. Deve aparecer "Success".

### 3. Criar o administrador
1. **Authentication → Sign In / Providers**: desligue **Allow new users to sign up** (ninguém mais consegue criar conta).
2. **Authentication → Users → Add user → Create new user**: informe o seu e-mail e uma senha forte, marque **Auto Confirm User**.
3. Volte ao **SQL Editor** e rode (trocando pelo seu e-mail):
   ```sql
   insert into admins (email) values ('seu-email@exemplo.com');
   ```
4. (Opcional) Para conferir as regras de segurança, abra [`sql/verificar.sql`](sql/verificar.sql), cole no SQL Editor e rode. Se terminar com **Success**, está tudo certo (se algo falhar, aparece um erro começando com `FALHA:`). Nada é gravado.

### 4. Ligar o site ao Supabase
1. **Project Settings → API** (ou **Data API**): copie a **Project URL** e a chave **anon public**.
2. Abra [`js/config.js`](js/config.js) e cole os dois valores no lugar de `COLE_AQUI`.
   A chave *anon* pode ficar pública: quem protege os dados são as regras do banco, que só liberam o e-mail cadastrado em `admins`.

### 5. Publicar no GitHub Pages
1. Crie um repositório no GitHub (pode ser privado se sua conta permitir Pages em privado; senão, público).
2. Envie todos os arquivos desta pasta para a branch `main`.
3. No repositório: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, branch **main**, pasta **/ (root)** → **Save**.
4. Em 1–2 minutos o endereço aparece no topo da página de Pages (algo como `https://seu-usuario.github.io/meta-biblica/`).
5. No Supabase, **Authentication → URL Configuration → Site URL**: cole esse endereço.

### 6. Importar os dados da planilha (uma vez)
Depois de fechar **dezembro/2026** na planilha:
1. No Google Sheets, abra a aba **Planilha1** → **Arquivo → Fazer download → Valores separados por vírgula (.csv)**.
2. No site, entre e vá em **Importar** → escolha o arquivo → **Pré-visualizar**.
3. Confira a prévia: entram só as pessoas que ainda não terminaram (hoje, 17: 8 em Outras Turmas e 9 na Segunda Leitura). Quem já completou as 18 metas aparece na lista "Já terminaram e ficam de fora" e não é importado. Se estiver certo, **Importar**.

A importação só funciona uma vez: depois que existem participantes, ela é recusada.

---

## Uso no dia a dia

- **Tabela**: clique numa bolinha para escolher vazio, verde, amarelo ou vermelho. Grava na hora. Quem completa as 18 verdes vai para o bloco **VENCI**. **Exportar imagem** gera o PNG (no celular, abre o compartilhamento; no computador, baixa).
- **Mensal**: escolha o mês (a partir de janeiro/2027) e quem enviou o VENCI, marque quem reagiu e clique em **Fechar mês**. Quem reagiu (e quem enviou) ganha verde na próxima coluna livre; quem não reagiu ganha amarelo. O amarelo pode ser trocado para verde a qualquer momento na Tabela. Só o último mês fechado pode ser reaberto.
- **Pessoas**: adicionar, renomear, mudar de turma, mudar a ordem, desativar/reativar e o mínimo de metas de cada turma.

## Avisos

- **Pausa do Supabase gratuito**: projetos sem nenhum acesso por 7 dias são pausados. Se o site parar de carregar, entre no painel do Supabase e clique em **Restore project**. Os dados não se perdem.
- **Senha esquecida**: troque em **Authentication → Users** no painel do Supabase.

---

## Para quem for mexer no código

- Sem build: HTML, CSS e JavaScript em módulos. O que está no repositório é o que vai ao ar.
- Regras ficam em `js/regras.js`, `js/mensal.js` e `js/importar.js`, com testes em `tests/`. Para rodar: `npm test` (Node 18 ou mais novo).
- Acesso ao banco só em `js/dados.js`. As telas são `js/tela-*.js`.
- Pré-visualização local com dados falsos (sem Supabase): rode `python dev/servidor.py` e abra `http://localhost:8765/dev/` (senha de teste: `admin`). `http://localhost:8765/dev/exportar.html` mostra a imagem exportada.
- Design e plano: `docs/superpowers/`.
