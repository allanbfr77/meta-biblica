// Todo acesso ao Supabase passa por aqui. Erros viram Error com mensagem em português.
import { supabase, configurado } from './supabase.js';

export { configurado };
export const MSG_SEM_CONFIG = 'O site ainda não foi configurado: preencha SUPABASE_URL e SUPABASE_ANON_KEY em js/config.js.';

function traduzir(erro) {
  const msg = erro?.message || String(erro);
  if (/Invalid login credentials/i.test(msg)) return 'E-mail ou senha incorretos.';
  if (/JWT|not authenticated|session/i.test(msg)) return 'Sua sessão expirou. Entre de novo.';
  if (/row-level security|permission denied|Sem permissão/i.test(msg)) return 'Sem permissão para esta ação.';
  if (/Failed to fetch|NetworkError/i.test(msg)) return 'Sem conexão com o servidor. Tente de novo.';
  return msg;
}

async function q(promessa) {
  const { data, error } = await promessa;
  if (error) throw new Error(traduzir(error));
  return data;
}

// ── Sessão ──────────────────────────────────────────────────────────────
export async function entrar(email, senha) {
  if (!configurado) throw new Error(MSG_SEM_CONFIG);
  await q(supabase.auth.signInWithPassword({ email, password: senha }));
}

export async function sair() {
  await q(supabase.auth.signOut());
}

export async function sessaoAtual() {
  const { session } = await q(supabase.auth.getSession());
  return session;
}

export function aoMudarSessao(cb) {
  if (!configurado) { cb(null); return; }
  supabase.auth.onAuthStateChange((_evento, sessao) => cb(sessao));
}

export async function ehAdmin() {
  const linhas = await q(supabase.from('admins').select('email').limit(1));
  return linhas.length > 0;
}

// ── Tabela ──────────────────────────────────────────────────────────────
export async function carregarBase() {
  const [turmas, participantes, metas] = await Promise.all([
    q(supabase.from('turmas').select('*').order('ordem')),
    q(supabase.from('participantes').select('*').order('ordem')),
    q(supabase.from('metas').select('participante_id, posicao, status')),
  ]);
  const porPessoa = new Map(participantes.map(p => [p.id, { ...p, metas: {} }]));
  for (const m of metas) {
    const p = porPessoa.get(m.participante_id);
    if (p) p.metas[m.posicao] = m.status;
  }
  return { turmas, participantes: [...porPessoa.values()] };
}

export async function definirMeta(participanteId, posicao, status) {
  if (status === null) {
    await q(supabase.from('metas').delete().match({ participante_id: participanteId, posicao }));
  } else {
    await q(supabase.from('metas').upsert({ participante_id: participanteId, posicao, status }));
  }
}

// ── Pessoas e turmas ────────────────────────────────────────────────────
export async function salvarTurma({ id, nome, ordem, min_metas, agrupa_vencedores }) {
  await q(supabase.from('turmas').update({ nome, ordem, min_metas, agrupa_vencedores }).eq('id', id));
}

export async function salvarParticipante({ id, nome, turma_id, ordem, ativo }) {
  const linha = { nome, turma_id, ordem, ativo };
  if (id) await q(supabase.from('participantes').update(linha).eq('id', id));
  else await q(supabase.from('participantes').insert(linha));
}

export async function reordenar(ids) {
  for (let i = 0; i < ids.length; i++) {
    await q(supabase.from('participantes').update({ ordem: i + 1 }).eq('id', ids[i]));
  }
}

// ── Mês ─────────────────────────────────────────────────────────────────
export async function carregarMes(ano, mes) {
  const linha = await q(supabase.from('meses').select('*').match({ ano, mes }).maybeSingle());
  if (!linha) return { mes: null, itens: [] };
  const itens = await q(supabase.from('mes_participantes')
    .select('participante_id, reagiu').eq('mes_id', linha.id));
  return { mes: linha, itens };
}

export async function listarMeses() {
  return q(supabase.from('meses').select('id, ano, mes, fechado, remetente_id')
    .order('ano', { ascending: false }).order('mes', { ascending: false }));
}

export async function resumoDosMeses() {
  return q(supabase.from('mes_participantes').select('mes_id, participante_id, reagiu'));
}

// itens: [{ participante_id, reagiu }]
export async function salvarMes(ano, mes, remetenteId, itens) {
  const existente = await q(supabase.from('meses').select('id, fechado').match({ ano, mes }).maybeSingle());
  if (existente?.fechado) throw new Error('Este mês já está fechado. Reabra para editar.');
  const { id } = await q(supabase.from('meses')
    .upsert({ ano, mes, remetente_id: remetenteId }, { onConflict: 'ano,mes' })
    .select('id').single());
  await q(supabase.from('mes_participantes').delete().eq('mes_id', id));
  if (itens.length) {
    await q(supabase.from('mes_participantes')
      .insert(itens.map(i => ({ mes_id: id, participante_id: i.participante_id, reagiu: i.reagiu }))));
  }
  return id;
}

export async function fecharMes(mesId, celulas) {
  await q(supabase.rpc('fechar_mes', { p_mes_id: mesId, p_celulas: celulas }));
}

export async function reabrirMes(mesId) {
  await q(supabase.rpc('reabrir_mes', { p_mes_id: mesId }));
}

export async function importarPlanilha(turmas) {
  await q(supabase.rpc('importar_planilha', { p_dados: turmas }));
}
