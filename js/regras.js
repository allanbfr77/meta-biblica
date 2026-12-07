// Regras da tabela de metas (sem dependências; usado no navegador e nos testes).

export const TOTAL_METAS = 18;

export function contarOk(metas = {}) {
  return Object.values(metas).filter(s => s === 'ok').length;
}

export function venceu(participante) {
  return contarOk(participante.metas) === TOTAL_METAS;
}

export function nomeVermelho(participante, turma) {
  const valores = Object.values(participante.metas || {});
  if (valores.some(s => s === 'alerta' || s === 'critico')) return true;
  return contarOk(participante.metas) < (turma?.min_metas ?? 0);
}

export function proximaColunaLivre(participante) {
  const metas = participante.metas || {};
  for (let pos = 1; pos <= TOTAL_METAS; pos++) {
    if (!metas[pos]) return pos;
  }
  return null;
}

function compararParticipantes(a, b) {
  return (a.ordem ?? 0) - (b.ordem ?? 0) || a.nome.localeCompare(b.nome, 'pt-BR');
}

export function montarTabela(turmas, participantes) {
  return [...turmas]
    .sort((a, b) => a.ordem - b.ordem)
    .map(turma => {
      const daTurma = participantes
        .filter(p => p.ativo && p.turma_id === turma.id)
        .sort(compararParticipantes);
      if (!turma.agrupa_vencedores) return { turma, linhas: daTurma, vencedores: [] };
      return {
        turma,
        linhas: daTurma.filter(p => !venceu(p)),
        vencedores: daTurma.filter(p => venceu(p)),
      };
    });
}

// Item vizinho (direcao -1 = anterior, 1 = seguinte) na lista já ordenada, ou null na ponta.
export function vizinho(lista, id, direcao) {
  const i = lista.findIndex(x => x.id === id);
  return lista[i + direcao] ?? null;
}
