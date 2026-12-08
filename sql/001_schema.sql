-- Controle de Metas — Leitura Bíblica
-- Rode este arquivo inteiro uma vez no SQL Editor do Supabase.

-- ── Tabelas ─────────────────────────────────────────────────────────────
create table public.admins (
  email text primary key
);

create table public.turmas (
  id bigint generated always as identity primary key,
  nome text not null unique,
  ordem int not null default 0,
  min_metas int not null default 0 check (min_metas between 0 and 18),
  agrupa_vencedores boolean not null default false
);

create table public.participantes (
  id bigint generated always as identity primary key,
  nome text not null check (length(trim(nome)) > 0),
  turma_id bigint not null references public.turmas(id),
  ordem int not null default 0,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

create table public.meses (
  id bigint generated always as identity primary key,
  ano int not null,
  mes int not null check (mes between 1 and 12),
  remetente_id bigint references public.participantes(id) on delete set null,
  fechado boolean not null default false,
  fechado_em timestamptz,
  unique (ano, mes)
);

create table public.metas (
  participante_id bigint not null references public.participantes(id) on delete cascade,
  posicao int not null check (posicao between 1 and 18),
  status text not null check (status in ('ok', 'alerta', 'critico')),
  mes_id bigint references public.meses(id) on delete set null,
  primary key (participante_id, posicao)
);
create index metas_mes_idx on public.metas(mes_id);

create table public.mes_participantes (
  mes_id bigint not null references public.meses(id) on delete cascade,
  participante_id bigint not null references public.participantes(id) on delete cascade,
  reagiu boolean not null default false,
  primary key (mes_id, participante_id)
);

-- ── Acesso: só e-mails cadastrados em admins ────────────────────────────
create or replace function public.eh_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where lower(email) = lower(auth.jwt() ->> 'email'));
$$;

alter table public.admins enable row level security;
alter table public.turmas enable row level security;
alter table public.participantes enable row level security;
alter table public.meses enable row level security;
alter table public.metas enable row level security;
alter table public.mes_participantes enable row level security;

-- admins: o admin só consegue ler (gerenciado pelo SQL Editor).
create policy admins_leitura on public.admins for select to authenticated using (public.eh_admin());
create policy turmas_admin on public.turmas for all to authenticated using (public.eh_admin()) with check (public.eh_admin());
create policy participantes_admin on public.participantes for all to authenticated using (public.eh_admin()) with check (public.eh_admin());
create policy meses_admin on public.meses for all to authenticated using (public.eh_admin()) with check (public.eh_admin());
create policy metas_admin on public.metas for all to authenticated using (public.eh_admin()) with check (public.eh_admin());
create policy mes_participantes_admin on public.mes_participantes for all to authenticated using (public.eh_admin()) with check (public.eh_admin());

-- ── Fechar mês: grava as células e marca o mês como fechado ──────────────
create or replace function public.fechar_mes(p_mes_id bigint, p_celulas jsonb)
returns void
language plpgsql
set search_path = public
as $$
declare
  v_mes public.meses;
  c jsonb;
begin
  if not public.eh_admin() then raise exception 'Sem permissão'; end if;

  select * into v_mes from public.meses where id = p_mes_id for update;
  if not found then raise exception 'Mês não encontrado'; end if;
  if v_mes.fechado then raise exception 'Mês já fechado'; end if;
  if v_mes.ano * 12 + v_mes.mes < 2027 * 12 + 1 then
    raise exception 'Só pode fechar a partir de janeiro/2027';
  end if;
  if exists (select 1 from public.meses where fechado and ano * 12 + mes > v_mes.ano * 12 + v_mes.mes) then
    raise exception 'Já existe um mês posterior fechado; reabra-o antes de fechar este';
  end if;

  for c in select * from jsonb_array_elements(coalesce(p_celulas, '[]'::jsonb)) loop
    begin
      insert into public.metas (participante_id, posicao, status, mes_id)
      values ((c ->> 'participante_id')::bigint, (c ->> 'posicao')::int, c ->> 'status', p_mes_id);
    exception when unique_violation then
      raise exception 'A coluna % de um participante já está preenchida; recarregue a página', c ->> 'posicao';
    end;
  end loop;

  update public.meses set fechado = true, fechado_em = now() where id = p_mes_id;
end;
$$;

-- ── Salvar mês aberto: remetente e lista de quem reagiu, tudo de uma vez ──
-- p_itens: [{ "participante_id": 1, "reagiu": true }]
create or replace function public.salvar_mes(p_ano int, p_mes int, p_remetente_id bigint, p_itens jsonb)
returns bigint
language plpgsql
set search_path = public
as $$
declare
  v_id bigint;
  v_fechado boolean;
