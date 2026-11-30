-- =====================================================================
-- GB Team · tareas sin asignar (v0.8)
-- Ejecútalo una vez en el SQL Editor. Se puede volver a ejecutar.
--
-- Una tarea puede quedar sin responsable (who = null): en la app sale
-- "Sin asignar" con el botón "Me la quedo" para que cualquiera la coja.
-- Las tareas creadas desde la app o por Claude siguen teniendo dueño
-- salvo que se elija "Sin asignar".
-- =====================================================================

alter table public.tasks alter column who drop not null;

select 'Tareas sin asignar listas (v0.8)' as resultado;
