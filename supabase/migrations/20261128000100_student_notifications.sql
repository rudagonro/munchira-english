-- Avisos en la app (campana del panel) y repaso acumulado antes de cada unidad nueva.
-- SOLO AGREGA: tres tablas nuevas y funciones nuevas. No modifica tablas, filas, roles, notas ni
-- permisos existentes. Todo es dentro de la app: no envía correos, push ni mensajes externos.
-- NO APLICAR en producción sin el OK del propietario. Mientras no se aplique, la app oculta la campana.
--
-- Reglas (se calculan al abrir la app; no hay cron):
--  · Pausa: día 1 sin estudiar, nada; días 2, 4 y 7, un aviso cada uno; como mucho 1 aviso de pausa por día.
--    El alumno puede silenciarlos. Al volver a estudiar después de un aviso, un solo «bienvenido de nuevo».
--  · Repaso acumulado: si aprobó la Unidad N un día anterior y aún no empezó la N+1, un aviso
--    «Oye, repasa lo visto ayer» con un repaso de las Unidades 0..N (una vez por unidad).
--  · Novedades (unidad nueva, correcciones, audio nuevo): las publica el personal (is_staff()).
begin;

-- Día calendario en Colombia (UTC-5 todo el año, sin horario de verano).
create or replace function public.munchira_day(p_ts timestamptz)
returns date language sql immutable set search_path = '' as $$
  select ((p_ts at time zone 'UTC') - interval '5 hours')::date
$$;
revoke all on function public.munchira_day(timestamptz) from public, anon;
grant execute on function public.munchira_day(timestamptz) to authenticated, service_role;

-- --------------------------------------------------------------- preferencias y estado
create table if not exists public.notification_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  mute_pause boolean not null default false,
  pause_anchor timestamptz,
  pause_stage smallint not null default 0 check (pause_stage in (0, 2, 4, 7)),
  review_done_unit smallint check (review_done_unit between 0 and 8),
  announcements_seen_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
revoke all on public.notification_settings from public, anon, authenticated;
grant select on public.notification_settings to authenticated;
grant all on public.notification_settings to service_role;
alter table public.notification_settings enable row level security;
drop policy if exists notification_settings_owner on public.notification_settings;
create policy notification_settings_owner on public.notification_settings for select to authenticated using (user_id = auth.uid());

-- --------------------------------------------------------------- avisos personales
create table if not exists public.student_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('pause', 'welcome', 'review')),
  stage smallint not null default 0,
  body text not null check (char_length(body) between 1 and 600),
  link_path text check (link_path is null or link_path ~ '^/[A-Za-z0-9/_?=&.-]*$'),
  created_on date not null,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create unique index if not exists student_notifications_pause_per_day on public.student_notifications (user_id, created_on) where kind = 'pause';
create unique index if not exists student_notifications_review_per_unit on public.student_notifications (user_id, stage) where kind = 'review';
create index if not exists student_notifications_user on public.student_notifications (user_id, created_at desc);
revoke all on public.student_notifications from public, anon, authenticated;
grant select on public.student_notifications to authenticated;
grant all on public.student_notifications to service_role;
alter table public.student_notifications enable row level security;
drop policy if exists student_notifications_owner on public.student_notifications;
create policy student_notifications_owner on public.student_notifications for select to authenticated using (user_id = auth.uid());

-- --------------------------------------------------------------- novedades del curso
create table if not exists public.content_announcements (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('unit', 'correction', 'audio')),
  title text not null check (char_length(btrim(title)) between 3 and 140),
  body text not null default '' check (char_length(body) <= 600),
  link_path text check (link_path is null or link_path ~ '^/[A-Za-z0-9/_?=&.-]*$'),
  published_at timestamptz not null default now(),
  retracted_at timestamptz,
  created_by uuid references auth.users (id) on delete set null
);
create index if not exists content_announcements_published on public.content_announcements (published_at desc);
revoke all on public.content_announcements from public, anon, authenticated;
grant select on public.content_announcements to authenticated;
grant all on public.content_announcements to service_role;
alter table public.content_announcements enable row level security;
drop policy if exists content_announcements_read on public.content_announcements;
create policy content_announcements_read on public.content_announcements for select to authenticated
  using (retracted_at is null or public.is_staff());

-- --------------------------------------------------------------- funciones
-- Primer nombre del perfil del usuario actual (para el saludo).
create or replace function public.my_first_name()
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(split_part(btrim(p.full_name), ' ', 1), ''), '')
  from public.profiles p where p.id = auth.uid()
