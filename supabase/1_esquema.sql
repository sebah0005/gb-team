-- =====================================================================
-- GB Team · esquema de Supabase
-- Pégalo entero en Supabase → SQL Editor → New query → Run.
-- Se puede ejecutar una sola vez en un proyecto vacío.
-- =====================================================================

-- ---------- socios ----------
create table public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  handle     text unique not null check (handle ~ '^[a-z0-9]{1,12}$'),
  name       text not null,
  ini        text not null,
  hex        text not null default '#cfcfd5',
  status     text not null default 'online' check (status in ('online','away','off')),
  note       text not null default '',
  created_at timestamptz not null default now()
);

-- ¿El usuario conectado es socio? (security definer para que RLS no se llame a sí misma)
create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid())
$$;

-- Clave corta del socio conectado ('seb', 'jes'…)
create or replace function public.my_key() returns text
language sql stable security definer set search_path = '' as $$
  select handle from public.profiles where id = auth.uid()
$$;

-- ---------- proyectos ----------
create table public.projects (
  id         text primary key check (id ~ '^[a-z0-9]{1,24}$'),
  name       text not null,
  descr      text not null default '',
  status     text not null default 'pending' check (status in ('active','pending','archived')),
  owners     text[] not null default '{}',
  channels   text[] not null default '{chat}',
  phases     jsonb not null default '[]',
  folders    jsonb not null default '[]',
  ended_on   date,
  created_at timestamptz not null default now()
);

