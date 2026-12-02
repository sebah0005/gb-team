-- =====================================================================
-- GB Team · avisos con la app cerrada (Web Push, v0.8)
-- Ejecútalo una vez en el SQL Editor, DESPUÉS de desplegar la función
-- "avisos-push" y de guardar sus secretos (ver README → Avisos push).
-- Se puede volver a ejecutar.
--
-- Cada dispositivo que activa los avisos guarda su suscripción en
-- push_subscriptions. Cuando se crea un mensaje, una idea o una tarea, o
-- cambia el responsable de una tarea, un disparador llama a la función
-- avisos-push, que decide a quién avisar y envía el aviso.
-- =====================================================================

create extension if not exists pg_net;

-- ---------- suscripciones (una por dispositivo) ----------
create table if not exists public.push_subscriptions (
  id         bigint generated always as identity primary key,
  who        text not null default public.my_key(),
  endpoint   text not null unique,
  p256dh     text not null,
  auth       text not null,
  kinds      text[] not null default '{mencion,asignada,idea,libre}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists push_subscriptions_who on public.push_subscriptions (who);
alter table public.push_subscriptions enable row level security;
drop policy if exists "cada uno las suyas" on public.push_subscriptions;
create policy "cada uno las suyas" on public.push_subscriptions for all to authenticated
  using (who = public.my_key()) with check (public.is_member() and who = public.my_key());
grant select, insert, update, delete on public.push_subscriptions to authenticated;

-- Guardar o actualizar la suscripción de este dispositivo
-- (si el dispositivo era de otro socio, pasa a ser del que la activa)
create or replace function public.push_save(p_endpoint text, p_p256dh text, p_auth text, p_kinds text[])
returns void language plpgsql security definer set search_path = '' as $$
declare k text := public.my_key();
begin
  if k is null then raise exception 'no eres socio'; end if;
  if p_endpoint !~ '^https://' then raise exception 'suscripción no válida'; end if;
  insert into public.push_subscriptions (who, endpoint, p256dh, auth, kinds)
  values (k, p_endpoint, p_p256dh, p_auth, coalesce(p_kinds, '{mencion,asignada,idea,libre}'))
  on conflict (endpoint) do update set who = k, p256dh = excluded.p256dh, auth = excluded.auth,
    kinds = excluded.kinds, updated_at = now();
end $$;
revoke all on function public.push_save(text, text, text, text[]) from public, anon;
grant execute on function public.push_save(text, text, text, text[]) to authenticated;

-- ---------- disparadores ----------
-- Envía a la función avisos-push lo que cambió (una llamada por operación,
-- aunque se inserten muchas filas a la vez).
create or replace function public.push_notify() returns trigger
language plpgsql security definer set search_path = '' as $$
declare filas jsonb; s text;
begin
  if tg_op = 'UPDATE' then
    -- en tareas solo interesa cuando cambia el responsable
    execute 'select coalesce(jsonb_agg(to_jsonb(n) || jsonb_build_object(''who_antes'', o.who)), ''[]'')
             from nuevas n join viejas o on o.id = n.id where n.who is distinct from o.who' into filas;
  else
    execute 'select coalesce(jsonb_agg(to_jsonb(n)), ''[]'') from nuevas n' into filas;
  end if;
  if jsonb_array_length(filas) = 0 then return null; end if;
  select decrypted_secret into s from vault.decrypted_secrets where name = 'gbteam_push_secret';
  if s is null then return null; end if;
  perform net.http_post(
    url     := 'https://jbwyjvtqttuxxahxqqgn.supabase.co/functions/v1/avisos-push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secreto', s),
    body    := jsonb_build_object('tabla', tg_table_name, 'op', tg_op, 'actor', public.my_key(), 'filas', filas),
    timeout_milliseconds := 30000
  );
  return null;
exception when others then
  -- un fallo al avisar nunca debe impedir guardar el mensaje, la idea o la tarea
  raise warning 'push_notify: %', sqlerrm;
  return null;
end $$;
revoke all on function public.push_notify() from public, anon, authenticated;

drop trigger if exists push_messages on public.messages;
create trigger push_messages after insert on public.messages
  referencing new table as nuevas for each statement execute function public.push_notify();

drop trigger if exists push_ideas on public.ideas;
create trigger push_ideas after insert on public.ideas
  referencing new table as nuevas for each statement execute function public.push_notify();

drop trigger if exists push_tasks_ins on public.tasks;
create trigger push_tasks_ins after insert on public.tasks
  referencing new table as nuevas for each statement execute function public.push_notify();

drop trigger if exists push_tasks_upd on public.tasks;
create trigger push_tasks_upd after update on public.tasks
  referencing old table as viejas new table as nuevas for each statement execute function public.push_notify();

select 'Avisos con la app cerrada listos (v0.8)' as resultado;
