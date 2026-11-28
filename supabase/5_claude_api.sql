-- =====================================================================
-- GB Team · conexión con el Claude de cada socio (v0.6)
-- Ejecútalo una vez en el SQL Editor (después de 4_mejoras.sql).
--
-- Cada socio crea en Ajustes una "clave de GB Team". Su Claude la usa para:
--   · gb_api_state(p_token)            → leer proyectos, tareas, ideas y fechas
--   · gb_api_update(p_token, p_update) → subir el informe de la sesión:
--       marcar tareas, crear tareas, ideas, decisiones, eventos y una nota.
-- Los porcentajes se recalculan solos a partir de las tareas en "Hecho".
-- La clave se guarda cifrada (solo su huella SHA-256) y se puede anular.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------- claves personales ----------
create table if not exists public.api_tokens (
  id           bigint generated always as identity primary key,
  who          text not null,
  label        text not null default 'Claude',
  token_hash   text not null unique,
  hint         text not null,
  created_at   timestamptz not null default now(),
  last_used_at timestamptz
);
alter table public.api_tokens enable row level security;
drop policy if exists "ver las mías" on public.api_tokens;
drop policy if exists "anular las mías" on public.api_tokens;
create policy "ver las mías"    on public.api_tokens for select to authenticated using (who = public.my_key());
create policy "anular las mías" on public.api_tokens for delete to authenticated using (who = public.my_key());
revoke all on public.api_tokens from anon, authenticated;
grant select, delete on public.api_tokens to authenticated;

-- ---------- informes de sesión ----------
create table if not exists public.sessions (
  id         bigint generated always as identity primary key,
  project    text references public.projects(id) on delete set null,
  who        text not null,
  summary    text not null,
  hours      numeric(5,2),
  details    jsonb not null default '{}',
  source     text not null default 'claude',
  created_at timestamptz not null default now()
);
create index if not exists sessions_project on public.sessions (project, created_at desc);
alter table public.sessions enable row level security;
drop policy if exists "socios leen" on public.sessions;
drop policy if exists "borrar propio" on public.sessions;
create policy "socios leen"   on public.sessions for select to authenticated using (public.is_member());
create policy "borrar propio" on public.sessions for delete to authenticated using (who = public.my_key());
revoke all on public.sessions from anon, authenticated;
grant select, delete on public.sessions to authenticated;

do $$ begin
  alter publication supabase_realtime add table public.sessions;
exception when duplicate_object then null; end $$;

-- ---------- ayudantes ----------
create or replace function public.gb_col(s text) returns text
language sql immutable set search_path = '' as $$
  select case lower(trim(coalesce(s,'')))
    when 'todo' then 'todo' when 'por hacer' then 'todo' when 'pendiente' then 'todo'
    when 'doing' then 'doing' when 'en progreso' then 'doing' when 'en curso' then 'doing' when 'haciendo' then 'doing'
    when 'review' then 'review' when 'en revisión' then 'review' when 'en revision' then 'review' when 'revisar' then 'review'
    when 'done' then 'done' when 'hecho' then 'done' when 'hecha' then 'done' when 'terminada' then 'done'
    when 'terminado' then 'done' when 'lista' then 'done' when 'listo' then 'done'
    else null end
$$;

create or replace function public.gb_proj(v text) returns text
language sql volatile security definer set search_path = '' as $$
  select id from public.projects
  where status <> 'archived' and v is not null and trim(v) <> ''
    and (id = lower(trim(v)) or lower(name) = lower(trim(v)) or lower(name) like '%' || lower(trim(v)) || '%')
  order by (id = lower(trim(v))) desc, (lower(name) = lower(trim(v))) desc, created_at
  limit 1
$$;

create or replace function public.gb_who(v text, def text) returns text
language sql volatile security definer set search_path = '' as $$
  select coalesce((
    select handle from public.allowed_members
    where v is not null and (handle = lower(trim(v)) or lower(name) = lower(trim(v)) or lower(name) like lower(trim(v)) || '%')
    order by (handle = lower(trim(v))) desc limit 1), def)
$$;

