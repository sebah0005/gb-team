-- =====================================================================
-- GB Team · pizarrón compartido (v0.7)
-- Ejecútalo una vez en el SQL Editor.
-- Guarda los trazos del pizarrón; solo los socios los ven y los tocan.
-- El dibujo "en vivo" y los cursores van por tiempo real (no se guardan).
-- =====================================================================

create table if not exists public.board_strokes (
  id         text primary key check (length(id) between 6 and 64),
  board      text not null default 'main' check (board ~ '^[a-z0-9-]{1,40}$'),
  who        text not null default public.my_key(),
  data       jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) < 120000),
  created_at timestamptz not null default now()
);
create index if not exists board_strokes_board on public.board_strokes (board, created_at);

alter table public.board_strokes enable row level security;
drop policy if exists "socios leen"     on public.board_strokes;
drop policy if exists "dibujar propio"  on public.board_strokes;
drop policy if exists "socios borran"   on public.board_strokes;
create policy "socios leen"    on public.board_strokes for select to authenticated using (public.is_member());
create policy "dibujar propio" on public.board_strokes for insert to authenticated with check (public.is_member() and who = public.my_key());
-- Cualquier socio puede borrar (deshacer lo suyo o limpiar el pizarrón con doble confirmación)
create policy "socios borran"  on public.board_strokes for delete to authenticated using (public.is_member());

revoke all on public.board_strokes from anon, authenticated;
grant select, insert, delete on public.board_strokes to authenticated;

do $$ begin
  alter publication supabase_realtime add table public.board_strokes;
exception when duplicate_object then null; end $$;

select 'Pizarrón listo (v0.7)' as resultado;
