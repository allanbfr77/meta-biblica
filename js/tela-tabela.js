// Tela Tabela: tabela de metas editável + exportação.
import { carregarBase, definirMeta } from './dados.js';
import { montarTabela, nomeVermelho, venceu, TOTAL_METAS } from './regras.js';
import { avisar, el } from './ui.js';

export const ICONES = {
  ok: '<svg class="icone" viewBox="0 0 24 24" aria-label="Meta cumprida" role="img"><circle cx="12" cy="12" r="10" fill="#22a06b"/><path d="M8 12.2 10.8 15 16 9" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  alerta: '<svg class="icone" viewBox="0 0 24 24" aria-label="Alerta" role="img"><circle cx="12" cy="12" r="10" fill="#f59e0b"/><path d="M12 8v4.5" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="16.2" r="1.3" fill="#fff"/></svg>',
  critico: '<svg class="icone" viewBox="0 0 24 24" aria-label="Crítico" role="img"><circle cx="12" cy="12" r="10" fill="#dc2626"/><path d="M9.2 9.2 14.8 14.8M14.8 9.2 9.2 14.8" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></svg>',
};

function icone(status) {
  const span = el('span');
  span.innerHTML = ICONES[status] || '';
  return span.firstChild || '';
}

function celula(participante, posicao, editavel) {
  const status = participante.metas[posicao];
  const td = el('td', { class: status || null });
  if (editavel) {
    td.append(el('button', {
      class: 'celula-botao', type: 'button',
      'data-pid': participante.id, 'data-pos': posicao,
      'aria-label': `${participante.nome}, meta ${posicao}: ${status ? { ok: 'cumprida', alerta: 'alerta', critico: 'crítico' }[status] : 'vazia'}`,
    }, icone(status)));
  } else if (status) {
    td.append(icone(status));
  }
  return td;
}

// grupos = montarTabela(...). Devolve o elemento <table>.
export function desenharTabela(grupos, { editavel = false } = {}) {
  const colunas = el('colgroup', {}, el('col', { class: 'col-nome' }),
    Array.from({ length: TOTAL_METAS }, () => el('col', { class: 'col-meta' })));
  const cabecalho = el('thead', {}, el('tr', {}, el('th', {}, 'NOME'),
    Array.from({ length: TOTAL_METAS }, (_, i) => el('th', {}, String(i + 1)))));
  const corpo = el('tbody');

  for (const { turma, linhas, vencedores } of grupos) {
    corpo.append(el('tr', { class: 'tarja' }, el('td', { colspan: TOTAL_METAS + 1 }, el('span', {}, turma.nome))));

    linhas.forEach((p, i) => {
      const tr = el('tr', { class: i % 2 ? 'par' : null });
      tr.append(el('td', { class: nomeVermelho(p, turma) ? 'nome vermelho' : 'nome', title: p.nome }, p.nome));
      if (!turma.agrupa_vencedores && venceu(p)) {
        tr.append(el('td', { class: 'venci-linha', colspan: TOTAL_METAS }, 'VENCI!'));
      } else {
        for (let pos = 1; pos <= TOTAL_METAS; pos++) tr.append(celula(p, pos, editavel));
      }
      corpo.append(tr);
    });

    if (vencedores.length) {
      if (linhas.length) corpo.append(el('tr', { class: 'separador' }, el('td', { colspan: TOTAL_METAS + 1 })));
      corpo.append(el('tr', { class: 'tarja' }, el('td', { colspan: TOTAL_METAS + 1 }, el('span', {}, `VENCI · ${vencedores.length}`))));
      corpo.append(el('tr', { class: 'vencedores' }, el('td', { colspan: TOTAL_METAS + 1 },
        el('div', { class: 'vencedores-nomes' },
          vencedores.map(p => el('span', { title: p.nome }, icone('ok'), p.nome))))));
    }
  }

  return el('table', { class: 'tabela-metas' }, colunas, cabecalho, corpo);
}

