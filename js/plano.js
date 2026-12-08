// Plano de leitura da Bíblia em 18 metas (uma por mês) e previsão de término de cada pessoa.
import { TOTAL_METAS } from './regras.js';
import { MES_INICIAL } from './mensal.js';

export const PLANO = [
  ['AT', 'Gn. – Ex. 11'], ['AT', 'Ex. 12 – Lv.'], ['AT', 'Nm. – Dt. 16'], ['AT', 'Dt. 17 – Jz.'],
  ['AT', 'Rt. – II Sm.'], ['AT', 'I Rs. e II Rs.'], ['AT', 'I Cr. e II Cr.'], ['AT', 'Ed. – Jó'],
  ['AT', 'Salmos'], ['AT', 'Pv. – Is. 40'], ['AT', 'Is. 41 – Jr.'], ['AT', 'Lm. – Ez.'],
  ['AT', 'Dn. – Ml.'],
  ['NT', 'Mt. e Mc.'], ['NT', 'Lc. e Jo.'], ['NT', 'At. – I Co.'], ['NT', 'II Co. – Fm.'], ['NT', 'Hb. – Ap.'],
].map(([testamento, leitura], i) => ({ meta: i + 1, testamento, leitura }));

const indice = ({ ano, mes }) => ano * 12 + (mes - 1);
const doIndice = i => ({ ano: Math.floor(i / 12), mes: (i % 12) + 1 });

// Mês que está sendo lido agora: o seguinte ao último mês fechado (nunca antes de janeiro/2027).
export function proximoMesAberto(meses) {
  const fechados = meses.filter(m => m.fechado).map(indice);
  const inicio = indice(MES_INICIAL);
  return doIndice(fechados.length ? Math.max(inicio, Math.max(...fechados) + 1) : inicio);
}

// Onde a pessoa está e quando termina, lendo uma meta por mês a partir de mesAtual.
// Cada coluna vazia é um mês a ler; amarelo/vermelho já ocupam a coluna (podem virar verde depois).
export function previsao(participante, mesAtual) {
  const metas = participante.metas || {};
  const livres = [];
  for (let pos = 1; pos <= TOTAL_METAS; pos++) if (!metas[pos]) livres.push(pos);
  if (!livres.length) return null;
  const meta = livres[0];
  return {
    meta,
    leitura: PLANO[meta - 1].leitura,
    faltam: livres.length,
    termina: doIndice(indice(mesAtual) + livres.length - 1),
  };
}

// Plano impresso: distribui as 18 metas entre o mês de início e o mês final (inclusive).
// 18 meses = uma meta por mês; menos meses juntam metas no mesmo mês; mais meses deixam folgas.
// A primeira meta cai no mês de início e a última no mês final.
export function distribuirPlano(inicio, fim) {
  const meses = indice(fim) - indice(inicio) + 1;
  if (meses < 1) throw new Error('O mês final precisa ser igual ou depois do mês de início.');
  return PLANO.map((item, i) => ({
    ...item,
    mes: doIndice(indice(inicio) + Math.round((i * (meses - 1)) / (PLANO.length - 1))),
  }));
}

export const somarMeses = (m, n) => doIndice(indice(m) + n);
