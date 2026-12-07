import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv, interpretarPlanilha } from '../js/importar.js';

const pad = l => [...l, ...Array(18 - (l.length - 2)).fill('')];

test('csv com ; aspas e x minúsculo', () => {
  assert.deepEqual(parseCsv('a;"b; c";"d ""e"""\r\n1;2;3'), [['a', 'b; c', 'd "e"'], ['1', '2', '3']]);
});
test('csv com vírgula e linha final vazia', () => {
  assert.deepEqual(parseCsv('a,b\n1,"2,5"\n'), [['a', 'b'], ['1', '2,5']]);
});
test('interpreta turmas, metas e nomes como o code.gs', () => {
  const linhas = [
    ['', 'NOME', '1', '2'],
    ['', 'TURMA 1', '', ''],
    ['', '  Nana   Silva ', 'x', 'A'],
    ['', 'SEGUNDA LEITURA', '', ''],
    ['', 'Zéma', 'X', '!'],
    ['', 'Rose', 'X', '?'],
  ].map(pad);
  const r = interpretarPlanilha(linhas);
  assert.deepEqual(r.turmas.map(t => t.nome), ['Outras Turmas', 'Segunda Leitura']);
  assert.deepEqual(r.turmas[0].pessoas[0], { nome: 'Nana Silva', metas: { 1: 'ok', 2: 'alerta' } });
  assert.deepEqual(r.turmas[1].pessoas[0].metas, { 1: 'ok', 2: 'critico' });
  assert.deepEqual(r.turmas[1].pessoas[1].metas, { 1: 'ok' });
  assert.equal(r.avisos.length, 1);
});
test('nome na coluna A e pessoa antes de cabeçalho vai para Outras Turmas com aviso', () => {
  const linhas = [
    ['NOME', '1', '2'],
    ['Alex', 'X', ''],
    ['2ª Leitura', '', ''],
    ['Léo', '', ''],
  ].map(l => [...l, ...Array(19 - l.length).fill('')]);
  const r = interpretarPlanilha(linhas);
  assert.deepEqual(r.turmas.map(t => [t.nome, t.pessoas.map(p => p.nome)]), [
    ['Outras Turmas', ['Alex']],
    ['Segunda Leitura', ['Léo']],
  ]);
  assert.equal(r.avisos.length, 1);
});

test('arquivo em Windows-1252 (Excel) mantém os acentos', async () => {
  const { decodificarCsv } = await import('../js/importar.js');
  const bytes = Uint8Array.from([0x4c, 0xe9, 0x6f, 0x3b, 0x58]); // "Léo;X" em Windows-1252
  assert.equal(decodificarCsv(bytes), 'Léo;X');
  const utf8 = new TextEncoder().encode('﻿João;X');
  assert.equal(decodificarCsv(utf8), 'João;X');
});

test('quem já terminou (18 metas cumpridas) não é importado e vai para a lista de concluídos', () => {
  const cheia = Array(18).fill('X');
  const linhas = [
    ['', 'NOME', ...Array(18).fill('')],
    ['', '2ª LEITURA', ...Array(18).fill('')],
    ['', 'Celiana', ...cheia],
    ['', 'Jair', ...cheia.slice(0, 15), '', '', ''],
    ['', 'Rose', ...cheia],
  ];
  const r = interpretarPlanilha(linhas);
  assert.deepEqual(r.turmas.map(t => t.pessoas.map(p => p.nome)), [['Jair']]);
  assert.deepEqual(r.concluidos, ['Celiana', 'Rose']);
});
