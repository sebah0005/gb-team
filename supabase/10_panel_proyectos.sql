-- =====================================================================
-- GB Team · panel de administrador de cada proyecto (v0.8)
-- Ejecútalo una vez en el SQL Editor. Se puede volver a ejecutar.
--
-- Cada proyecto guarda una lista de enlaces a sus paneles de administración
-- (por ejemplo, el panel de Supabase o el de la propia app):
--   panels = [ { "name": "Supabase", "url": "https://…" }, … ]
-- En la app salen en la pestaña "Panel" del proyecto.
-- =====================================================================

alter table public.projects add column if not exists panels jsonb not null default '[]'::jsonb;

select 'Panel de proyectos listo (v0.8)' as resultado;