begin
  if not public.eh_admin() then raise exception 'Sem permissão'; end if;
  if p_ano * 12 + p_mes < 2027 * 12 + 1 then
    raise exception 'A contagem mensal começa em janeiro/2027';
  end if;

  insert into public.meses (ano, mes, remetente_id) values (p_ano, p_mes, p_remetente_id)
  on conflict (ano, mes) do nothing;
  select id, fechado into v_id, v_fechado from public.meses where ano = p_ano and mes = p_mes for update;
  if v_fechado then raise exception 'Este mês já está fechado. Reabra para editar.'; end if;

  update public.meses set remetente_id = p_remetente_id where id = v_id;
  delete from public.mes_participantes where mes_id = v_id;
  insert into public.mes_participantes (mes_id, participante_id, reagiu)
  select v_id, (i ->> 'participante_id')::bigint, coalesce((i ->> 'reagiu')::boolean, false)
  from jsonb_array_elements(coalesce(p_itens, '[]'::jsonb)) as i;

  return v_id;
end;
$$;

-- ── Reabrir mês: só o último fechado; desfaz o que ele gravou ───────────
create or replace function public.reabrir_mes(p_mes_id bigint)
returns void
language plpgsql
set search_path = public
as $$
declare
  v_mes public.meses;
begin
  if not public.eh_admin() then raise exception 'Sem permissão'; end if;

  select * into v_mes from public.meses where id = p_mes_id for update;
  if not found then raise exception 'Mês não encontrado'; end if;
  if not v_mes.fechado then raise exception 'Mês não está fechado'; end if;
  if exists (
    select 1 from public.meses
    where fechado and ano * 12 + mes > v_mes.ano * 12 + v_mes.mes
  ) then
    raise exception 'Só o último mês fechado pode ser reaberto';
  end if;

  delete from public.metas where mes_id = p_mes_id;
  update public.meses set fechado = false, fechado_em = null where id = p_mes_id;
end;
$$;

-- ── Importação inicial (uma vez) ────────────────────────────────────────
-- p_dados: [{ "nome": "Outras Turmas", "pessoas": [{ "nome": "...", "metas": { "1": "ok" } }] }]
create or replace function public.importar_planilha(p_dados jsonb)
returns void
language plpgsql
set search_path = public
as $$
declare
  t jsonb;
  p jsonb;
  m record;
  v_turma_id bigint;
  v_part_id bigint;
  v_ordem int := 0;
begin
  if not public.eh_admin() then raise exception 'Sem permissão'; end if;
  if exists (select 1 from public.participantes) then
    raise exception 'Já existem participantes; importação só pode ser feita uma vez';
  end if;

  for t in select * from jsonb_array_elements(p_dados) loop
    select id into v_turma_id from public.turmas where nome = t ->> 'nome';
    if v_turma_id is null then raise exception 'Turma "%" não existe', t ->> 'nome'; end if;

    for p in select * from jsonb_array_elements(t -> 'pessoas') loop
      v_ordem := v_ordem + 1;
      insert into public.participantes (nome, turma_id, ordem)
      values (p ->> 'nome', v_turma_id, v_ordem)
      returning id into v_part_id;

      for m in select key, value from jsonb_each_text(coalesce(p -> 'metas', '{}'::jsonb)) loop
        insert into public.metas (participante_id, posicao, status)
        values (v_part_id, m.key::int, m.value);
      end loop;
    end loop;
  end loop;
end;
$$;

revoke execute on function public.fechar_mes(bigint, jsonb) from anon, public;
revoke execute on function public.reabrir_mes(bigint) from anon, public;
revoke execute on function public.salvar_mes(int, int, bigint, jsonb) from anon, public;
revoke execute on function public.importar_planilha(jsonb) from anon, public;
grant execute on function public.fechar_mes(bigint, jsonb) to authenticated;
grant execute on function public.reabrir_mes(bigint) to authenticated;
grant execute on function public.salvar_mes(int, int, bigint, jsonb) to authenticated;
grant execute on function public.importar_planilha(jsonb) to authenticated;

-- Acesso às tabelas pela API só para quem está logado (as regras RLS acima limitam ao admin).
-- Explícito para funcionar mesmo com "Grant API access to new tables automatically" desligado.
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function public.eh_admin() to authenticated;

-- ── Turmas iniciais ─────────────────────────────────────────────────────
insert into public.turmas (nome, ordem, min_metas, agrupa_vencedores) values
  ('Outras Turmas', 1, 0, false),
  ('Segunda Leitura', 2, 2, true);
