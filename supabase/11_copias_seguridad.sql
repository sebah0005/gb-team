-- =====================================================================
-- GB Team · copia de seguridad semanal (v0.8)
-- Ejecútalo una vez en el SQL Editor, DESPUÉS de desplegar la función
-- "copia-seguridad" y de guardar su secreto (ver README → Copias de seguridad).
-- Se puede volver a ejecutar.
--
-- Cada domingo a las 08:00 (UTC) se llama a la función copia-seguridad, que
-- guarda todas las tablas de "public" en un JSON dentro del almacén privado
-- "copias" y deja solo las 8 más recientes.
-- No incluye los archivos subidos (almacén "archivos") ni las cuentas de
-- inicio de sesión (auth); sí la lista de socios y sus perfiles.
-- Las claves de Claude (api_tokens) se guardan sin la huella de la clave.
-- =====================================================================

create extension if not exists pg_net;
create extension if not exists pg_cron;

-- Volcado de todas las tablas de public (solo lo puede llamar la función)
create or replace function public.gb_backup_dump() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t text; out jsonb := '{}'; rows jsonb;
begin
  for t in select table_name from information_schema.tables
           where table_schema = 'public' and table_type = 'BASE TABLE' order by table_name loop
    if t = 'api_tokens' then
      execute 'select coalesce(jsonb_agg(to_jsonb(x) - ''token_hash'' - ''hash''), ''[]'') from public.api_tokens x' into rows;
    else
      execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]'') from public.%I x', t) into rows;
    end if;
    out := out || jsonb_build_object(t, rows);
  end loop;
  return jsonb_build_object('creado', now(), 'version', 1, 'tablas', out);
end $$;
revoke all on function public.gb_backup_dump() from public, anon, authenticated;
grant execute on function public.gb_backup_dump() to service_role;

-- Almacén privado para las copias (nadie lo ve desde la app)
insert into storage.buckets (id, name, public)
values ('copias', 'copias', false)
on conflict (id) do update set public = false;

-- Programar la copia: domingos a las 08:00 UTC
select cron.unschedule('gbteam-copia-semanal') where exists (select 1 from cron.job where jobname = 'gbteam-copia-semanal');
select cron.schedule('gbteam-copia-semanal', '0 8 * * 0', $cron$
  select net.http_post(
    url     := 'https://jbwyjvtqttuxxahxqqgn.supabase.co/functions/v1/copia-seguridad',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-copia-secreto', (select decrypted_secret from vault.decrypted_secrets where name = 'gbteam_backup_secret')),
    body    := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
$cron$);

select 'Copia de seguridad semanal programada (v0.8)' as resultado;