export function desenharLegenda() {
  return el('div', { class: 'legenda' },
    el('span', {}, icone('ok'), 'Meta cumprida'),
    el('span', {}, icone('alerta'), 'Alerta'),
    el('span', {}, icone('critico'), 'Crítico'));
}

// ── Menu de status ──────────────────────────────────────────────────────
let menuAberto = null;

function fecharMenu() {
  menuAberto?.remove();
  menuAberto = null;
}

function abrirMenu(botao, aoEscolher) {
  fecharMenu();
  const opcoes = [
    [null, el('span', { class: 'vazio' }, 'Vazio')],
    ['ok', icone('ok')],
    ['alerta', icone('alerta')],
    ['critico', icone('critico')],
  ];
  const nomes = { ok: 'Meta cumprida', alerta: 'Alerta', critico: 'Crítico' };
  const menu = el('div', { class: 'menu-status', role: 'menu' },
    opcoes.map(([status, conteudo]) => el('button', {
      type: 'button', role: 'menuitem', 'aria-label': status ? nomes[status] : 'Deixar vazia',
      onclick: () => { fecharMenu(); aoEscolher(status); botao.focus(); },
    }, conteudo)));
  document.body.append(menu);
  const r = botao.getBoundingClientRect();
  const largura = menu.offsetWidth;
  const esquerda = Math.min(window.scrollX + r.left + r.width / 2 - largura / 2,
    window.scrollX + document.documentElement.clientWidth - largura - 8);
  menu.style.left = `${Math.max(window.scrollX + 8, esquerda)}px`;
  menu.style.top = `${window.scrollY + r.bottom + 6}px`;
  menuAberto = menu;
  menu.querySelector('button').focus();
}

document.addEventListener('click', e => {
  if (menuAberto && !menuAberto.contains(e.target) && !e.target.closest('.celula-botao')) fecharMenu();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') fecharMenu(); });

// ── Tela ────────────────────────────────────────────────────────────────
export async function render(main) {
  const base = await carregarBase();
  const area = el('div', { class: 'tabela-rolagem' });
  const botaoExportar = el('button', { class: 'botao botao-primario', type: 'button' }, 'Exportar imagem');

  main.replaceChildren(
    el('div', { class: 'barra' }, el('h1', { style: 'margin:0;font-size:1.2rem' }, 'Tabela de metas'), botaoExportar),
    area,
    desenharLegenda(),
  );

  const grupos = () => montarTabela(base.turmas, base.participantes);
  const redesenhar = () => {
    const rolagem = area.scrollLeft;
    area.replaceChildren(desenharTabela(grupos(), { editavel: true }));
    area.scrollLeft = rolagem;
  };
  redesenhar();

  area.addEventListener('click', e => {
    const botao = e.target.closest('.celula-botao');
    if (!botao) return;
    const pid = Number(botao.dataset.pid);
    const pos = Number(botao.dataset.pos);
    abrirMenu(botao, async status => {
      const p = base.participantes.find(x => x.id === pid);
      const anterior = p.metas[pos] ?? null;
      if (anterior === status) return;
      if (status) p.metas[pos] = status; else delete p.metas[pos];
      redesenhar();
      try {
        await definirMeta(pid, pos, status);
      } catch (erro) {
        if (anterior) p.metas[pos] = anterior; else delete p.metas[pos];
        redesenhar();
        avisar(erro.message);
      }
    });
  });

  botaoExportar.addEventListener('click', async () => {
    botaoExportar.disabled = true;
    botaoExportar.textContent = 'Gerando…';
    try {
      const { exportarImagem } = await import('./exportar.js');
      await exportarImagem(grupos());
    } catch (erro) {
      avisar(erro.message || 'Não foi possível gerar a imagem.');
    } finally {
      botaoExportar.disabled = false;
      botaoExportar.textContent = 'Exportar imagem';
    }
  });
}
