// Regras do ritual mensal do VENCI (sem dependências de navegador).
import { proximaColunaLivre, venceu } from './regras.js';

export const MES_INICIAL = { ano: 2027, mes: 1 };

export function mesPermitido(ano, mes) {
  return ano * 12 + mes >= MES_INICIAL.ano * 12 + MES_INICIAL.mes;
}

export function participantesPadrao(participantes) {
  return participantes.filter(p => p.ativo && !venceu(p));
}

// itens: [{ participante, reagiu }]. O remetente nunca conta como falta.
export function resumoMes(itens, remetenteId) {
  const faltaram = itens
    .filter(i => !i.reagiu && i.participante.id !== remetenteId)
    .map(i => i.participante.nome);
  const total = itens.length;
  return { total, interacoes: total - faltaram.length, faltam: faltaram.length, faltaram };
}

// Remetente e quem reagiu → ok; quem não reagiu → alerta; na próxima coluna livre.
export function planoFechamento(itens, remetenteId) {
  const celulas = [];
  for (const { participante, reagiu } of itens) {
    const posicao = proximaColunaLivre(participante);
    if (posicao === null) continue;
    const ok = reagiu || participante.id === remetenteId;
    celulas.push({ participante_id: participante.id, posicao, status: ok ? 'ok' : 'alerta' });
  }
  return celulas;
}