$$;
revoke all on function public.my_first_name() from public, anon;
grant execute on function public.my_first_name() to authenticated;

-- Calcula y guarda los avisos que tocan hoy. El personal y las cuentas suspendidas no generan nada.
create or replace function public.refresh_my_notifications()
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_today date := public.munchira_day(now());
  v_last timestamptz;
  v_days integer;
  v_stage smallint;
  v_name text;
  v_hi text;
  v_set public.notification_settings%rowtype;
  v_unit integer;
  v_done timestamptz;
  v_scope text;
  v_next text;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if public.is_staff() or not public.is_active_user() then return; end if;

  insert into public.notification_settings (user_id) values (v_uid) on conflict (user_id) do nothing;
  select * into v_set from public.notification_settings where user_id = v_uid for update;
  v_name := public.my_first_name();
  v_hi := case when v_name = '' then 'Hola' else 'Hola ' || v_name end;

  -- Última vez que estudió algo (unidades, borradores de unidad, repaso de palabras).
  select greatest(
    (select max(greatest(updated_at, completed_at)) from public.a1_unit0_progress where user_id = v_uid),
    (select max(greatest(updated_at, completed_at)) from public.a1_unit_progress where user_id = v_uid),
    (select max(updated_at) from public.a1_learning_drafts where user_id = v_uid),
    (select max(last_reviewed_at) from public.a1_word_progress where user_id = v_uid)
  ) into v_last;

  if v_last is not null then
    v_days := v_today - public.munchira_day(v_last);
    v_stage := case when v_days >= 7 then 7 when v_days >= 4 then 4 when v_days >= 2 then 2 else 0 end;
    if v_stage = 0 then
      -- Volvió a estudiar después de un aviso de pausa: un solo «bienvenido de nuevo».
      if v_set.pause_stage > 0 then
        insert into public.student_notifications (user_id, kind, stage, body, link_path, created_on)
        values (v_uid, 'welcome', 0,
          '¡Qué bueno verte de nuevo' || case when v_name = '' then '' else ', ' || v_name end || '! Seguimos donde lo dejaste. Un poco cada día cuenta más que mucho de vez en cuando.',
          '/app', v_today);
        update public.notification_settings set pause_stage = 0, pause_anchor = null, updated_at = now() where user_id = v_uid;
      end if;
    else
      if v_set.pause_anchor is distinct from v_last then v_set.pause_stage := 0; end if;
      -- Como mucho un aviso de pausa por día: si hoy ya hubo uno, el siguiente espera a mañana.
      if v_stage > v_set.pause_stage and not exists (
        select 1 from public.student_notifications n where n.user_id = v_uid and n.kind = 'pause' and n.created_on = v_today
      ) then
        update public.notification_settings set pause_stage = v_stage, pause_anchor = v_last, updated_at = now() where user_id = v_uid;
        if not v_set.mute_pause then
          insert into public.student_notifications (user_id, kind, stage, body, link_path, created_on)
          values (v_uid, 'pause', v_stage,
            case v_stage
              when 2 then v_hi || ', hemos notado que has estado estudiando pero tu avance se pausó. Te recomendamos no demorar tanto para mantener la fluidez.'
              when 4 then v_hi || ', hace unos días que no entras. Un ratito hoy te ayuda a no olvidar lo que ya aprendiste. Te esperamos.'
              else v_hi || ', te extrañamos. El inglés se mantiene con un poco cada día. Cuando quieras, seguimos justo donde lo dejaste. Ánimo, tú puedes.'
            end,
            '/cycle', v_today);
        end if;
      end if;
    end if;
  end if;

  -- Repaso acumulado: última unidad aprobada (0..8) en un día anterior y la siguiente sin empezar.
  select u.unit_number, u.completed_at into v_unit, v_done from (
    select 0 as unit_number, completed_at from public.a1_unit0_progress where user_id = v_uid and completed_at is not null
    union all
    select unit_number, completed_at from public.a1_unit_progress where user_id = v_uid and completed_at is not null
  ) u order by u.unit_number desc limit 1;

  if v_unit is not null and public.munchira_day(v_done) < v_today
     and (v_set.review_done_unit is null or v_set.review_done_unit < v_unit)
     and not exists (select 1 from public.a1_learning_drafts d where d.user_id = v_uid and d.lesson_key = 'unit:' || (v_unit + 1))
     and not exists (select 1 from public.a1_unit_progress p where p.user_id = v_uid and p.unit_number = v_unit + 1) then
    v_scope := case when v_unit = 0 then 'la Unidad 0' else 'las Unidades 0 a ' || v_unit end;
    v_next := case when v_unit >= 8 then 'el examen final de A1' else 'la Unidad ' || (v_unit + 1) end;
    insert into public.student_notifications (user_id, kind, stage, body, link_path, created_on)
    values (v_uid, 'review', v_unit,
      'Oye' || case when v_name = '' then '' else ', ' || v_name end
        || case when public.munchira_day(v_done) = v_today - 1 then ', repasa lo visto ayer. ' else ', repasa lo que ya viste. ' end
        || 'Son unas pocas palabras de ' || v_scope || ' antes de empezar ' || v_next || '.',
      '/repaso-acumulado', v_today)
    on conflict do nothing;
  end if;
