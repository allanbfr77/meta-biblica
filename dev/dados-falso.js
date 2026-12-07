// Substituto em memória de js/dados.js, só para pré-visualização local (dev/index.html).
// Mesmas funções e formatos; nada é gravado de verdade. Recarregar a página zera tudo.

export const configurado = true;
export const MSG_SEM_CONFIG = '';

const ok18 = n => Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, 'ok']));

const turmas = [
  { id: 1, nome: 'Outras Turmas', ordem: 1, min_metas: 0, agrupa_vencedores: false },
  { id: 2, nome: 'Segunda Leitura', ordem: 2, min_metas: 2, agrupa_vencedores: true },
];

const inicial = [
  [1, 'DAVI', 17], [1, 'LELÊ', 5], [1, 'RAQUEL MOREIRA', 4], [1, 'BRUNO', 8],
  [1, 'JULIANA COSTA', 6], [1, 'PRISCILA', 4], [1, 'SANDRA NUNES', 3], [1, 'RUTE MARIA', 6],
  [2, 'LARA SOFIA', 16], [2, 'GERALDA', 17], [2, 'ROSÂNGELA', 14], [2, 'BENEDITA', 17],
  [2, 'DÉCIO', 14], [2, 'CECÍLIA', 17], [2, 'NATANAEL', 17], [2, 'ODETE', 17], [2, 'JAIR', 15],
  ...['Pr. PAULO MENDES', 'Pra. RENATA MENDES', 'CAMILA DUARTE', 'TERESA', 'BEATRIZ', 'DÉBORA (DEDÉ)',
    'GLÓRIA', 'TOMÉ', 'PATRÍCIA LOPES', 'SIMONE BARROS', 'SÉRGIO PRADO', 'ANA LÚCIA', 'IVONE',
    'LÚCIA', 'KÁTIA', 'MÔNICA REIS', 'ROBERTO'].map(n => [2, n, 18]),
];

let proxId = 1;
const participantes = inicial.map(([turma_id, nome, n], i) => ({
  id: proxId++, nome, turma_id, ordem: i + 1, ativo: true, metas: ok18(n),
}));
const meses = [];
const mesParticipantes = [];
let proxMes = 1;
let sessao = null;
const ouvintes = [];

const espera = () => new Promise(r => setTimeout(r, 120));
const copia = x => JSON.parse(JSON.stringify(x));
const avisarSessao = () => ouvintes.forEach(cb => cb(sessao));

export async function entrar(email, senha) {
  await espera();
  if (senha !== 'admin') throw new Error('E-mail ou senha incorretos. (DEV: a senha é "admin")');
  sessao = { user: { email } };
  avisarSessao();
}
export async function sair() { sessao = null; avisarSessao(); }
export async function sessaoAtual() { return sessao; }
export function aoMudarSessao(cb) { ouvintes.push(cb); cb(sessao); }
export async function ehAdmin() { return true; }

export async function carregarBase() {
  await espera();
  return { turmas: copia(turmas), participantes: copia(participantes) };
}

export async function definirMeta(participanteId, posicao, status) {
  await espera();
  if (window.falharProximaGravacao) { window.falharProximaGravacao = false; throw new Error('Sua sessão expirou. Entre de novo.'); }
  const p = participantes.find(x => x.id === participanteId);
  if (status === null) delete p.metas[posicao]; else p.metas[posicao] = status;
}

export async function salvarTurma(t) {
  await espera();
  Object.assign(turmas.find(x => x.id === t.id), t);
}
export async function salvarParticipante(p) {
  await espera();
  if (p.id) Object.assign(participantes.find(x => x.id === p.id), p);
  else participantes.push({ ...p, id: proxId++, metas: {}, ativo: p.ativo ?? true });
}
export async function trocarOrdem(a, b) {
  await espera();
  const pa = participantes.find(x => x.id === a.id);
  const pb = participantes.find(x => x.id === b.id);
  [pa.ordem, pb.ordem] = [b.ordem, a.ordem];
}

export async function carregarMes(ano, mes) {
  await espera();
  // Teste: window.atrasoProximoMes = ms deixa a próxima resposta mais lenta.
  if (window.atrasoProximoMes) { const ms = window.atrasoProximoMes; window.atrasoProximoMes = 0; await new Promise(r => setTimeout(r, ms)); }
  const m = meses.find(x => x.ano === ano && x.mes === mes);
  if (!m) return { mes: null, itens: [] };
  return { mes: copia(m), itens: copia(mesParticipantes.filter(x => x.mes_id === m.id)) };
}
export async function listarMeses() {
  return copia([...meses].sort((a, b) => b.ano * 12 + b.mes - (a.ano * 12 + a.mes)));
}
export async function resumoDosMeses() { return copia(mesParticipantes); }

export async function salvarMes(ano, mes, remetenteId, itens) {
  await espera();
  let m = meses.find(x => x.ano === ano && x.mes === mes);
  if (m?.fechado) throw new Error('Este mês já está fechado. Reabra para editar.');
  if (!m) { m = { id: proxMes++, ano, mes, fechado: false }; meses.push(m); }
  m.remetente_id = remetenteId;
  for (let i = mesParticipantes.length - 1; i >= 0; i--) if (mesParticipantes[i].mes_id === m.id) mesParticipantes.splice(i, 1);
  itens.forEach(i => mesParticipantes.push({ mes_id: m.id, participante_id: i.participante_id, reagiu: i.reagiu }));
  return m.id;
}

export async function fecharMes(mesId, celulas) {
  await espera();
  const m = meses.find(x => x.id === mesId);
  if (m.fechado) throw new Error('Mês já fechado');
  for (const c of celulas) {
    const p = participantes.find(x => x.id === c.participante_id);
    if (p.metas[c.posicao]) throw new Error('A coluna já está preenchida; recarregue a página');
  }
  for (const c of celulas) {
    const p = participantes.find(x => x.id === c.participante_id);
    p.metas[c.posicao] = c.status;
    (p.origem ||= {})[c.posicao] = mesId;
  }
  m.fechado = true;
}

export async function reabrirMes(mesId) {
  await espera();
  const m = meses.find(x => x.id === mesId);
  if (meses.some(x => x.fechado && x.ano * 12 + x.mes > m.ano * 12 + m.mes)) throw new Error('Só o último mês fechado pode ser reaberto');
  for (const p of participantes) {
    for (const [pos, id] of Object.entries(p.origem || {})) {
      if (id === mesId) { delete p.metas[pos]; delete p.origem[pos]; }
    }
  }
  m.fechado = false;
}

export async function importarPlanilha() {
  await espera();
  throw new Error('Já existem participantes; importação só pode ser feita uma vez');
}
