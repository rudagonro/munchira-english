-- Buzón del alumno: preguntas y reportes de error, con respuestas del personal.
-- SOLO AGREGA: dos tablas y funciones nuevas. No cambia roles, autenticación, notas ni filas existentes.
-- RLS: cada alumno ve solo sus conversaciones; el personal (public.is_staff(): docente o admin) ve todas.
-- Todo se escribe por funciones: el alumno no puede cambiar el estado ni escribir en hilos ajenos.
-- NO APLICAR en producción sin el OK del propietario. Mientras no se aplique, el buzón muestra «pronto».
begin;

create table if not exists public.inbox_threads (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('duda', 'contenido', 'audio')),
  lesson_ref text not null check (char_length(btrim(lesson_ref)) between 1 and 120),
  subject text not null check (char_length(btrim(subject)) between 3 and 140),
  status text not null default 'sent' check (status in ('sent', 'answered')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  student_read_at timestamptz not null default now(),
  staff_read_at timestamptz
);
create index if not exists inbox_threads_student on public.inbox_threads (student_id, updated_at desc);
create index if not exists inbox_threads_status on public.inbox_threads (status, updated_at desc);

create table if not exists public.inbox_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.inbox_threads (id) on delete cascade,
  author_id uuid references auth.users (id) on delete set null,
  author_name text not null default '',
  from_staff boolean not null default false,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists inbox_messages_thread on public.inbox_messages (thread_id, created_at);

revoke all on public.inbox_threads, public.inbox_messages from public, anon, authenticated;
grant select on public.inbox_threads, public.inbox_messages to authenticated;
grant all on public.inbox_threads, public.inbox_messages to service_role;
alter table public.inbox_threads enable row level security;
alter table public.inbox_messages enable row level security;
drop policy if exists inbox_threads_read on public.inbox_threads;
create policy inbox_threads_read on public.inbox_threads for select to authenticated
  using (student_id = auth.uid() or public.is_staff());
drop policy if exists inbox_messages_read on public.inbox_messages;
create policy inbox_messages_read on public.inbox_messages for select to authenticated
  using (exists (select 1 from public.inbox_threads t where t.id = thread_id and (t.student_id = auth.uid() or public.is_staff())));

-- El alumno abre una conversación nueva (duda, error en contenido o error de audio).
create or replace function public.inbox_send(p_kind text, p_lesson_ref text, p_subject text, p_body text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_id uuid;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not public.is_active_user() then raise exception 'account_suspended' using errcode = '42501'; end if;
  if public.is_staff() then raise exception 'staff_no_write' using errcode = '42501'; end if;
  -- Freno contra abusos: hasta 20 conversaciones nuevas por día.
  if (select count(*) from public.inbox_threads where student_id = v_uid and created_at > now() - interval '1 day') >= 20 then
    raise exception 'inbox_rate_limited' using errcode = '54000';
  end if;
  insert into public.inbox_threads (student_id, kind, lesson_ref, subject)
  values (v_uid, p_kind, btrim(p_lesson_ref), btrim(p_subject)) returning id into v_id;
  insert into public.inbox_messages (thread_id, author_id, author_name, from_staff, body)
  values (v_id, v_uid, public.my_first_name(), false, btrim(p_body));
  return v_id;
end; $$;
revoke all on function public.inbox_send(text, text, text, text) from public, anon;
grant execute on function public.inbox_send(text, text, text, text) to authenticated;

-- Responder: el personal responde cualquier conversación (queda «Respondido»); el alumno, solo las suyas
-- (vuelve a «Enviado»).
create or replace function public.inbox_reply(p_thread uuid, p_body text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_staff boolean := public.is_staff(); v_owner uuid;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not public.is_active_user() then raise exception 'account_suspended' using errcode = '42501'; end if;
  select student_id into v_owner from public.inbox_threads where id = p_thread for update;
  if v_owner is null then raise exception 'thread_not_found' using errcode = 'P0002'; end if;
  if not v_staff and v_owner <> v_uid then raise exception 'thread_not_found' using errcode = 'P0002'; end if;
  if (select count(*) from public.inbox_messages where thread_id = p_thread) >= 200 then
    raise exception 'inbox_rate_limited' using errcode = '54000';
  end if;
  insert into public.inbox_messages (thread_id, author_id, author_name, from_staff, body)
  values (p_thread, v_uid, public.my_first_name(), v_staff, btrim(p_body));
  if v_staff then
    update public.inbox_threads set status = 'answered', updated_at = now(), staff_read_at = now() where id = p_thread;
  else
    update public.inbox_threads set status = 'sent', updated_at = now(), student_read_at = now() where id = p_thread;
  end if;
end; $$;
revoke all on function public.inbox_reply(uuid, text) from public, anon;
grant execute on function public.inbox_reply(uuid, text) to authenticated;

-- Marca una conversación como leída por quien la abre (alumno dueño o personal).
create or replace function public.inbox_mark_read(p_thread uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if public.is_staff() then
    update public.inbox_threads set staff_read_at = now() where id = p_thread;
  else
    update public.inbox_threads set student_read_at = now() where id = p_thread and student_id = v_uid;
  end if;
end; $$;
revoke all on function public.inbox_mark_read(uuid) from public, anon;
grant execute on function public.inbox_mark_read(uuid) to authenticated;

-- Lista para el personal, con el nombre del alumno (el docente no siempre puede leer todos los perfiles).
create or replace function public.staff_inbox_threads()
returns table (id uuid, student_id uuid, student_name text, kind text, lesson_ref text, subject text, status text,
               created_at timestamptz, updated_at timestamptz, staff_read_at timestamptz, messages integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.is_staff() then raise exception 'staff_only' using errcode = '42501'; end if;
  return query
    select t.id, t.student_id, coalesce(p.full_name, ''), t.kind, t.lesson_ref, t.subject, t.status,
           t.created_at, t.updated_at, t.staff_read_at,
           (select count(*)::integer from public.inbox_messages m where m.thread_id = t.id)
    from public.inbox_threads t left join public.profiles p on p.id = t.student_id
    order by (t.status = 'sent') desc, t.updated_at desc
    limit 300;
end; $$;
revoke all on function public.staff_inbox_threads() from public, anon;
grant execute on function public.staff_inbox_threads() to authenticated;

commit;