-- Fase actual = la primera que no está terminada (igual que en la app)
create or replace function public.gb_cur_phase(p text) returns int
language plpgsql volatile security definer set search_path = '' as $$
declare n int; i int;
begin
  select coalesce(jsonb_array_length(phases), 0) into n from public.projects where id = p;
  if n is null or n = 0 then return 0; end if;
  for i in 0..n-1 loop
    if not exists (select 1 from public.tasks where project = p and phase = i)
       or exists (select 1 from public.tasks where project = p and phase = i and col <> 'done') then
      return i;
    end if;
  end loop;
  return n - 1;
end $$;

-- Fase pedida: número (1, 2, 3…) o parte del nombre; si no, la actual
create or replace function public.gb_phase(p text, v jsonb) returns int
language plpgsql volatile security definer set search_path = '' as $$
declare n int; i int; nm text;
begin
  select coalesce(jsonb_array_length(phases), 0) into n from public.projects where id = p;
  if v is null or jsonb_typeof(v) = 'null' then return public.gb_cur_phase(p); end if;
  if jsonb_typeof(v) = 'number' then return greatest(0, least(greatest(n,1) - 1, (v #>> '{}')::numeric::int - 1)); end if;
  nm := lower(trim(v #>> '{}'));
  if nm ~ '^\d+$' then return greatest(0, least(greatest(n,1) - 1, nm::int - 1)); end if;
  select (e.ord - 1)::int into i
  from public.projects pr, jsonb_array_elements(pr.phases) with ordinality as e(f, ord)
  where pr.id = p and lower(e.f ->> 'name') like '%' || nm || '%'
  order by e.ord limit 1;
  return coalesce(i, public.gb_cur_phase(p));
end $$;

-- Avance de un proyecto: media del % de cada fase (igual que en la app)
create or replace function public.gb_progress(p text) returns int
language sql volatile security definer set search_path = '' as $$
  select coalesce(round(avg(case when x.total = 0 then 0 else x.done * 100.0 / x.total end))::int, 0)
  from (
    select (select count(*) from public.tasks t where t.project = p and t.phase = i) as total,
           (select count(*) from public.tasks t where t.project = p and t.phase = i and t.col = 'done') as done
    from public.projects pr, generate_series(0, greatest(jsonb_array_length(pr.phases) - 1, 0)) as i
    where pr.id = p
  ) x
$$;

create or replace function public.gb_html(t text) returns text
language sql immutable set search_path = '' as $$
  select '<p>' || replace(replace(replace(replace(coalesce(t,''), '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), E'\n', '<br>') || '</p>'
$$;

-- ¿De quién es esta clave?
create or replace function public.gb_token_who(p_token text) returns text
language plpgsql security definer set search_path = '' as $$
declare k text;
begin
  update public.api_tokens set last_used_at = now()
   where token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex')
  returning who into k;
  if k is null then raise exception 'Clave de GB Team no válida o anulada'; end if;
  if not exists (select 1 from public.profiles where handle = k) then raise exception 'Esa clave es de alguien sin cuenta'; end if;
  return k;
end $$;

-- ---------- estado del equipo (lo que lee Claude antes de actualizar) ----------
create or replace function public.gb_state_for(k text) returns jsonb
language sql volatile security definer set search_path = '' as $$
  select jsonb_build_object(
    'hoy', current_date,
    'yo', (select jsonb_build_object('clave', handle, 'nombre', name) from public.profiles where handle = k),
    'socios', (select coalesce(jsonb_agg(jsonb_build_object('clave', handle, 'nombre', name) order by handle), '[]') from public.allowed_members),
    'proyectos', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', p.id, 'nombre', p.name, 'estado', p.status,
        'fases', (select coalesce(jsonb_agg(f ->> 'name' order by o), '[]') from jsonb_array_elements(p.phases) with ordinality as e(f, o)),
        'fase_actual', public.gb_cur_phase(p.id) + 1,
        'progreso', public.gb_progress(p.id)) order by p.created_at), '[]')
      from public.projects p where p.status <> 'archived'),
    'tareas', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', t.id, 'titulo', t.title, 'proyecto', t.project, 'fase', t.phase + 1,
        'responsable', t.who, 'estado', t.col, 'fecha', t.due_date) order by t.project, t.phase, t.id), '[]')
      from public.tasks t join public.projects p on p.id = t.project where p.status <> 'archived'),
    'ideas', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'titulo', title, 'votos', cardinality(votes)) order by id), '[]') from public.ideas),
    'eventos_proximos', (select coalesce(jsonb_agg(jsonb_build_object('fecha', day, 'hora', hora, 'titulo', title, 'tipo', kind) order by day), '[]')
      from public.events where day >= current_date and day < current_date + 45),
    'ultimas_sesiones', (select coalesce(jsonb_agg(s.x), '[]') from (
        select jsonb_build_object('fecha', created_at, 'socio', who, 'proyecto', project, 'resumen', left(summary, 400)) as x
        from public.sessions order by created_at desc limit 6) s)
  )
