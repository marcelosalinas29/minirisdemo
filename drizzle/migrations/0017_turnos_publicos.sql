-- PUERTA PÚBLICA DE TURNOS (NexoImagen). Aditiva: no cambia datos existentes.
-- Mientras "abierto" sea false, solo entra quien tiene el enlace de prueba.
create table if not exists public.web_config (
  id boolean primary key default true check (id),
  abierto boolean not null default false,
  clave text not null default substr(replace(gen_random_uuid()::text,'-',''),1,20),
  whatsapp text not null default '5493482607238',
  updated_at timestamptz not null default now()
);
insert into public.web_config (id) values (true) on conflict (id) do nothing;
alter table public.web_config enable row level security;
revoke all on public.web_config from anon, authenticated;
grant select on public.web_config to authenticated;
grant all on public.web_config to service_role;
drop policy if exists "Personal ve config web" on public.web_config;
create policy "Personal ve config web" on public.web_config for select to authenticated
  using (public.has_role(auth.uid(),'doctor'::app_role) or public.has_role(auth.uid(),'secretary'::app_role));

-- Freno contra abusos: cuenta pedidos por visitante (huella cifrada, nunca la dirección real)
create table if not exists public.web_intentos (
  huella text not null, accion text not null, creado timestamptz not null default now()
);
create index if not exists web_intentos_idx on public.web_intentos (huella, accion, creado);
alter table public.web_intentos enable row level security;
revoke all on public.web_intentos from anon, authenticated;
grant all on public.web_intentos to service_role;

create or replace function public.web_intento_ok(_huella text, _accion text, _max int, _minutos int) returns boolean
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  perform pg_advisory_xact_lock(hashtext('intento:' || _huella || _accion));
  delete from public.web_intentos where creado < now() - interval '1 day';
  select count(*) into n from public.web_intentos where huella = _huella and accion = _accion and creado > now() - make_interval(mins => _minutos);
  if n >= _max then return false; end if;
  insert into public.web_intentos (huella, accion) values (_huella, _accion);
  return true;
end $$;
revoke all on function public.web_intento_ok(text, text, int, int) from public, anon, authenticated;
grant execute on function public.web_intento_ok(text, text, int, int) to service_role;