end; $$;
revoke all on function public.refresh_my_notifications() from public, anon;
grant execute on function public.refresh_my_notifications() to authenticated;

-- Marca como leídos los avisos dados (o todos, y también las novedades, si p_ids es null).
create or replace function public.mark_my_notifications_read(p_ids uuid[] default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if public.is_staff() then return; end if;
  update public.student_notifications set read_at = now()
   where user_id = v_uid and read_at is null and (p_ids is null or id = any (p_ids));
  if p_ids is null then
    insert into public.notification_settings (user_id) values (v_uid) on conflict (user_id) do nothing;
    update public.notification_settings set announcements_seen_at = now(), updated_at = now() where user_id = v_uid;
  end if;
end; $$;
revoke all on function public.mark_my_notifications_read(uuid[]) from public, anon;
grant execute on function public.mark_my_notifications_read(uuid[]) to authenticated;

-- El alumno silencia (o vuelve a activar) los avisos de pausa.
create or replace function public.set_pause_notifications_muted(p_muted boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if public.is_staff() then return; end if;
  insert into public.notification_settings (user_id, mute_pause) values (v_uid, coalesce(p_muted, false))
  on conflict (user_id) do update set mute_pause = excluded.mute_pause, updated_at = now();
end; $$;
revoke all on function public.set_pause_notifications_muted(boolean) from public, anon;
grant execute on function public.set_pause_notifications_muted(boolean) to authenticated;

-- Terminó el repaso acumulado de las Unidades 0..p_unit: no se vuelve a pedir para esa unidad.
create or replace function public.complete_cumulative_review(p_unit integer)
returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if p_unit is null or p_unit < 0 or p_unit > 8 then raise exception 'invalid_unit' using errcode = '22023'; end if;
  if public.is_staff() then return; end if;
  insert into public.notification_settings (user_id, review_done_unit) values (v_uid, p_unit)
  on conflict (user_id) do update
    set review_done_unit = greatest(coalesce(public.notification_settings.review_done_unit, -1), excluded.review_done_unit)::smallint, updated_at = now();
  update public.student_notifications set read_at = coalesce(read_at, now())
   where user_id = v_uid and kind = 'review' and stage <= p_unit;
end; $$;
revoke all on function public.complete_cumulative_review(integer) from public, anon;
grant execute on function public.complete_cumulative_review(integer) to authenticated;

-- El personal publica una novedad (unidad nueva, corrección o audio nuevo) para todos los alumnos.
create or replace function public.publish_content_announcement(p_kind text, p_title text, p_body text default '', p_link text default null)
returns public.content_announcements language plpgsql security definer set search_path = '' as $$
declare v_row public.content_announcements%rowtype;
begin
  if auth.uid() is null or not public.is_staff() or not public.is_active_user() then
    raise exception 'staff_only' using errcode = '42501';
  end if;
  insert into public.content_announcements (kind, title, body, link_path, created_by)
  values (p_kind, btrim(p_title), coalesce(btrim(p_body), ''), nullif(btrim(coalesce(p_link, '')), ''), auth.uid())
  returning * into v_row;
  return v_row;
end; $$;
revoke all on function public.publish_content_announcement(text, text, text, text) from public, anon;
grant execute on function public.publish_content_announcement(text, text, text, text) to authenticated;

create or replace function public.retract_content_announcement(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.is_staff() or not public.is_active_user() then
    raise exception 'staff_only' using errcode = '42501';
  end if;
  update public.content_announcements set retracted_at = coalesce(retracted_at, now()) where id = p_id;
end; $$;
revoke all on function public.retract_content_announcement(uuid) from public, anon;
grant execute on function public.retract_content_announcement(uuid) to authenticated;

commit;
