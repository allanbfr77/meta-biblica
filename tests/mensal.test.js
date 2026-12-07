import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MES_INICIAL, mesPermitido, participantesPadrao, resumoMes, planoFechamento } from '../js/mensal.js';
import { venceu } from '../js/regras.js';

test('mês permitido só a partir de jan/2027', () => {
  assert.deepEqual(MES_INICIAL, { ano: 2027, mes: 1 });
  assert.equal(mesPermitido(2026, 12), false);
  assert.equal(mesPermitido(2027, 1), true);
  assert.equal(mesPermitido(2028, 3), true);
});
test('resumo bate com a planilha (remetente + 15 + 1 faltou = 17)', () => {
  const itens = Array.from({ length: 17 }, (_, i) => ({ participante: { id: i + 1, nome: `P${i + 1}` }, reagiu: i !== 16 }));
  itens[0].reagiu = false; // remetente sem marcação ainda conta como interação
  assert.deepEqual(resumoMes(itens, 1), { total: 17, interacoes: 16, faltam: 1, faltaram: ['P17'] });
});
test('plano grava ok/alerta na próxima coluna e ignora quem está cheio', () => {
  const cheio = Object.fromEntries(Array.from({ length: 18 }, (_, i) => [i + 1, i === 0 ? 'alerta' : 'ok']));
  const itens = [
    { participante: { id: 1, metas: { 1: 'ok' } }, reagiu: false },
    { participante: { id: 2, metas: { 1: 'ok', 2: 'ok' } }, reagiu: true },
    { participante: { id: 3, metas: {} }, reagiu: false },
    { participante: { id: 4, metas: cheio }, reagiu: true },
  ];
  assert.deepEqual(planoFechamento(itens, 1), [
    { participante_id: 1, posicao: 2, status: 'ok' },
    { participante_id: 2, posicao: 3, status: 'ok' },
    { participante_id: 3, posicao: 1, status: 'alerta' },
  ]);
});
test('fechar a 18ª ok faz a pessoa vencer', () => {
  const quase = Object.fromEntries(Array.from({ length: 17 }, (_, i) => [i + 1, 'ok']));
  const [cel] = planoFechamento([{ participante: { id: 9, metas: quase }, reagiu: true }], 1);
  assert.equal(venceu({ metas: { ...quase, [cel.posicao]: cel.status } }), true);
});
test('participantes padrão = ativos não vencidos', () => {
  const cheio18 = Object.fromEntries(Array.from({ length: 18 }, (_, i) => [i + 1, 'ok']));
  const r = participantesPadrao([
    { id: 1, ativo: true, metas: cheio18 },
    { id: 2, ativo: false, metas: {} },
    { id: 3, ativo: true, metas: { 1: 'ok' } },
  ]);
  assert.deepEqual(r.map(x => x.id), [3]);
});
