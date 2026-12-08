import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PLANO, proximoMesAberto, previsao } from '../js/plano.js';

const verdes = n => Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, 'ok']));
const JAN27 = { ano: 2027, mes: 1 };

test('o plano tem 18 leituras, uma por meta', () => {
  assert.equal(PLANO.length, 18);
  assert.equal(PLANO[0].leitura, 'Gn. – Ex. 11');
  assert.equal(PLANO[17].leitura, 'Hb. – Ap.');
});

test('com 17 verdes: está na meta 18, falta 1 e termina no próprio mês', () => {
  const r = previsao({ metas: verdes(17) }, JAN27);
  assert.equal(r.meta, 18);
  assert.equal(r.leitura, 'Hb. – Ap.');
  assert.equal(r.faltam, 1);
  assert.deepEqual(r.termina, { ano: 2027, mes: 1 });
});

test('com 16 verdes faltam 2 (janeiro e fevereiro)', () => {
  const r = previsao({ metas: verdes(16) }, JAN27);
  assert.equal(r.meta, 17);
  assert.equal(r.faltam, 2);
  assert.deepEqual(r.termina, { ano: 2027, mes: 2 });
});

test('a previsão atravessa o ano', () => {
  const r = previsao({ metas: verdes(3) }, JAN27); // faltam 15 → março/2028
  assert.equal(r.meta, 4);
  assert.equal(r.leitura, 'Dt. 17 – Jz.');
  assert.deepEqual(r.termina, { ano: 2028, mes: 3 });
});

test('amarelo ocupa a coluna: não conta como mês a mais', () => {
  const r = previsao({ metas: { ...verdes(4), 5: 'alerta' } }, JAN27);
  assert.equal(r.meta, 6);
  assert.equal(r.faltam, 13);
});

test('sem coluna livre não há previsão', () => {
  assert.equal(previsao({ metas: verdes(18) }, JAN27), null);
});

test('próximo mês aberto: janeiro/2027 sem meses fechados, ou o mês seguinte ao último fechado', () => {
  assert.deepEqual(proximoMesAberto([]), JAN27);
  assert.deepEqual(proximoMesAberto([{ ano: 2027, mes: 2, fechado: false }]), JAN27);
  assert.deepEqual(proximoMesAberto([{ ano: 2027, mes: 12, fechado: true }, { ano: 2027, mes: 3, fechado: true }]), { ano: 2028, mes: 1 });
});
