import { test } from 'node:test';
import assert from 'node:assert/strict';
import { venceu, nomeVermelho, proximaColunaLivre, montarTabela, contarOk, TOTAL_METAS } from '../js/regras.js';

const p = (metas, extra = {}) => ({ id: 1, nome: 'A', turma_id: 2, ordem: 1, ativo: true, metas, ...extra });
const cheio = Object.fromEntries(Array.from({ length: 18 }, (_, i) => [i + 1, 'ok']));
const t2 = { id: 2, nome: 'Segunda Leitura', ordem: 2, min_metas: 2, agrupa_vencedores: true };
const t1 = { id: 1, nome: 'Outras Turmas', ordem: 1, min_metas: 0, agrupa_vencedores: false };

test('constantes e contagem', () => {
  assert.equal(TOTAL_METAS, 18);
  assert.equal(contarOk({ 1: 'ok', 2: 'alerta', 3: 'ok' }), 2);
});
test('venceu só com 18 ok', () => {
  assert.equal(venceu(p(cheio)), true);
  assert.equal(venceu(p({ ...cheio, 18: 'alerta' })), false);
});
test('nome vermelho por alerta/critico ou abaixo do mínimo', () => {
  assert.equal(nomeVermelho(p({ 1: 'ok', 2: 'ok' }), t2), false);
  assert.equal(nomeVermelho(p({ 1: 'ok' }), t2), true);
  assert.equal(nomeVermelho(p({ 1: 'ok', 2: 'ok', 3: 'critico' }), t2), true);
  assert.equal(nomeVermelho(p({}), t1), false);
});
test('próxima coluna livre pula buracos do começo', () => {
  assert.equal(proximaColunaLivre(p({ 1: 'ok', 2: 'alerta', 4: 'ok' })), 3);
  assert.equal(proximaColunaLivre(p({ ...cheio, 18: 'alerta' })), null);
});
test('montarTabela separa vencedores só na turma que agrupa', () => {
  const r = montarTabela([t2, t1], [
    p(cheio, { id: 1, turma_id: 2, nome: 'Celiana' }),
    p({ 1: 'ok' }, { id: 2, turma_id: 2, nome: 'Jair' }),
    p(cheio, { id: 3, turma_id: 1, nome: 'Alan' }),
    p({}, { id: 4, turma_id: 2, nome: 'Inativo', ativo: false }),
  ]);
  assert.deepEqual(r.map(g => g.turma.nome), ['Outras Turmas', 'Segunda Leitura']);
  assert.deepEqual(r[0].linhas.map(x => x.nome), ['Alan']);
  assert.deepEqual(r[0].vencedores, []);
  assert.deepEqual(r[1].linhas.map(x => x.nome), ['Jair']);
  assert.deepEqual(r[1].vencedores.map(x => x.nome), ['Celiana']);
});

test('vizinho para subir/descer na lista', async () => {
  const { vizinho } = await import('../js/regras.js');
  const lista = [{ id: 1 }, { id: 2 }, { id: 3 }];
  assert.equal(vizinho(lista, 2, -1).id, 1);
  assert.equal(vizinho(lista, 2, 1).id, 3);
  assert.equal(vizinho(lista, 1, -1), null);
  assert.equal(vizinho(lista, 3, 1), null);
});
