import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buscarTodas } from '../js/paginar.js';

test('busca todas as páginas até vir uma incompleta', async () => {
  const dados = Array.from({ length: 2500 }, (_, i) => i);
  const pedidos = [];
  const todas = await buscarTodas(async (de, ate) => { pedidos.push([de, ate]); return dados.slice(de, ate + 1); }, 1000);
  assert.equal(todas.length, 2500);
  assert.deepEqual(pedidos, [[0, 999], [1000, 1999], [2000, 2999]]);
});
test('tabela vazia faz um pedido só', async () => {
  let n = 0;
  assert.deepEqual(await buscarTodas(async () => { n++; return []; }), []);
  assert.equal(n, 1);
});
