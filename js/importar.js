// Leitura do CSV exportado da planilha antiga (Planilha1). Sem dependências.
import { TOTAL_METAS, contarOk } from './regras.js';

const OUTRAS = 'Outras Turmas';
const SEGUNDA = 'Segunda Leitura';
const STATUS = { X: 'ok', A: 'alerta', '!': 'critico' };

// Bytes do arquivo → texto. Tenta UTF-8; se não for válido (ex.: CSV salvo pelo Excel), usa Windows-1252.
export function decodificarCsv(bytes) {
  let texto;
  try {
    texto = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    texto = new TextDecoder('windows-1252').decode(bytes);
  }
  return texto.replace(/^﻿/, '');
}

function detectarSeparador(texto) {
  const primeira = texto.split(/\r?\n/, 1)[0];
  const contar = c => primeira.split(c).length - 1;
  return contar(';') > contar(',') ? ';' : ',';
}

export function parseCsv(texto) {
  const sep = detectarSeparador(texto);
  const linhas = [];
  let linha = [];
  let campo = '';
  let aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (aspas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') aspas = false;
      else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === sep) { linha.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && texto[i + 1] === '\n') i++;
      linha.push(campo); linhas.push(linha); linha = []; campo = '';
    } else campo += c;
  }
  if (campo !== '' || linha.length) { linha.push(campo); linhas.push(linha); }
  return linhas;
}

const normalizar = s => String(s).normalize('NFKD').replace(/[̀-ͯ]/g, '').toUpperCase();
const limparNome = s => String(s).replace(/\s+/g, ' ').trim();

export function interpretarPlanilha(linhas) {
  const dados = linhas.slice(1); // 1ª linha é cabeçalho, como no code.gs
  const colNome = dados.every(l => !String(l[0] ?? '').trim()) ? 1 : 0;
  const turmas = new Map();
  const avisos = [];
  const concluidos = []; // quem já completou as 18 metas não entra no sistema
  let atual = null;

  const turma = nome => {
    if (!turmas.has(nome)) turmas.set(nome, { nome, pessoas: [] });
    return turmas.get(nome);
  };

  for (const l of dados) {
    const nome = limparNome(l[colNome] ?? '');
    if (!nome) continue;
    const n = normalizar(nome);
    if (n.includes('LEITURA')) { atual = SEGUNDA; continue; }
    if (n.includes('TURMA')) { atual = OUTRAS; continue; }

    if (!atual) {
      atual = OUTRAS;
      avisos.push(`"${nome}" aparece antes de qualquer turma; foi colocado em ${OUTRAS}.`);
    }
    const metas = {};
    for (let pos = 1; pos <= TOTAL_METAS; pos++) {
      const valor = String(l[colNome + pos] ?? '').trim().toUpperCase();
      if (!valor) continue;
      if (STATUS[valor]) metas[pos] = STATUS[valor];
      else avisos.push(`Valor "${valor}" ignorado em "${nome}", meta ${pos}.`);
    }
    if (contarOk(metas) === TOTAL_METAS) { concluidos.push(nome); continue; }
    turma(atual).pessoas.push({ nome, metas });
  }

  const ordem = [OUTRAS, SEGUNDA];
  return {
    turmas: ordem.filter(n => turmas.get(n)?.pessoas.length).map(n => turmas.get(n)),
    avisos,
    concluidos,
  };
}