$$;

-- ---------- aplicar un informe ----------
create or replace function public.gb_apply(k text, u jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  dp text := public.gb_proj(u ->> 'proyecto');
  nm text := (select name from public.profiles where handle = k);
  res jsonb := '[]'; errs jsonb := '[]'; prog jsonb := '{}';
  it jsonb; p text; tid bigint; c text; r record; sid bigint; touched text[] := '{}';
begin
  if nm is null then raise exception 'socio desconocido'; end if;
  if jsonb_typeof(u) <> 'object' then raise exception 'El informe debe ser un objeto JSON'; end if;
  if coalesce(trim(u ->> 'resumen'), '') = '' then raise exception 'Falta "resumen"'; end if;
  if coalesce(u ->> 'proyecto', '') <> '' and dp is null then raise exception 'No existe el proyecto "%"', u ->> 'proyecto'; end if;
  if greatest(coalesce(jsonb_array_length(u -> 'tareas_actualizar'), 0), coalesce(jsonb_array_length(u -> 'tareas_nuevas'), 0),
              coalesce(jsonb_array_length(u -> 'ideas_nuevas'), 0), coalesce(jsonb_array_length(u -> 'decisiones'), 0),
              coalesce(jsonb_array_length(u -> 'eventos_nuevos'), 0)) > 60 then
    raise exception 'Demasiados elementos en un solo informe (máximo 60 por lista)';
  end if;
  if dp is not null then touched := array[dp]; end if;

  -- tareas existentes
  for it in select * from jsonb_array_elements(coalesce(u -> 'tareas_actualizar', '[]')) loop
    begin
      tid := (it ->> 'id')::bigint;
      select * into r from public.tasks where id = tid;
      if not found then raise exception 'no existe la tarea %', it ->> 'id'; end if;
      c := coalesce(public.gb_col(it ->> 'estado'), r.col);
      update public.tasks set
        title    = coalesce(nullif(left(trim(it ->> 'titulo'), 200), ''), title),
        who      = case when it ? 'responsable' then public.gb_who(it ->> 'responsable', who) else who end,
        due_date = case when it ? 'fecha' then nullif(it ->> 'fecha', '')::date else due_date end,
        phase    = case when it ? 'fase' then public.gb_phase(project, it -> 'fase') else phase end,
        col      = c,
        prev_col = case when c = 'done' and r.col <> 'done' then r.col when c <> 'done' then null else prev_col end,
        done_at  = case when c = 'done' and r.col <> 'done' then now() when c <> 'done' then null else done_at end
      where id = tid;
      res := res || jsonb_build_object('tipo', 'tarea', 'id', tid, 'titulo', r.title, 'antes', r.col, 'ahora', c);
      touched := touched || r.project;
      if c = 'done' and r.col <> 'done' then insert into public.activity (who, body) values (k, 'completó|' || r.title); end if;
    exception when others then errs := errs || jsonb_build_object('tipo', 'tarea', 'id', it ->> 'id', 'error', SQLERRM);
    end;
  end loop;

  -- tareas nuevas
  for it in select * from jsonb_array_elements(coalesce(u -> 'tareas_nuevas', '[]')) loop
    begin
      p := coalesce(public.gb_proj(it ->> 'proyecto'), dp);
      if p is null then raise exception 'falta el proyecto'; end if;
      if coalesce(trim(it ->> 'titulo'), '') = '' then raise exception 'falta el título'; end if;
      if exists (select 1 from public.tasks where project = p and lower(title) = lower(trim(it ->> 'titulo'))) then
        raise exception 'ya existe una tarea con ese título';
      end if;
      c := coalesce(public.gb_col(it ->> 'estado'), 'todo');
      insert into public.tasks (title, project, phase, who, col, due_date, done_at)
      values (left(trim(it ->> 'titulo'), 200), p, public.gb_phase(p, it -> 'fase'), public.gb_who(it ->> 'responsable', k),
              c, nullif(it ->> 'fecha', '')::date, case when c = 'done' then now() end)
      returning id into tid;
      res := res || jsonb_build_object('tipo', 'tarea_nueva', 'id', tid, 'titulo', it ->> 'titulo', 'proyecto', p);
      touched := touched || p;
    exception when others then errs := errs || jsonb_build_object('tipo', 'tarea_nueva', 'titulo', it ->> 'titulo', 'error', SQLERRM);
    end;
  end loop;

  -- ideas
  for it in select * from jsonb_array_elements(coalesce(u -> 'ideas_nuevas', '[]')) loop
    begin
      if coalesce(trim(it ->> 'titulo'), '') = '' then raise exception 'falta el título'; end if;
      if exists (select 1 from public.ideas where lower(title) = lower(trim(it ->> 'titulo'))) then raise exception 'ya existe esa idea'; end if;
      insert into public.ideas (title, descr, author, votes, tags)
      values (left(trim(it ->> 'titulo'), 140), left(coalesce(it ->> 'descripcion', ''), 1000), k, array[k],
              coalesce((select array_agg(left(x, 30)) from jsonb_array_elements_text(it -> 'etiquetas') x), '{Nueva}'))
      returning id into tid;
      insert into public.activity (who, body) values (k, 'propuso la idea|' || left(trim(it ->> 'titulo'), 140));
      res := res || jsonb_build_object('tipo', 'idea', 'id', tid, 'titulo', it ->> 'titulo');
    exception when others then errs := errs || jsonb_build_object('tipo', 'idea', 'titulo', it ->> 'titulo', 'error', SQLERRM);
    end;
  end loop;

  -- decisiones
  for it in select * from jsonb_array_elements(coalesce(u -> 'decisiones', '[]')) loop
    begin
      p := coalesce(public.gb_proj(it ->> 'proyecto'), dp);
      if p is null then raise exception 'falta el proyecto'; end if;
      if coalesce(trim(it ->> 'titulo'), '') = '' then raise exception 'falta el título'; end if;
      insert into public.decisions (project, title, who_text, day)
      values (p, left(trim(it ->> 'titulo'), 200), left(coalesce(nullif(it ->> 'quien', ''), nm), 60), coalesce(nullif(it ->> 'fecha', '')::date, current_date))
      returning id into tid;
      res := res || jsonb_build_object('tipo', 'decision', 'id', tid, 'titulo', it ->> 'titulo');
    exception when others then errs := errs || jsonb_build_object('tipo', 'decision', 'titulo', it ->> 'titulo', 'error', SQLERRM);
    end;
  end loop;

  -- eventos
  for it in select * from jsonb_array_elements(coalesce(u -> 'eventos_nuevos', '[]')) loop
    begin
      if coalesce(trim(it ->> 'titulo'), '') = '' or coalesce(it ->> 'fecha', '') = '' then raise exception 'faltan título o fecha'; end if;
      insert into public.events (day, hora, title, kind, created_by)
      values ((it ->> 'fecha')::date, left(coalesce(it ->> 'hora', ''), 5), left(trim(it ->> 'titulo'), 120),
              case when it ->> 'tipo' in ('meet','launch','due','other') then it ->> 'tipo'
                   when lower(coalesce(it ->> 'tipo','')) like 'reuni%' then 'meet'
                   when lower(coalesce(it ->> 'tipo','')) like 'lanz%' then 'launch'
                   when lower(coalesce(it ->> 'tipo','')) like 'entreg%' then 'due' else 'other' end, k)
      returning id into tid;
      res := res || jsonb_build_object('tipo', 'evento', 'id', tid, 'titulo', it ->> 'titulo', 'fecha', it ->> 'fecha');
    exception when others then errs := errs || jsonb_build_object('tipo', 'evento', 'titulo', it ->> 'titulo', 'error', SQLERRM);
    end;
  end loop;

  -- nota (opcional) dentro del proyecto
  if jsonb_typeof(u -> 'nota') = 'object' and coalesce(trim(u -> 'nota' ->> 'contenido'), '') <> '' then
    begin
      if dp is null then raise exception 'la nota necesita "proyecto"'; end if;
      insert into public.notes (project, title, body, author, hist)
      values (dp, left(coalesce(nullif(trim(u -> 'nota' ->> 'titulo'), ''), 'Notas de la sesión'), 120), public.gb_html(left(u -> 'nota' ->> 'contenido', 20000)), k,
              jsonb_build_array(nm || ' la creó desde Claude el ' || to_char(current_date, 'DD/MM')))
      returning id into tid;
      res := res || jsonb_build_object('tipo', 'nota', 'id', tid);
    exception when others then errs := errs || jsonb_build_object('tipo', 'nota', 'error', SQLERRM);
    end;
  end if;

  -- registro de la sesión, actividad y aviso en el chat
  insert into public.sessions (project, who, summary, hours, details, source)
  values (dp, k, left(trim(u ->> 'resumen'), 8000),
          case when (u ->> 'horas') ~ '^\d+(\.\d+)?$' then least((u ->> 'horas')::numeric, 99) end,
          jsonb_build_object('cambios', res, 'errores', errs), left(coalesce(u ->> 'origen', 'claude'), 20))
  returning id into sid;
  insert into public.activity (who, body)
  values (k, 'subió un informe de sesión|' || coalesce((select name from public.projects where id = dp), 'General'));
  insert into public.messages (channel, who, body, sys)
  values (coalesce(dp || '-chat', 'general'), k, '',
          '📝 ' || nm || ' subió un informe de sesión: ' || left(regexp_replace(trim(u ->> 'resumen'), '\s+', ' ', 'g'), 160));

  select coalesce(jsonb_object_agg(x, public.gb_progress(x)), '{}') into prog
  from (select distinct unnest(touched) as x) t where x is not null;

  return jsonb_build_object('ok', true, 'sesion', sid, 'cambios', res, 'errores', errs, 'progreso', prog);
end $$;

-- ---------- lo que se puede llamar desde fuera ----------
create or replace function public.gb_api_state(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin return public.gb_state_for(public.gb_token_who(p_token)); end $$;

create or replace function public.gb_api_update(p_token text, p_update jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin return public.gb_apply(public.gb_token_who(p_token), p_update); end $$;

-- Desde la propia app (informe pegado a mano)
create or replace function public.gb_session_update(p_update jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare k text := public.my_key();
begin
  if k is null then raise exception 'no eres socio'; end if;
  return public.gb_apply(k, p_update || jsonb_build_object('origen', 'pegado'));
end $$;

create or replace function public.gb_my_state() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare k text := public.my_key();
begin
  if k is null then raise exception 'no eres socio'; end if;
  return public.gb_state_for(k);
end $$;

-- Crear una clave nueva (se muestra una sola vez)
create or replace function public.gb_token_new(p_label text default 'Claude') returns text
language plpgsql security definer set search_path = '' as $$
declare k text := public.my_key(); t text;
begin
  if k is null then raise exception 'no eres socio'; end if;
  if (select count(*) from public.api_tokens where who = k) >= 10 then raise exception 'Ya tienes 10 claves: anula alguna antes'; end if;
  t := 'gbt_' || encode(extensions.gen_random_bytes(24), 'hex');
  insert into public.api_tokens (who, label, token_hash, hint)
  values (k, left(coalesce(nullif(trim(p_label), ''), 'Claude'), 40), encode(extensions.digest(t, 'sha256'), 'hex'), right(t, 4));
  return t;
end $$;

-- ---------- permisos de las funciones ----------
revoke all on function
  public.gb_col(text), public.gb_proj(text), public.gb_who(text, text), public.gb_cur_phase(text),
  public.gb_phase(text, jsonb), public.gb_progress(text), public.gb_html(text), public.gb_token_who(text),
  public.gb_state_for(text), public.gb_apply(text, jsonb),
  public.gb_api_state(text), public.gb_api_update(text, jsonb),
  public.gb_session_update(jsonb), public.gb_my_state(), public.gb_token_new(text)
from public, anon, authenticated;

grant execute on function public.gb_api_state(text), public.gb_api_update(text, jsonb) to anon, authenticated;
grant execute on function public.gb_session_update(jsonb), public.gb_my_state(), public.gb_token_new(text) to authenticated;

select 'Conexión con Claude lista (v0.6)' as resultado;
