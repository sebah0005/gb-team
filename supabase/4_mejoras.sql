-- =====================================================================
-- GB Team · mejoras (v0.5)
-- Ejecútalo una vez en el SQL Editor, después de 1_esquema.sql y 2_socios.sql.
-- Añade: hilos en el chat, editar/borrar mensajes propios, comentarios
-- en ideas, fijados, socios pendientes visibles y límite del asistente.
-- Se puede volver a ejecutar sin romper nada.
-- =====================================================================

-- ---------- hilos y edición de mensajes ----------
alter table public.messages add column if not exists parent_id bigint references public.messages(id) on delete cascade;
alter table public.messages add column if not exists edited_at timestamptz;
create index if not exists messages_parent on public.messages (parent_id);

-- Solo el autor puede cambiar el texto o el archivo de su mensaje
-- (las reacciones las puede tocar cualquiera, vía toggle_reaction).
create or replace function public.gb_guard_message() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.body is distinct from old.body or new.file is distinct from old.file
      or new.sys is distinct from old.sys or new.channel is distinct from old.channel
      or new.who is distinct from old.who or new.parent_id is distinct from old.parent_id)
     and old.who is distinct from public.my_key() then
    raise exception 'Solo puedes editar tus propios mensajes';
  end if;
  return new;
end $$;
drop trigger if exists gb_guard_message on public.messages;
create trigger gb_guard_message before update on public.messages
  for each row execute function public.gb_guard_message();

-- ---------- comentarios en ideas ----------
create table if not exists public.idea_comments (
  id         bigint generated always as identity primary key,
  idea_id    bigint not null references public.ideas(id) on delete cascade,
  who        text not null default public.my_key(),
  body       text not null check (length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists idea_comments_idea on public.idea_comments (idea_id);
alter table public.idea_comments enable row level security;
drop policy if exists "socios leen" on public.idea_comments;
drop policy if exists "escribir propio" on public.idea_comments;
drop policy if exists "borrar propio" on public.idea_comments;
create policy "socios leen"     on public.idea_comments for select to authenticated using (public.is_member());
create policy "escribir propio" on public.idea_comments for insert to authenticated with check (public.is_member() and who = public.my_key());
create policy "borrar propio"   on public.idea_comments for delete to authenticated using (who = public.my_key());

-- ---------- fijados ----------
create table if not exists public.pins (
  id         bigint generated always as identity primary key,
  title      text not null check (length(title) between 1 and 80),
  detail     text not null default '',
  created_by text default public.my_key(),
  created_at timestamptz not null default now()
);
alter table public.pins enable row level security;
drop policy if exists "socios" on public.pins;
create policy "socios" on public.pins for all to authenticated using (public.is_member()) with check (public.is_member());

-- ---------- directorio: socios con cuenta y socios pendientes ----------
-- Devuelve nombre/iniciales/color de toda la lista (sin correos), para poder
-- asignar tareas a quien aún no se ha registrado.
create or replace function public.member_directory()
returns table (handle text, name text, ini text, hex text, registered boolean)
language sql stable security definer set search_path = '' as $$
  select a.handle, a.name, a.ini, a.hex,
         exists (select 1 from public.profiles p where p.handle = a.handle)
  from public.allowed_members a
  where public.is_member()
  order by a.handle
$$;

-- Los correos provisionales (@gbteam.invalid) nunca pueden registrarse.
create or replace function public.gb_check_signup() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if lower(new.email) like '%@gbteam.invalid'
     or not exists (select 1 from public.allowed_members where email = lower(new.email)) then
    raise exception 'GB Team: correo no autorizado';
  end if;
  return new;
end $$;
revoke all on function public.gb_check_signup() from public, anon, authenticated;

-- Jesús y el socio 4 quedan en la lista con un correo provisional.
-- Cuando tengas su correo real:
--   update public.allowed_members set email = 'su-correo@gmail.com' where handle = 'jes';
insert into public.allowed_members (email, handle, name, ini, hex) values
  ('pendiente-jes@gbteam.invalid', 'jes', 'Jesús',   'Je', '#cfcfd5'),
  ('pendiente-s4@gbteam.invalid',  's4',  'Socio 4', 'S4', '#74747d')
on conflict do nothing;

-- ---------- límite del asistente Claude (30 preguntas por socio y día) ----------
create table if not exists public.assistant_usage (
  who  text not null,
  day  date not null default current_date,
  n    int  not null default 0,
  primary key (who, day)
);
alter table public.assistant_usage enable row level security;   -- sin políticas: solo vía funciones
revoke all on public.assistant_usage from anon, authenticated;

create or replace function public.assistant_uses_today() returns int
language sql stable security definer set search_path = '' as $$
  select coalesce((select n from public.assistant_usage where who = public.my_key() and day = current_date), 0)
$$;

-- La usa la función del asistente: suma un uso o falla si ya van 30.
create or replace function public.assistant_take_use() returns int
language plpgsql security definer set search_path = '' as $$
declare k text := public.my_key(); v int;
begin
  if k is null then raise exception 'no eres socio'; end if;
  insert into public.assistant_usage (who, day, n) values (k, current_date, 1)
  on conflict (who, day) do update set n = public.assistant_usage.n + 1
  returning n into v;
  if v > 30 then raise exception 'límite diario alcanzado'; end if;
  return v;
end $$;

-- ---------- permisos ----------
grant select, insert, delete on public.idea_comments to authenticated;
grant select, insert, update, delete on public.pins to authenticated;
grant usage, select on all sequences in schema public to authenticated;
revoke all on function public.member_directory(), public.assistant_uses_today(), public.assistant_take_use() from public, anon;
grant execute on function public.member_directory(), public.assistant_uses_today(), public.assistant_take_use() to authenticated;

-- ---------- tiempo real ----------
do $$ begin
  alter publication supabase_realtime add table public.idea_comments;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.pins;
exception when duplicate_object then null; end $$;

-- Fijados iniciales (solo si no hay ninguno)
insert into public.pins (title, detail, created_by)
select * from (values
  ('Reparto 40/30/30', 'Acordado el 14 nov', null::text),
  ('Repositorio', 'github.com/sebah0005/gb-team', null::text)
) v where not exists (select 1 from public.pins);

select 'Mejoras v0.5 aplicadas' as resultado;
