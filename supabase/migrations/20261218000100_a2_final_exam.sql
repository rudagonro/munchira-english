-- 0100 (18-dic) · Examen final de A2 y paso a B1 (aditiva). Aplicada en Supabase el 18-dic con el OK del propietario.
--
-- 1. a2_final_exam_progress: un registro por alumno (mejor nota, última, intentos, aprobado). Solo se escribe
--    con submit_a2_final_exam; lo leen el alumno y el personal que puede verlo (can_view_student).
-- 2. submit_a2_final_exam(p_answers): califica en el servidor las 30 preguntas de content/a2/final-exam.json.
--    La clave (content/a2/final-exam-key.json) solo vive aquí: el navegador del alumno no la recibe. El revisor
--    la pide con staff_a2_final_exam_key() (solo admin o docente activos).
--    · Se abre con las Unidades 1–8 de A2 aprobadas y una inscripción A2 activa. El avance por unidades de A2
--      (tabla a2_unit_progress) llega con la migración que abre A2 a los alumnos; mientras esa tabla no exista,
--      el examen responde final_exam_locked a todos. El personal no lo presenta: lo revisa en /revisor sin guardar.
--    · 70% o más aprueba. Tras un intento no aprobado hay que esperar 15 minutos para repetirlo.
--    · Al aprobar: se guarda el aprobado, la inscripción A2 pasa a «completed» (con su historial intacto) y se
--      abre una inscripción B1 activa (o se reactiva una B1 en pausa). B1 sigue en preparación: el alumno ve su
--      lista de espera como cualquier nivel cerrado. (level_waitlist solo acepta la fuente a1_final_exam y esta
--      migración no la modifica.)
--    · Aprobado una vez, no se vuelve a calificar: devuelve el resultado guardado. Si después volvió a A2, lo
--      devuelve a B1 sin pedirle otra vez el examen.
--    · Una cuenta suspendida no lo presenta.
-- No modifica tablas, filas, funciones ni permisos existentes.

create table if not exists public.a2_final_exam_progress (
  user_id         uuid primary key references auth.users(id) on delete cascade,
  best_score      integer not null check (best_score between 0 and 100),
  last_score      integer not null check (last_score between 0 and 100),
  attempts        integer not null default 1 check (attempts >= 1),
  last_attempt_at timestamptz not null default now(),
  passed_at       timestamptz,
  updated_at      timestamptz not null default now()
);
revoke all on public.a2_final_exam_progress from anon, authenticated;
grant select on public.a2_final_exam_progress to authenticated;
grant all on public.a2_final_exam_progress to service_role;
alter table public.a2_final_exam_progress enable row level security;
drop policy if exists a2_final_exam_progress_select on public.a2_final_exam_progress;
create policy a2_final_exam_progress_select on public.a2_final_exam_progress for select to authenticated
  using ((select public.can_view_student(user_id)));

-- Igual que las demás tablas del alumno (migración 0400): una cuenta suspendida no lee ni escribe.
do $$
begin
  if to_regprocedure('public.is_active_user()') is not null then
    drop policy if exists a2_final_exam_progress_not_suspended on public.a2_final_exam_progress;
    create policy a2_final_exam_progress_not_suspended on public.a2_final_exam_progress as restrictive for all to authenticated
      using ((select public.is_active_user())) with check ((select public.is_active_user()));
  end if;
  if to_regprocedure('public.block_suspended_writes()') is not null then
    drop trigger if exists zz_block_suspended_writes on public.a2_final_exam_progress;
    create trigger zz_block_suspended_writes before insert or update or delete on public.a2_final_exam_progress
      for each row execute function public.block_suspended_writes();
  end if;
end;
$$;

-- Clave privada (nadie la ejecuta directamente).
create or replace function public.a2_final_exam_key()
returns jsonb
language sql
immutable
set search_path = ''
as $$ select '[1,2,1,0,1,0,3,0,3,2,3,2,1,2,1,0,1,0,3,0,3,2,3,2,1,2,1,0,1,0]'::jsonb $$;
revoke all on function public.a2_final_exam_key() from public, anon, authenticated;

-- Revisor: la clave para ver las respuestas y corregir sin guardar. Solo personal activo.
create or replace function public.staff_a2_final_exam_key()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.is_staff() or not public.is_active_user() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return public.a2_final_exam_key();
end;
$$;
revoke all on function public.staff_a2_final_exam_key() from public, anon;
grant execute on function public.staff_a2_final_exam_key() to authenticated;

-- Unidades 1–8 de A2 aprobadas (privada). 0 mientras no exista a2_unit_progress (llega al abrir A2).
create or replace function public.a2_final_exam_units_passed(p_uid uuid)
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_units integer;
begin
  if to_regclass('public.a2_unit_progress') is null then return 0; end if;
  execute 'select count(distinct unit_number)::integer from public.a2_unit_progress
            where user_id = $1 and unit_number between 1 and 8 and completed_at is not null'
    into v_units using p_uid;
  return coalesce(v_units, 0);
end;
$$;
revoke all on function public.a2_final_exam_units_passed(uuid) from public, anon, authenticated;

