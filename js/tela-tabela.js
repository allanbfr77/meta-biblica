// Tela Tabela: tabela de metas editável + exportação.
import { carregarBase, definirMeta, listarMeses } from './dados.js';
import { montarTabela, nomeVermelho, venceu, TOTAL_METAS } from './regras.js';
import { PLANO, proximoMesAberto, previsao, somarMeses } from './plano.js';
import { avisar, el, NOMES_MESES } from './ui.js';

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
    }, status ? icone(status) : el('span', { class: 'celula-num', 'aria-hidden': 'true' }, String(posicao))));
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

// ── Previsão de término (fora da tabela e fora da imagem exportada) ──
const nomeMes = ({ ano, mes }) => `${NOMES_MESES[mes - 1]}/${ano}`;

function desenharPrevisao(grupos, mesAtual) {
  const corpo = el('tbody');
  for (const { turma, linhas } of grupos) {
    const itens = linhas.map(p => ({ p, r: previsao(p, mesAtual) })).filter(i => i.r);
    if (!itens.length) continue;
    corpo.append(el('tr', { class: 'previsao-turma' }, el('td', { colspan: 5 }, turma.nome)));
    for (const { p, r } of itens) {
      corpo.append(el('tr', {},
        el('td', { class: 'previsao-nome' }, p.nome),
        el('td', { class: 'previsao-num' }, `${r.meta}`),
        el('td', {}, r.leitura),
        el('td', { class: 'previsao-num' }, r.faltam === 1 ? '1 mês' : `${r.faltam} meses`),
        el('td', { class: 'previsao-fim' }, nomeMes(r.termina))));
    }
  }

  return [
    el('h2', {}, 'Plano de leitura · previsão de término'),
    el('p', { class: 'previsao-nota' },
      `Uma meta por mês, contando a partir de ${nomeMes(mesAtual)}. Meta = a próxima coluna vazia de cada pessoa.`),
    el('div', { class: 'tabela-rolagem' }, el('table', { class: 'historico previsao' },
      el('thead', {}, el('tr', {}, ['Nome', 'Meta', 'Lendo agora', 'Faltam', 'Termina em'].map(t => el('th', {}, t)))),
      corpo)),
  ];
}

// Plano completo + gerador do PDF (montado uma vez; não é redesenhado ao mudar a tabela).
const doisDigitos = n => String(n).padStart(2, '0');
const paraInput = ({ ano, mes }) => `${ano}-${doisDigitos(mes)}`;
const deInput = v => { const [ano, mes] = v.split('-').map(Number); return ano && mes ? { ano, mes } : null; };

function desenharPlanoCompleto(mesAtual) {
  const inicio = el('input', { type: 'month', value: paraInput(mesAtual), required: true });
  const fim = el('input', { type: 'month', value: paraInput(somarMeses(mesAtual, 17)), required: true });
  const info = el('span', { class: 'plano-pdf-info' });
  const botaoPdf = el('button', { class: 'botao botao-primario', type: 'button' }, 'Gerar PDF');
  const botaoImagem = el('button', { class: 'botao', type: 'button' }, 'Gerar imagem');
  let fimEditado = false;

  const atualizarInfo = () => {
    const a = deInput(inicio.value), b = deInput(fim.value);
    if (!a || !b) { info.textContent = ''; return; }
    const meses = (b.ano * 12 + b.mes) - (a.ano * 12 + a.mes) + 1;
    info.textContent = meses < 1 ? 'O mês final precisa ser depois do início.'
      : meses === 18 ? '18 meses: uma meta por mês.'
        : `${meses} ${meses === 1 ? 'mês' : 'meses'}: as 18 metas serão distribuídas nesse período.`;
    info.classList.toggle('erro', meses < 1);
  };
  inicio.addEventListener('change', () => {
    const a = deInput(inicio.value);
    if (a && !fimEditado) fim.value = paraInput(somarMeses(a, 17));
    atualizarInfo();
  });
  fim.addEventListener('change', () => { fimEditado = true; atualizarInfo(); });
  atualizarInfo();

  const gerar = (botao, acao, falha) => botao.addEventListener('click', async () => {
    const a = deInput(inicio.value), b = deInput(fim.value);
    if (!a || !b) { avisar('Escolha o mês de início e o mês final.'); return; }
    const texto = botao.textContent;
    botaoPdf.disabled = botaoImagem.disabled = true;
    botao.textContent = 'Gerando…';
    try {
      await acao(a, b);
    } catch (erro) {
      avisar(erro.message || falha);
    } finally {
      botaoPdf.disabled = botaoImagem.disabled = false;
      botao.textContent = texto;
    }
  });
  gerar(botaoPdf, async (a, b) => (await import('./pdf-plano.js')).baixarPdfPlano(a, b), 'Não foi possível gerar o PDF.');
  gerar(botaoImagem, async (a, b) => (await import('./imagem-plano.js')).compartilharImagemPlano(a, b), 'Não foi possível gerar a imagem.');

  return el('details', { class: 'plano-completo' },
    el('summary', {}, 'Ver o plano de leitura completo (18 metas)'),
    el('div', { class: 'plano-pdf' },
      el('strong', {}, 'Gerar o plano'),
      el('div', { class: 'plano-pdf-campos' },
        el('label', {}, 'Mês de início', inicio),
        el('label', {}, 'Mês final', fim)),
      info,
      el('div', { class: 'plano-pdf-botoes' },
        botaoPdf,
        botaoImagem),
      el('p', { class: 'plano-pdf-dica' }, 'PDF: uma folha A4 para imprimir. Imagem: tamanho de tela de celular, para mandar no WhatsApp.')),
    ['AT', 'NT'].map(t => el('div', { class: 'plano-coluna' },
      el('h3', {}, t === 'AT' ? 'Antigo Testamento' : 'Novo Testamento'),
      el('ol', { start: PLANO.find(x => x.testamento === t).meta },
        PLANO.filter(x => x.testamento === t).map(x => el('li', {}, x.leitura))))));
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
  const [base, meses] = await Promise.all([carregarBase(), listarMeses()]);
  const mesAtual = proximoMesAberto(meses);
  const area = el('div', { class: 'tabela-rolagem' });
  const secaoPrevisao = el('section', { class: 'secao-previsao' });
  const botaoExportar = el('button', { class: 'botao botao-primario', type: 'button' }, 'Exportar imagem');

  main.replaceChildren(
    el('div', { class: 'barra' }, el('h1', { style: 'margin:0;font-size:1.2rem' }, 'Tabela de metas'), botaoExportar),
    area,
    desenharLegenda(),
    secaoPrevisao,
    desenharPlanoCompleto(mesAtual),
  );

  const grupos = () => montarTabela(base.turmas, base.participantes);
  const redesenhar = () => {
    const rolagem = area.scrollLeft;
    area.replaceChildren(desenharTabela(grupos(), { editavel: true }));
    area.scrollLeft = rolagem;
    secaoPrevisao.replaceChildren(...desenharPrevisao(grupos(), mesAtual));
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
