-- =====================================================================
-- GB Team · lista de socios y registro propio
-- Ejecútalo en el SQL Editor DESPUÉS de 1_esquema.sql.
--
-- Cómo funciona:
--  · Solo se pueden registrar los correos de public.allowed_members.
--    Cualquier otro correo recibe un error y no se crea la cuenta.
--  · Al registrarse, el socio queda vinculado solo (se crea su perfil).
--
-- Cambia los correos de ejemplo por los reales SOLO en el SQL Editor:
-- el repositorio es público y no deben quedar guardados aquí.
-- Para añadir un socio más adelante, vuelve a ejecutar solo el bloque
-- "insert into public.allowed_members" con su línea.
-- =====================================================================

-- ---------- lista de correos permitidos ----------
create table if not exists public.allowed_members (
  email  text primary key check (email = lower(email)),
  handle text unique not null check (handle ~ '^[a-z0-9]{1,12}$'),
  name   text not null,
  ini    text not null,
  hex    text not null default '#cfcfd5'
);
alter table public.allowed_members enable row level security;   -- sin políticas: nadie la lee desde la web
revoke all on public.allowed_members from anon, authenticated;

-- ---------- solo se registran los correos de la lista ----------
create or replace function public.gb_check_signup() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.allowed_members where email = lower(new.email)) then
    raise exception 'GB Team: correo no autorizado';
  end if;
  return new;
end $$;

-- ---------- al registrarse se crea su perfil de socio ----------
create or replace function public.gb_create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, handle, name, ini, hex)
  select new.id, a.handle, a.name, a.ini, a.hex
  from public.allowed_members a where a.email = lower(new.email)
  on conflict (id) do nothing;
  return new;
end $$;

revoke all on function public.gb_check_signup(), public.gb_create_profile() from public, anon, authenticated;

drop trigger if exists gb_check_signup on auth.users;
create trigger gb_check_signup before insert on auth.users
  for each row execute function public.gb_check_signup();

drop trigger if exists gb_create_profile on auth.users;
create trigger gb_create_profile after insert on auth.users
  for each row execute function public.gb_create_profile();

-- ---------- los socios ----------
insert into public.allowed_members (email, handle, name, ini, hex) values
  ('correo-de-sebastian@ejemplo.com', 'seb', 'Sebastian', 'Se', '#f4f4f6'),
  ('correo-de-maximo@ejemplo.com',    'max', 'Máximo',    'Má', '#9d9da6')
on conflict (email) do update
  set handle = excluded.handle, name = excluded.name, ini = excluded.ini, hex = excluded.hex;

-- Vincula a quien ya tuviera cuenta creada antes de este script
insert into public.profiles (id, handle, name, ini, hex)
select u.id, a.handle, a.name, a.ini, a.hex
from public.allowed_members a join auth.users u on lower(u.email) = a.email
on conflict (id) do update
  set handle = excluded.handle, name = excluded.name, ini = excluded.ini, hex = excluded.hex;

-- Comprueba la lista:
select email, handle, name from public.allowed_members order by handle;