-- Paso a B1 (privada): A2 activa → completed (con su historial) y B1 activa (reactiva una en pausa o crea una).
-- Devuelve false si no había una inscripción A2 activa (ya está en B1).
create or replace function public.a2_final_exam_promote(p_uid uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_enrollment uuid;
  v_b1_cycle uuid;
  v_b1 uuid;
begin
  select e.id into v_enrollment
    from public.enrollments e join public.cycles c on c.id = e.cycle_id
   where e.user_id = p_uid and e.status = 'active' and c.cefr_level = 'A2'
   for update of e;
  if v_enrollment is null then return false; end if;
  select id into v_b1_cycle from public.cycles where cefr_level = 'B1';
  if v_b1_cycle is null then raise exception 'b1_cycle_missing' using errcode = 'P0002'; end if;
  update public.enrollments set status = 'completed', completed_at = now() where id = v_enrollment;
  update public.enrollments set status = 'active'
   where id = (select id from public.enrollments where user_id = p_uid and cycle_id = v_b1_cycle and status = 'paused'
                order by started_at desc limit 1)
  returning id into v_b1;
  if v_b1 is null then
    insert into public.enrollments(user_id, cycle_id, status) values (p_uid, v_b1_cycle, 'active');
  end if;
  return true;
end;
$$;
revoke all on function public.a2_final_exam_promote(uuid) from public, anon, authenticated;

create or replace function public.submit_a2_final_exam(p_answers jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_key jsonb := public.a2_final_exam_key();
  v_options integer := 4;
  v_pass integer := 70;
  v_cooldown interval := interval '15 minutes';
  v_count integer;
  v_answer jsonb;
  v_correct integer := 0;
  v_score integer;
  v_row public.a2_final_exam_progress%rowtype;
  v_has_a2 boolean;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not public.is_active_user() then raise exception 'account_suspended' using errcode = '42501'; end if;
  if public.is_staff() then raise exception 'staff_no_write' using errcode = '42501'; end if;

  -- Mismo bloqueo por alumno que save_diagnostic y el examen de A1: los envíos se atienden de uno en uno.
  perform pg_advisory_xact_lock(hashtext('nivelo:' || v_uid::text));

  select * into v_row from public.a2_final_exam_progress where user_id = v_uid for update;
  if v_row.passed_at is not null then
    -- Ya aprobó: no se recalifica. Si volvió a A2, vuelve a B1.
    perform public.a2_final_exam_promote(v_uid);
    return jsonb_build_object('score', v_row.last_score, 'best_score', v_row.best_score, 'passed', true, 'already_passed', true,
      'attempts', v_row.attempts, 'passed_at', v_row.passed_at, 'promoted_to', 'B1');
  end if;

  select exists (
    select 1 from public.enrollments e join public.cycles c on c.id = e.cycle_id
     where e.user_id = v_uid and e.status = 'active' and c.cefr_level = 'A2'
  ) into v_has_a2;
  if not v_has_a2 then raise exception 'no_active_a2_enrollment' using errcode = '22023'; end if;

  if public.a2_final_exam_units_passed(v_uid) < 8 then raise exception 'final_exam_locked' using errcode = '22023'; end if;

  if v_row.last_attempt_at is not null and v_row.last_attempt_at + v_cooldown > now() then
    raise exception 'final_exam_cooldown' using errcode = '22023', detail = (v_row.last_attempt_at + v_cooldown)::text;
  end if;

  v_count := jsonb_array_length(v_key);
  if p_answers is null or jsonb_typeof(p_answers) <> 'array' or jsonb_array_length(p_answers) <> v_count then
    raise exception 'invalid_answers' using errcode = '22023';
  end if;
  for i in 0..v_count - 1 loop
    v_answer := p_answers -> i;
    if jsonb_typeof(v_answer) <> 'number' or (v_answer #>> '{}') !~ '^[0-9]+$' then raise exception 'invalid_answers' using errcode = '22023'; end if;
    if (v_answer #>> '{}')::numeric >= v_options then raise exception 'invalid_answers' using errcode = '22023'; end if;
    if v_answer = v_key -> i then v_correct := v_correct + 1; end if;
  end loop;
  v_score := round(v_correct * 100.0 / v_count)::integer;

  insert into public.a2_final_exam_progress(user_id, best_score, last_score, attempts, last_attempt_at, passed_at)
  values (v_uid, v_score, v_score, 1, now(), case when v_score >= v_pass then now() end)
  on conflict (user_id) do update
    set best_score = greatest(public.a2_final_exam_progress.best_score, excluded.best_score),
        last_score = excluded.last_score,
        attempts = public.a2_final_exam_progress.attempts + 1,
        last_attempt_at = excluded.last_attempt_at,
        passed_at = coalesce(public.a2_final_exam_progress.passed_at, excluded.passed_at),
        updated_at = now()
  returning * into v_row;

  if v_score >= v_pass then perform public.a2_final_exam_promote(v_uid); end if;

  return jsonb_build_object(
    'score', v_score, 'correct', v_correct, 'total', v_count, 'passed', v_score >= v_pass, 'already_passed', false,
    'best_score', v_row.best_score, 'attempts', v_row.attempts, 'passed_at', v_row.passed_at,
    'next_attempt_at', case when v_score < v_pass then v_row.last_attempt_at + v_cooldown end,
    'promoted_to', case when v_score >= v_pass then 'B1' end);
end;
$$;
revoke all on function public.submit_a2_final_exam(jsonb) from public, anon;
grant execute on function public.submit_a2_final_exam(jsonb) to authenticated;
