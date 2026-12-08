// Tela Mensal: quem enviou o VENCI, quem reagiu, resumo e fechamento do mês.
import {
  carregarBase, carregarMes, listarMeses, resumoDosMeses, salvarMes, fecharMes, reabrirMes,
} from './dados.js';
import { MES_INICIAL, mesPermitido, participantesPadrao, resumoMes, planoFechamento } from './mensal.js';
import { avisar, el, NOMES_MESES } from './ui.js';

const STATUS_TEXTO = { ok: 'verde', alerta: 'amarelo' };
const doisDigitos = n => String(n).padStart(2, '0');
const nomeDoMes = (ano, mes) => `${NOMES_MESES[mes - 1]}/${ano}`;

function mesInicialPadrao() {
  const hoje = new Date();
  const ano = hoje.getFullYear();
  const mes = hoje.getMonth() + 1;
  return mesPermitido(ano, mes) ? { ano, mes } : { ...MES_INICIAL };
}

export async function render(main) {
  const base = await carregarBase();
  const porId = new Map(base.participantes.map(p => [p.id, p]));
  const ordemTurma = p => base.turmas.find(t => t.id === p.turma_id)?.ordem ?? 0;
  let { ano, mes } = mesInicialPadrao();
  let estado; // { mes, remetenteId, lista: Map<id, reagiu>, fechado, podeReabrir }

  let pedido = 0; // descarta respostas antigas se o mês for trocado rápido
  async function carregar() {
    const meu = ++pedido;
    const [{ mes: linha, itens }, meses] = await Promise.all([carregarMes(ano, mes), listarMeses()]);
    if (meu !== pedido) return;
    const ultimoFechado = meses.find(m => m.fechado);
    estado = {
      mes: linha,
      remetenteId: linha?.remetente_id ?? null,
      lista: new Map(linha
        ? itens.map(i => [i.participante_id, i.reagiu])
        : participantesPadrao(base.participantes).map(p => [p.id, false])),
      fechado: !!linha?.fechado,
      podeReabrir: !!linha?.fechado && ultimoFechado?.id === linha.id,
    };
    desenhar();
    desenharHistorico(meses).catch(e => avisar(e.message));
  }

  const itensAtuais = () => [...estado.lista].map(([id, reagiu]) => ({ participante: porId.get(id), reagiu }))
    .filter(i => i.participante)
    .sort((a, b) => ordemTurma(a.participante) - ordemTurma(b.participante) || a.participante.ordem - b.participante.ordem);

  // ── Cabeçalho fixo ──
  const seletorMes = el('input', {
    type: 'month', min: `${MES_INICIAL.ano}-${doisDigitos(MES_INICIAL.mes)}`,
    value: `${ano}-${doisDigitos(mes)}`, 'aria-label': 'Mês',
  });
  seletorMes.addEventListener('change', () => {
    const [a, m] = seletorMes.value.split('-').map(Number);
    if (!a || !mesPermitido(a, m)) {
      avisar('A aba mensal começa em janeiro/2027.');
      seletorMes.value = `${ano}-${doisDigitos(mes)}`;
      return;
    }
    ano = a; mes = m;
    carregar().catch(e => avisar(e.message));
  });

  const area = el('div');
  const historico = el('div');
  main.replaceChildren(
    el('div', { class: 'barra' },
      el('h1', { style: 'margin:0;font-size:1.2rem' }, 'Contagem mensal'),
      el('label', { style: 'flex-direction:row;align-items:center' }, 'Mês', seletorMes)),
    area,
    el('h2', {}, 'Meses anteriores'),
    historico,
  );

  function desenhar() {
    const itens = itensAtuais();
    const resumo = resumoMes(itens, estado.remetenteId);
    const remetente = porId.get(estado.remetenteId);
    const somenteLeitura = estado.fechado;

    const seletorRemetente = el('select', { disabled: somenteLeitura, 'aria-label': 'Quem enviou a mensagem de VENCI' },
      el('option', { value: '' }, '— escolha —'),
      itens.map(({ participante: p }) => el('option', { value: p.id, selected: p.id === estado.remetenteId }, p.nome)));
    seletorRemetente.addEventListener('change', () => {
      estado.remetenteId = Number(seletorRemetente.value) || null;
      desenhar();
    });

    const painel = el('dl', { class: 'resumo-mes' },
      el('div', {}, el('dt', {}, 'MSG VENCI'), el('dd', {}, remetente?.nome || '—')),
      el('div', {}, el('dt', {}, 'Interações'), el('dd', {}, resumo.interacoes)),
      el('div', {}, el('dt', {}, 'Total'), el('dd', {}, resumo.total)),
      el('div', {}, el('dt', {}, 'Faltam'), el('dd', {}, resumo.faltam)),
      el('div', { class: 'faltaram' }, el('dt', {}, '( = )'), el('dd', {}, resumo.faltaram.join(', ') || '—')));

    const lista = el('div', { class: 'lista-mes' }, itens.map(({ participante: p, reagiu }) => {
      const ehRemetente = p.id === estado.remetenteId;
      const caixa = el('input', {
        type: 'checkbox', checked: reagiu || ehRemetente, disabled: somenteLeitura || ehRemetente,
      });
      caixa.addEventListener('change', () => { estado.lista.set(p.id, caixa.checked); desenhar(); });
      return el('div', { class: ehRemetente ? 'item-mes remetente' : 'item-mes' },
        el('label', {}, caixa, p.nome, ehRemetente ? el('small', {}, ' (enviou)') : null),
        somenteLeitura ? null : el('button', {
          class: 'botao botao-pequeno', type: 'button', title: 'Tirar deste mês',
          onclick: () => {
            estado.lista.delete(p.id);
            if (estado.remetenteId === p.id) estado.remetenteId = null;
            desenhar();
          },
        }, 'Tirar'));
    }));

    const fora = base.participantes.filter(p => p.ativo && !estado.lista.has(p.id));
    const adicionar = somenteLeitura || !fora.length ? null : (() => {
      const sel = el('select', { 'aria-label': 'Adicionar pessoa ao mês' },
        el('option', { value: '' }, 'Adicionar pessoa…'),
        fora.map(p => el('option', { value: p.id }, p.nome)));
      sel.addEventListener('change', () => {
        if (sel.value) { estado.lista.set(Number(sel.value), false); desenhar(); }
      });
      return el('div', { style: 'max-width:320px;margin-top:10px' }, sel);
    })();

    const botoes = somenteLeitura
      ? el('div', { class: 'barra-grupo' },
        el('span', { style: 'font-weight:600;color:#1f6b3a' }, 'Mês fechado.'),
        estado.podeReabrir ? el('button', { class: 'botao botao-perigo', type: 'button', onclick: reabrir }, 'Reabrir mês') : null)
      : el('div', { class: 'barra-grupo' },
        el('button', { class: 'botao', type: 'button', onclick: salvar }, 'Salvar'),
        el('button', { class: 'botao botao-primario', type: 'button', onclick: fechar }, 'Fechar mês'));

    area.replaceChildren(
      el('div', { class: 'cartao' },
        el('div', { class: 'barra' },
          el('h2', { style: 'margin:0' }, nomeDoMes(ano, mes)),
          el('label', { style: 'flex:0 1 320px' }, 'MSG VENCI (quem enviou)', seletorRemetente)),
        painel,
        itens.length ? lista : el('p', {}, 'Ninguém neste mês.'),
        adicionar,
        el('div', { style: 'margin-top:18px' }, botoes)));
  }

  async function gravar() {
    const itens = [...estado.lista].map(([participante_id, reagiu]) => ({ participante_id, reagiu }));
    return salvarMes(ano, mes, estado.remetenteId, itens);
  }

  async function comBotoesTravados(acao) {
    const botoes = area.querySelectorAll('button');
    botoes.forEach(b => { b.disabled = true; });
    try { await acao(); } catch (e) { avisar(e.message); } finally { botoes.forEach(b => { b.disabled = false; }); }
  }

  function salvar() {
    return comBotoesTravados(async () => {
      await gravar();
      avisar('Mês salvo.', 'ok');
      await carregar();
    });
  }

  function fechar() {
    if (!estado.remetenteId) { avisar('Escolha quem enviou a mensagem de VENCI antes de fechar o mês.'); return; }
    const plano = planoFechamento(itensAtuais(), estado.remetenteId);
    const semColuna = itensAtuais().filter(i => !plano.some(c => c.participante_id === i.participante.id));
    const linhas = plano.map(c => `${porId.get(c.participante_id).nome} → coluna ${c.posicao} ${STATUS_TEXTO[c.status]}`);
    if (semColuna.length) linhas.push('', `Sem coluna livre (nada será gravado): ${semColuna.map(i => i.participante.nome).join(', ')}`);
    if (!confirm(`Fechar ${nomeDoMes(ano, mes)}? Será gravado na tabela:\n\n${linhas.join('\n')}`)) return;

    return comBotoesTravados(async () => {
      const mesId = await gravar();
      await fecharMes(mesId, plano);
      plano.forEach(c => { porId.get(c.participante_id).metas[c.posicao] = c.status; });
      avisar('Mês fechado e tabela atualizada.', 'ok');
      await carregar();
    });
  }

  function reabrir() {
    if (!confirm(`Reabrir ${nomeDoMes(ano, mes)}? As cores que este mês gravou na tabela serão apagadas.`)) return;
    return comBotoesTravados(async () => {
      await reabrirMes(estado.mes.id);
      Object.assign(base, await carregarBase());
      porId.clear();
      base.participantes.forEach(p => porId.set(p.id, p));
      avisar('Mês reaberto.', 'ok');
      await carregar();
    });
  }

  async function desenharHistorico(meses) {
    const fechados = meses.filter(m => m.fechado);
    if (!fechados.length) { historico.replaceChildren(el('p', {}, 'Nenhum mês fechado ainda.')); return; }
    const todos = await resumoDosMeses();
    historico.replaceChildren(el('div', { class: 'tabela-rolagem' }, el('table', { class: 'historico' },
      el('thead', {}, el('tr', {}, ['Mês', 'MSG VENCI', 'Interações', 'Total', 'Faltam', '( = )'].map(t => el('th', {}, t)))),
      el('tbody', {}, fechados.map(m => {
        const itens = todos.filter(i => i.mes_id === m.id)
          .map(i => ({ participante: porId.get(i.participante_id) || { id: i.participante_id, nome: '(removido)' }, reagiu: i.reagiu }));
        const r = resumoMes(itens, m.remetente_id);
        return el('tr', {},
          el('td', { 'data-label': 'Mês' }, nomeDoMes(m.ano, m.mes)),
          el('td', { 'data-label': 'MSG VENCI' }, porId.get(m.remetente_id)?.nome || '—'),
          el('td', { 'data-label': 'Interações' }, r.interacoes),
          el('td', { 'data-label': 'Total' }, r.total),
          el('td', { 'data-label': 'Faltam' }, r.faltam),
          el('td', { 'data-label': '( = )' }, r.faltaram.join(', ') || '—'));
      })))));
  }

  await carregar();
}
