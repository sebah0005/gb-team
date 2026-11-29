-- =====================================================================
-- GB Team · ideas para proyectos que ya existen (v0.7)
-- Ejecútalo una vez en el SQL Editor, después de 7_arreglo_proyectos.sql.
-- Se puede volver a ejecutar sin romper nada.
--
-- El tablero de ideas tiene dos apartados:
--   · Nuevos proyectos      → ideas con project vacío (como hasta ahora)
--   · Proyectos existentes  → ideas con project = id del proyecto
-- Las de un proyecto se votan igual y, con los votos necesarios, pasan a
-- ser una tarea de ese proyecto (en su fase actual).
-- En el informe de Claude, "ideas_nuevas" acepta "proyecto" (opcional).
-- =====================================================================

alter table public.ideas add column if not exists project text references public.projects(id) on delete cascade;
create index if not exists ideas_project on public.ideas (project);

-- El estado que lee Claude incluye el proyecto de cada idea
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
    'ideas', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'titulo', title, 'votos', cardinality(votes), 'proyecto', project) order by id), '[]') from public.ideas),
    'eventos_proximos', (select coalesce(jsonb_agg(jsonb_build_object('fecha', day, 'hora', hora, 'titulo', title, 'tipo', kind) order by day), '[]')
      from public.events where day >= current_date and day < current_date + 45),
    'ultimas_sesiones', (select coalesce(jsonb_agg(s.x), '[]') from (
        select jsonb_build_object('fecha', created_at, 'socio', who, 'proyecto', project, 'resumen', left(summary, 400)) as x
        from public.sessions order by created_at desc limit 6) s)
  )
$$;

-- Igual que en 5_claude_api.sql, salvo el bloque de ideas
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

  -- ideas (con "proyecto": idea para un proyecto que ya existe; sin él: idea de proyecto nuevo)
  for it in select * from jsonb_array_elements(coalesce(u -> 'ideas_nuevas', '[]')) loop
    begin
      if coalesce(trim(it ->> 'titulo'), '') = '' then raise exception 'falta el título'; end if;
      p := null;
      if coalesce(it ->> 'proyecto', '') <> '' then
        p := public.gb_proj(it ->> 'proyecto');
        if p is null then raise exception 'no existe el proyecto "%"', it ->> 'proyecto'; end if;
      end if;
      if exists (select 1 from public.ideas where project is not distinct from p and lower(title) = lower(trim(it ->> 'titulo'))) then raise exception 'ya existe esa idea'; end if;
      insert into public.ideas (title, descr, author, votes, tags, project)
      values (left(trim(it ->> 'titulo'), 140), left(coalesce(it ->> 'descripcion', ''), 1000), k, array[k],
              coalesce((select array_agg(left(x, 30)) from jsonb_array_elements_text(it -> 'etiquetas') x), '{Nueva}'), p)
      returning id into tid;
      insert into public.activity (who, body) values (k, 'propuso la idea|' || left(trim(it ->> 'titulo'), 140));
      res := res || jsonb_build_object('tipo', 'idea', 'id', tid, 'titulo', it ->> 'titulo', 'proyecto', p);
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

revoke all on function public.gb_apply(text, jsonb), public.gb_state_for(text) from public, anon, authenticated;

select 'Ideas para proyectos existentes listas (v0.7)' as resultado;
