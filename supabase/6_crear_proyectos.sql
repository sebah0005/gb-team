-- =====================================================================
-- GB Team · Claude también puede crear proyectos (v0.6.1)
-- Ejecútalo una vez en el SQL Editor, después de 5_claude_api.sql.
--
-- Añade al informe la lista opcional "proyectos_nuevos":
--   "proyectos_nuevos": [ { "nombre": "…", "descripcion": "…",
--                           "fases": ["Diseño", "Desarrollo", "Lanzamiento"],
--                           "responsables": ["seb", "max"] } ]
-- Se crean activos, con su chat y carpetas. Si ya existe uno con ese
-- nombre, se usa el existente (no se duplica).
-- =====================================================================

create or replace function public.gb_create_projects(k text, u jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  it jsonb; res jsonb := '[]'; nm text; base text; pid text; ex text; phs jsonb; own text[];
  reserved text[] := array['inicio','chat','ideas','tareas','calendario','asistente','ajustes','proyectos','mas','pendiente','archivo','archivado'];
begin
  if jsonb_typeof(u -> 'proyectos_nuevos') <> 'array' then return res; end if;
  if jsonb_array_length(u -> 'proyectos_nuevos') > 10 then raise exception 'Máximo 10 proyectos nuevos por informe'; end if;
  for it in select * from jsonb_array_elements(u -> 'proyectos_nuevos') loop
    begin
      nm := left(trim(coalesce(it ->> 'nombre', '')), 80);
      if nm = '' then raise exception 'falta el nombre'; end if;
      select id into ex from public.projects where status <> 'archived' and lower(name) = lower(nm) limit 1;
      if ex is not null then
        res := res || jsonb_build_object('tipo', 'proyecto', 'id', ex, 'titulo', nm, 'nota', 'ya existía');
        continue;
      end if;
      base := left(regexp_replace(lower(translate(nm, 'ÁÉÍÓÚÜÑáéíóúüñ', 'AEIOUUNaeiouun')), '[^a-z0-9]', '', 'g'), 16);
      if base = '' then base := 'proyecto'; end if;
      pid := base;
      while exists (select 1 from public.projects where id = pid) or pid = any(reserved) loop
        pid := left(base, 13) || substr(md5(random()::text), 1, 3);
      end loop;
      if jsonb_typeof(it -> 'fases') = 'array' and jsonb_array_length(it -> 'fases') > 0 then
        select jsonb_agg(jsonb_build_object('name', left(f, 60), 'desc', '') order by o) into phs
        from jsonb_array_elements_text(it -> 'fases') with ordinality as e(f, o) where trim(f) <> '';
      end if;
      phs := coalesce(phs, '[{"name":"Inicio","desc":""},{"name":"Desarrollo","desc":""},{"name":"Cierre","desc":""}]'::jsonb);
      select coalesce(array_agg(distinct public.gb_who(x, null)) filter (where public.gb_who(x, null) is not null), array[k])
        into own from jsonb_array_elements_text(coalesce(it -> 'responsables', '[]')) x;
      if own is null or cardinality(own) = 0 then own := array[k]; end if;
      insert into public.projects (id, name, descr, status, owners, channels, phases, folders)
      values (pid, nm, left(coalesce(it ->> 'descripcion', ''), 1000), 'active', own, '{chat}', phs,
              '[{"id":"img","name":"Banco de imágenes","c":"sage","img":true},{"id":"docs","name":"Documentos","c":"amber"}]');
      insert into public.messages (channel, who, body, sys)
      values (pid || '-chat', k, '', (select name from public.profiles where handle = k) || ' creó el proyecto desde Claude');
      insert into public.activity (who, body) values (k, 'creó el proyecto|' || nm);
      res := res || jsonb_build_object('tipo', 'proyecto', 'id', pid, 'titulo', nm);
      phs := null;
    exception when others then
      res := res || jsonb_build_object('tipo', 'proyecto', 'titulo', it ->> 'nombre', 'error', SQLERRM);
      phs := null;
    end;
  end loop;
  return res;
end $$;

-- Las dos entradas crean primero los proyectos y luego aplican el resto del informe
create or replace function public.gb_apply_all(k text, u jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare pr jsonb; r jsonb;
begin
  pr := public.gb_create_projects(k, u);
  r := public.gb_apply(k, u);
  return r
    || jsonb_build_object('cambios', (select coalesce(jsonb_agg(x), '[]') from jsonb_array_elements(pr) x where not x ? 'error') || (r -> 'cambios'))
    || jsonb_build_object('errores', (select coalesce(jsonb_agg(x), '[]') from jsonb_array_elements(pr) x where x ? 'error') || (r -> 'errores'));
end $$;

create or replace function public.gb_api_update(p_token text, p_update jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin return public.gb_apply_all(public.gb_token_who(p_token), p_update); end $$;

create or replace function public.gb_session_update(p_update jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare k text := public.my_key();
begin
  if k is null then raise exception 'no eres socio'; end if;
  return public.gb_apply_all(k, p_update || jsonb_build_object('origen', 'pegado'));
end $$;

revoke all on function public.gb_create_projects(text, jsonb), public.gb_apply_all(text, jsonb) from public, anon, authenticated;
revoke all on function public.gb_api_update(text, jsonb), public.gb_session_update(jsonb) from public, anon, authenticated;
grant execute on function public.gb_api_update(text, jsonb) to anon, authenticated;
grant execute on function public.gb_session_update(jsonb) to authenticated;

select 'Claude ya puede crear proyectos (v0.6.1)' as resultado;
