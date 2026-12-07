// Tela Importar: carga inicial, uma única vez, a partir do CSV da planilha antiga.
import { importarPlanilha } from './dados.js';
import { parseCsv, interpretarPlanilha, decodificarCsv } from './importar.js';
import { montarTabela } from './regras.js';
import { desenharTabela } from './tela-tabela.js';
import { avisar, el } from './ui.js';

export async function render(main) {
  const texto = el('textarea', { placeholder: 'Cole aqui o conteúdo do CSV…', 'aria-label': 'Conteúdo do CSV' });
  const arquivo = el('input', { type: 'file', accept: '.csv,text/csv' });
  const previa = el('div');
  let dados = null;

  arquivo.addEventListener('change', async () => {
    const f = arquivo.files[0];
    if (f) texto.value = decodificarCsv(new Uint8Array(await f.arrayBuffer()));
  });

  function preVisualizar() {
    dados = null;
    if (!texto.value.trim()) { avisar('Cole o CSV ou escolha o arquivo.'); return; }
    const { turmas, avisos, concluidos } = interpretarPlanilha(parseCsv(texto.value));
    if (!turmas.length) { avisar('Não encontrei pessoas no CSV. Confira se é a aba "Planilha1".'); return; }
    dados = turmas;

    // Monta uma tabela de prévia com ids temporários, no mesmo formato da tela Tabela.
    const turmasPrevia = [
      { id: 1, nome: 'Outras Turmas', ordem: 1, min_metas: 0, agrupa_vencedores: false },
      { id: 2, nome: 'Segunda Leitura', ordem: 2, min_metas: 2, agrupa_vencedores: true },
    ];
    let id = 0;
    const participantes = turmas.flatMap(t => t.pessoas.map(p => ({
      id: ++id, nome: p.nome, ordem: id, ativo: true, metas: p.metas,
      turma_id: turmasPrevia.find(x => x.nome === t.nome).id,
    })));

    const total = turmas.reduce((n, t) => n + t.pessoas.length, 0);
    const contagem = [
      ...turmas.map(t => el('li', {}, `${t.nome}: ${t.pessoas.length} ${t.pessoas.length === 1 ? "pessoa" : "pessoas"}`)),
      el('li', {}, el('strong', {}, `Total que entra no sistema: ${total}`)),
    ];

    previa.replaceChildren(...[
      el('h2', {}, 'Prévia'),
      el('ul', {}, contagem),
      concluidos.length ? el('p', { class: 'concluidos-import' },
        el('strong', {}, `Já terminaram e ficam de fora (${concluidos.length}): `), concluidos.join(', ')) : null,
      avisos.length ? el('div', { class: 'avisos-import' }, el('strong', {}, 'Avisos:'), el('ul', {}, avisos.map(a => el('li', {}, a)))) : null,
      el('div', { class: 'tabela-rolagem', style: 'margin:12px 0' },
        desenharTabela(montarTabela(turmasPrevia, participantes), { editavel: false })),
      el('button', { class: 'botao botao-primario', type: 'button', onclick: importar }, 'Importar')].filter(Boolean));
  }

  async function importar(e) {
    if (!dados) return;
    if (!confirm('Importar estes dados? Isso só pode ser feito uma vez.')) return;
    e.target.disabled = true;
    try {
      await importarPlanilha(dados);
      avisar('Importação concluída.', 'ok');
      location.hash = '#tabela';
    } catch (erro) {
      avisar(erro.message);
      e.target.disabled = false;
    }
  }

  main.replaceChildren(
    el('h1', { style: 'font-size:1.2rem;margin:0 0 8px' }, 'Importar da planilha'),
    el('div', { class: 'cartao' },
      el('p', { style: 'margin-top:0' },
        'Use uma única vez, depois de fechar dezembro/2026 na planilha. No Google Sheets, abra a aba ',
        el('strong', {}, 'Planilha1'), ' e use ', el('strong', {}, 'Arquivo → Fazer download → Valores separados por vírgula (.csv)'), '.'),
      el('label', {}, 'Arquivo CSV', arquivo),
      el('label', { style: 'margin-top:12px' }, 'ou cole o conteúdo', texto),
      el('button', { class: 'botao', type: 'button', style: 'margin-top:12px', onclick: preVisualizar }, 'Pré-visualizar')),
    previa);
}
