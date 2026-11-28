-- =====================================================================
-- GB Team · arreglo (v0.6.2)
-- Hace que, en un mismo informe, las tareas vean al momento un proyecto
-- recién creado con "proyectos_nuevos". Ejecútalo una vez.
-- =====================================================================
alter function public.gb_proj(text) volatile;
alter function public.gb_who(text, text) volatile;
alter function public.gb_cur_phase(text) volatile;
alter function public.gb_phase(text, jsonb) volatile;
alter function public.gb_progress(text) volatile;
alter function public.gb_state_for(text) volatile;

select 'Arreglo v0.6.2 aplicado' as resultado;
