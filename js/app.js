// Sessão e navegação entre telas (#tabela, #mensal, #pessoas, #importar).
import { entrar, sair, aoMudarSessao, ehAdmin, configurado, MSG_SEM_CONFIG } from './dados.js';
import { avisar } from './ui.js';

const TELAS = {
  tabela: () => import('./tela-tabela.js'),
  mensal: () => import('./tela-mensal.js'),
  pessoas: () => import('./tela-pessoas.js'),
  importar: () => import('./tela-importar.js'),
};

const main = document.getElementById('tela');
const nav = document.getElementById('nav');
let logado = false;

function mostrarLogin(mensagem = '') {
  logado = false;
  nav.hidden = true;
  main.innerHTML = `
    <form class="login cartao" id="formLogin">
      <h1>Entrar</h1>
      <label>E-mail <input type="email" name="email" autocomplete="username" required /></label>
      <label>Senha <input type="password" name="senha" autocomplete="current-password" required /></label>
      <p class="login-erro" role="alert"></p>
      <button class="botao botao-primario" type="submit">Entrar</button>
    </form>`;
  const form = main.querySelector('#formLogin');
  form.querySelector('.login-erro').textContent = mensagem;
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const botao = form.querySelector('button');
    botao.disabled = true;
    try {
      await entrar(form.email.value.trim(), form.senha.value);
    } catch (erro) {
      form.querySelector('.login-erro').textContent = erro.message;
      botao.disabled = false;
    }
  });
}

async function mostrarTela() {
  const nome = (location.hash.slice(1) || 'tabela');
  const carregar = TELAS[nome] || TELAS.tabela;
  nav.querySelectorAll('a').forEach(a => a.classList.toggle('ativo', a.dataset.tela === nome));
  main.innerHTML = '<p class="carregando">Carregando…</p>';
  try {
    const modulo = await carregar();
    await modulo.render(main);
  } catch (erro) {
    main.innerHTML = '';
    const p = document.createElement('p');
    p.className = 'erro-tela';
    p.textContent = erro.message;
    main.appendChild(p);
  }
}

async function aoEntrar() {
  try {
    if (!(await ehAdmin())) {
      await sair();
      mostrarLogin('Sem permissão: este e-mail não é administrador.');
      return;
    }
  } catch (erro) {
    mostrarLogin(erro.message);
    return;
  }
  logado = true;
  nav.hidden = false;
  await mostrarTela();
}

window.addEventListener('hashchange', () => { if (logado) mostrarTela(); });
document.getElementById('btnSair').addEventListener('click', () => sair().catch(e => avisar(e.message)));

// O Supabase avisa a sessão inicial (ou a falta dela) logo ao assinar.
// setTimeout: chamar o Supabase dentro do próprio aviso pode travar o cliente.
let entrando = false;
aoMudarSessao(sessao => setTimeout(() => tratarSessao(sessao), 0));

async function tratarSessao(sessao) {
  if (sessao && !logado && !entrando) {
    entrando = true;
    try { await aoEntrar(); } finally { entrando = false; }
  } else if (!sessao) {
    if (logado || !main.querySelector('#formLogin')) mostrarLogin(configurado ? '' : MSG_SEM_CONFIG);
  }
}