create table public.tasks (
  id         bigint generated always as identity primary key,
  title      text not null,
  project    text not null references public.projects(id) on delete cascade,
  phase      int  not null default 0,
  who        text not null default public.my_key(),
  col        text not null default 'todo' check (col in ('todo','doing','review','done')),
  prev_col   text,
  due_date   date,
  today      boolean not null default false,
  done_at    timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.notes (
  id         bigint generated always as identity primary key,
  project    text not null references public.projects(id) on delete cascade,
  title      text not null default 'Nota sin título',
  body       text not null default '',
  author     text not null default public.my_key(),
  hist       jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.decisions (
  id         bigint generated always as identity primary key,
  project    text not null references public.projects(id) on delete cascade,
  day        date not null default current_date,
  title      text not null,
  who_text   text not null default '',
  created_at timestamptz not null default now()
);

create table public.files (
  id         bigint generated always as identity primary key,
  project    text not null references public.projects(id) on delete cascade,
  folder     text not null default '',
  name       text not null,
  size       bigint not null default 0,
  path       text not null unique,
  who        text not null default public.my_key(),
  created_at timestamptz not null default now()
);

-- ---------- chat ----------
create table public.messages (
  id         bigint generated always as identity primary key,
  channel    text not null,
  who        text not null default public.my_key(),
  body       text not null default '',
  sys        text,
  file       jsonb,
  react      jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index messages_channel_created on public.messages (channel, created_at);

-- ---------- ideas, calendario, actividad ----------
create table public.ideas (
  id         bigint generated always as identity primary key,
  title      text not null,
  descr      text not null default '',
  author     text not null default public.my_key(),
  votes      text[] not null default '{}',
  tags       text[] not null default '{Nueva}',
  comments   int not null default 0,
  created_at timestamptz not null default now()
);

create table public.events (
  id         bigint generated always as identity primary key,
  day        date not null,
  hora       text not null default '',
  title      text not null,
  kind       text not null default 'meet' check (kind in ('meet','launch','due','late','other')),
  created_by text default public.my_key(),
  created_at timestamptz not null default now()
);

create table public.activity (
  id         bigint generated always as identity primary key,
  who        text not null default public.my_key(),
  body       text not null,
  created_at timestamptz not null default now()
);

-- ---------- updated_at automático ----------
create or replace function public.touch() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger tasks_touch before update on public.tasks for each row execute function public.touch();
create trigger notes_touch before update on public.notes for each row execute function public.touch();

-- ---------- votos y reacciones (atómicos, siempre a nombre de quien llama) ----------
create or replace function public.toggle_vote(p_id bigint) returns text[]
language plpgsql security invoker set search_path = '' as $$
declare k text := public.my_key(); v text[];
begin
  if k is null then raise exception 'no eres socio'; end if;
  update public.ideas
     set votes = case when k = any(votes) then array_remove(votes, k) else array_append(votes, k) end
   where id = p_id
  returning votes into v;
  return v;
end $$;

create or replace function public.toggle_reaction(p_id bigint, p_emoji text) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare k text := public.my_key(); r jsonb; cur jsonb;
begin
  if k is null then raise exception 'no eres socio'; end if;
  if length(p_emoji) > 8 then raise exception 'emoji no válido'; end if;
  select react into r from public.messages where id = p_id for update;
  if r is null then return null; end if;
  cur := coalesce(r -> p_emoji, '[]'::jsonb);
  if cur ? k then
    cur := coalesce((select jsonb_agg(x) from jsonb_array_elements_text(cur) x where x <> k), '[]'::jsonb);
  else
    cur := cur || to_jsonb(k);
  end if;
  if jsonb_array_length(cur) = 0 then r := r - p_emoji; else r := jsonb_set(r, array[p_emoji], cur); end if;
  update public.messages set react = r where id = p_id;
  return r;
end $$;

-- ---------- seguridad: solo los socios ven y tocan los datos ----------
alter table public.profiles  enable row level security;
alter table public.projects  enable row level security;
alter table public.tasks     enable row level security;
alter table public.notes     enable row level security;
alter table public.decisions enable row level security;
alter table public.files     enable row level security;
alter table public.messages  enable row level security;
alter table public.ideas     enable row level security;
alter table public.events    enable row level security;
alter table public.activity  enable row level security;

create policy "socios ven socios" on public.profiles for select to authenticated using (public.is_member());
create policy "cada uno edita su perfil" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy "socios" on public.projects  for all to authenticated using (public.is_member()) with check (public.is_member());
create policy "socios" on public.tasks     for all to authenticated using (public.is_member()) with check (public.is_member());
create policy "socios" on public.notes     for all to authenticated using (public.is_member()) with check (public.is_member());
create policy "socios" on public.decisions for all to authenticated using (public.is_member()) with check (public.is_member());
create policy "socios" on public.files     for all to authenticated using (public.is_member()) with check (public.is_member());
create policy "socios" on public.ideas     for all to authenticated using (public.is_member()) with check (public.is_member());
create policy "socios" on public.events    for all to authenticated using (public.is_member()) with check (public.is_member());

-- mensajes y actividad: solo se publican a nombre propio
create policy "socios leen"     on public.messages for select to authenticated using (public.is_member());
create policy "escribir propio" on public.messages for insert to authenticated with check (public.is_member() and who = public.my_key());
create policy "socios editan"   on public.messages for update to authenticated using (public.is_member()) with check (public.is_member());
create policy "borrar propio"   on public.messages for delete to authenticated using (who = public.my_key());

create policy "socios leen"     on public.activity for select to authenticated using (public.is_member());
create policy "escribir propio" on public.activity for insert to authenticated with check (public.is_member() and who = public.my_key());

-- permisos de la API: nada para visitantes anónimos
revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function public.is_member(), public.my_key(), public.toggle_vote(bigint), public.toggle_reaction(bigint, text) to authenticated;
-- del perfil propio solo se puede cambiar el estado y la nota
revoke insert, update, delete on public.profiles from authenticated;
grant update (status, note) on public.profiles to authenticated;

-- ---------- tiempo real ----------
alter publication supabase_realtime add table
  public.profiles, public.projects, public.tasks, public.notes, public.decisions,
  public.files, public.messages, public.ideas, public.events, public.activity;

-- ---------- archivos (Storage) ----------
insert into storage.buckets (id, name, public, file_size_limit)
values ('archivos', 'archivos', false, 52428800)   -- 50 MB por archivo (límite del plan gratis)
on conflict (id) do nothing;

create policy "socios leen archivos"   on storage.objects for select to authenticated using (bucket_id = 'archivos' and public.is_member());
create policy "socios suben archivos"  on storage.objects for insert to authenticated with check (bucket_id = 'archivos' and public.is_member());
create policy "socios editan archivos" on storage.objects for update to authenticated using (bucket_id = 'archivos' and public.is_member());
create policy "socios borran archivos" on storage.objects for delete to authenticated using (bucket_id = 'archivos' and public.is_member());
