// Tela Pessoas: cadastro de participantes e mínimo de metas por turma.
import { carregarBase, salvarParticipante, salvarTurma, reordenar } from './dados.js';
import { avisar, el } from './ui.js';

export async function render(main) {
  let base = await carregarBase();

  async function recarregar() {
    base = await carregarBase();
    desenhar();
  }

  async function executar(acao, mensagem) {
    try {
      await acao();
      if (mensagem) avisar(mensagem, 'ok');
      await recarregar();
    } catch (e) {
      avisar(e.message);
    }
  }

  const doTurma = (turmaId, ativo) => base.participantes
    .filter(p => p.turma_id === turmaId && p.ativo === ativo)
    .sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome, 'pt-BR'));

  function mover(turmaId, id, direcao) {
    const ids = doTurma(turmaId, true).map(p => p.id);
    const i = ids.indexOf(id);
    const j = i + direcao;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    // A ordem é global; mantém as outras turmas antes/depois conforme a ordem das turmas.
    const todas = [...base.turmas].sort((a, b) => a.ordem - b.ordem)
      .flatMap(t => (t.id === turmaId ? ids : doTurma(t.id, true).map(p => p.id)));
    executar(() => reordenar(todas));
  }

  function renomear(p) {
    const nome = prompt('Novo nome:', p.nome)?.replace(/\s+/g, ' ').trim();
    if (!nome || nome === p.nome) return;
    executar(() => salvarParticipante({ ...p, nome }), 'Nome atualizado.');
  }

  function linhaPessoa(p, turma, i, total) {
    const trocarTurma = el('select', { 'aria-label': `Turma de ${p.nome}`, class: 'botao-pequeno', style: 'min-height:36px;width:auto' },
      base.turmas.map(t => el('option', { value: t.id, selected: t.id === p.turma_id }, t.nome)));
    trocarTurma.addEventListener('change', () => {
      const turma_id = Number(trocarTurma.value);
      const ordem = Math.max(0, ...base.participantes.map(x => x.ordem)) + 1;
      executar(() => salvarParticipante({ ...p, turma_id, ordem }), 'Turma alterada.');
    });
    const b = (texto, onclick, extra = {}) => el('button', { class: 'botao botao-pequeno', type: 'button', onclick, ...extra }, texto);
    return el('div', { class: p.ativo ? 'pessoa' : 'pessoa inativa' },
      el('strong', {}, p.nome),
      el('div', { class: 'pessoa-acoes' },
        p.ativo ? b('↑', () => mover(turma.id, p.id, -1), { disabled: i === 0, 'aria-label': `Subir ${p.nome}` }) : null,
        p.ativo ? b('↓', () => mover(turma.id, p.id, 1), { disabled: i === total - 1, 'aria-label': `Descer ${p.nome}` }) : null,
        b('Renomear', () => renomear(p)),
        trocarTurma,
        p.ativo
          ? b('Desativar', () => confirm(`Desativar ${p.nome}? A pessoa some da tabela e dos meses, mas o histórico fica guardado.`)
            && executar(() => salvarParticipante({ ...p, ativo: false }), `${p.nome} desativado(a).`))
          : b('Reativar', () => executar(() => salvarParticipante({ ...p, ativo: true }), `${p.nome} reativado(a).`))));
  }

  function blocoTurma(turma) {
    const ativos = doTurma(turma.id, true);
    const inativos = doTurma(turma.id, false);
    const minimo = el('input', { type: 'number', min: 0, max: 18, value: turma.min_metas, style: 'width:90px' });
    minimo.addEventListener('change', () => {
      const valor = Math.max(0, Math.min(18, Number(minimo.value) || 0));
      executar(() => salvarTurma({ ...turma, min_metas: valor }), 'Mínimo atualizado.');
    });
    return el('section', { class: 'cartao', style: 'margin-bottom:16px' },
      el('div', { class: 'barra' },
        el('h2', { style: 'margin:0' }, `${turma.nome} (${ativos.length})`),
        el('label', { style: 'flex-direction:row;align-items:center' }, 'Mínimo de metas (nome fica vermelho abaixo disso)', minimo)),
      el('div', { class: 'lista-pessoas' }, ativos.map((p, i) => linhaPessoa(p, turma, i, ativos.length))),
      inativos.length ? el('details', { style: 'margin-top:12px' },
        el('summary', {}, `Inativos (${inativos.length})`),
        el('div', { class: 'lista-pessoas', style: 'margin-top:8px' }, inativos.map(p => linhaPessoa(p, turma, 0, 0)))) : null);
  }

  function formNovo() {
    const nome = el('input', { type: 'text', required: true, placeholder: 'Nome como deve aparecer na tabela' });
    const turma = el('select', {}, [...base.turmas].sort((a, b) => b.ordem - a.ordem)
      .map(t => el('option', { value: t.id }, t.nome)));
    const form = el('form', { class: 'cartao form-linha', style: 'margin-bottom:16px' },
      el('label', {}, 'Nome', nome),
      el('label', {}, 'Turma', turma),
      el('button', { class: 'botao botao-primario', type: 'submit' }, 'Adicionar pessoa'));
    form.addEventListener('submit', e => {
      e.preventDefault();
      const valor = nome.value.replace(/\s+/g, ' ').trim();
      if (!valor) { avisar('Digite o nome.'); return; }
      const ordem = Math.max(0, ...base.participantes.map(x => x.ordem)) + 1;
      executar(() => salvarParticipante({ nome: valor, turma_id: Number(turma.value), ordem, ativo: true }), `${valor} adicionado(a).`);
    });
    return form;
  }

  function desenhar() {
    main.replaceChildren(
      el('h1', { style: 'font-size:1.2rem;margin:0 0 16px' }, 'Pessoas'),
      formNovo(),
      ...[...base.turmas].sort((a, b) => a.ordem - b.ordem).map(blocoTurma));
  }

  desenhar();
}
