-- Verificação do esquema (opcional). Rode no SQL Editor DEPOIS do 001_schema.sql.
-- Tudo roda dentro de uma transação desfeita no final: nada fica gravado.
-- Se terminar com "Success" (sem erro), está tudo certo. Qualquer falha interrompe com erro "FALHA: ...".

begin;

insert into public.admins values ('Teste-Verificacao@Exemplo.com') on conflict do nothing;

-- 1) Usuário que não é admin não vê nem grava nada
set local role authenticated;
set local request.jwt.claims = '{"email":"intruso@exemplo.com"}';
do $$
begin
  if (select count(*) from public.turmas) <> 0 then raise exception 'FALHA: intruso vê turmas'; end if;
  begin
    insert into public.turmas (nome) values ('X');
    raise exception 'FALHA: intruso conseguiu gravar';
  exception when insufficient_privilege then null;
  end;
  raise notice 'OK: RLS bloqueia quem não é admin';
end $$;

-- 2) Admin vê as turmas e usa as RPCs
set local request.jwt.claims = '{"email":"teste-verificacao@exemplo.com"}';
do $$
declare v_mes bigint; v_a bigint; v_b bigint; v_seg bigint;
begin
  if (select count(*) from public.turmas) < 2 then raise exception 'FALHA: admin não vê turmas'; end if;
  select id into v_seg from public.turmas where nome = 'Segunda Leitura';

  insert into public.participantes (nome, turma_id) values ('Teste A', v_seg) returning id into v_a;
  insert into public.participantes (nome, turma_id) values ('Teste B', v_seg) returning id into v_b;
  v_mes := public.salvar_mes(2099, 1, v_a, jsonb_build_array(
    jsonb_build_object('participante_id', v_a, 'reagiu', true),
    jsonb_build_object('participante_id', v_b, 'reagiu', false)));
  if (select count(*) from public.mes_participantes where mes_id = v_mes) <> 2 then raise exception 'FALHA: salvar_mes'; end if;

  perform public.fechar_mes(v_mes, jsonb_build_array(
    jsonb_build_object('participante_id', v_a, 'posicao', 1, 'status', 'ok'),
    jsonb_build_object('participante_id', v_b, 'posicao', 1, 'status', 'alerta')));
  if (select count(*) from public.metas where mes_id = v_mes) <> 2 then raise exception 'FALHA: fechar_mes'; end if;

  begin
    perform public.fechar_mes(v_mes, '[]');
    raise exception 'FALHA: fechou duas vezes';
  exception when others then
    if sqlerrm <> 'Mês já fechado' then raise; end if;
  end;

  begin
    perform public.salvar_mes(2098, 12, v_a, '[]');
    perform public.fechar_mes((select id from public.meses where ano = 2098 and mes = 12), '[]');
    raise exception 'FALHA: fechou mês anterior a um mês fechado';
  exception when others then
    if sqlerrm not like 'Já existe um mês posterior fechado%' then raise; end if;
  end;

  perform public.reabrir_mes(v_mes);
  if (select count(*) from public.metas where mes_id = v_mes) <> 0 then raise exception 'FALHA: reabrir_mes'; end if;

  begin
    perform public.importar_planilha('[]');
    raise exception 'FALHA: importou com participantes existentes';
  exception when others then
    if sqlerrm not like 'Já existem participantes%' then raise; end if;
  end;

  raise notice 'OK: RPCs fechar_mes, reabrir_mes e importar_planilha';
end $$;

rollback;
