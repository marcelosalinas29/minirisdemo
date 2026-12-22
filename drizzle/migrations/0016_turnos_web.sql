-- TURNOS WEB (NexoImagen): coberturas oficiales, estudios que se pueden pedir solos,
-- reserva segura y bandeja de revisión. No cambia ni borra datos existentes.

-- 1) Coberturas: nombre oficial, otras formas de escribirlo y regla de autorización
create table if not exists public.coberturas (
  id uuid primary key default gen_random_uuid(),
  nombre text not null unique,
  alias text[] not null default '{}',
  autorizacion text not null default 'completar'
    check (autorizacion in ('completar','no','algunos','siempre','sin_convenio')),
  estudios_autorizan text[] not null default '{}',
  como_se_pide text,
  trae text not null default 'Orden, DNI y carnet',
  activo boolean not null default true,
  updated_at timestamptz not null default now()
);

-- 2) Estudios que el paciente puede pedir solo, con su preparación
create table if not exists public.estudios_web (
  id text primary key,
  grupo text not null,
  etiqueta text not null,
  estudio text not null,
  preparacion text not null default '',
  activo boolean not null default true,
  orden int not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.coberturas enable row level security;
alter table public.estudios_web enable row level security;
revoke all on public.coberturas, public.estudios_web from anon;
grant select, insert, update, delete on public.coberturas, public.estudios_web to authenticated;
grant all on public.coberturas, public.estudios_web to service_role;

drop policy if exists "Personal ve coberturas" on public.coberturas;
create policy "Personal ve coberturas" on public.coberturas for select to authenticated
  using (public.has_role(auth.uid(),'doctor'::app_role) or public.has_role(auth.uid(),'secretary'::app_role));
drop policy if exists "Personal edita coberturas" on public.coberturas;
create policy "Personal edita coberturas" on public.coberturas for all to authenticated
  using (public.has_role(auth.uid(),'doctor'::app_role) or public.has_role(auth.uid(),'secretary'::app_role))
  with check (public.has_role(auth.uid(),'doctor'::app_role) or public.has_role(auth.uid(),'secretary'::app_role));
drop policy if exists "Personal ve estudios web" on public.estudios_web;
create policy "Personal ve estudios web" on public.estudios_web for select to authenticated
  using (public.has_role(auth.uid(),'doctor'::app_role) or public.has_role(auth.uid(),'secretary'::app_role));
-- La preparación es una indicación médica: solo la edita un médico
drop policy if exists "Medico edita estudios web" on public.estudios_web;
create policy "Medico edita estudios web" on public.estudios_web for all to authenticated
  using (public.has_role(auth.uid(),'doctor'::app_role))
  with check (public.has_role(auth.uid(),'doctor'::app_role));

insert into public.coberturas (nombre, alias, autorizacion, trae) values
  ('Particular', '{}', 'no', 'DNI'),
  ('AMUR', '{}', 'completar', 'Orden, DNI y carnet'),
  ('Avalian', '{}', 'completar', 'Orden, DNI y carnet'),
  ('Federada Salud', '{FEDERADA}', 'completar', 'Orden, DNI y carnet'),
  ('FeSalud', '{FE SALUD}', 'completar', 'Orden, DNI y carnet'),
  ('IAPOS', '{}', 'sin_convenio', 'DNI'),
  ('Jerárquicos Salud', '{JERARQUICO SALUD,JERARQUICOS}', 'completar', 'Orden, DNI y carnet'),
  ('Medifé', '{}', 'completar', 'Orden, DNI y carnet'),
  ('OSDE', '{}', 'no', 'Orden, DNI y carnet'),
  ('OSIAD', '{}', 'completar', 'Orden, DNI y carnet'),
  ('OSTCARA', '{OSTACARA}', 'completar', 'Orden, DNI y carnet'),
  ('PAMI', '{}', 'sin_convenio', 'DNI'),
  ('Prevención ART', '{PREV ART}', 'completar', 'Orden, DNI y carnet'),
  ('Prevención Salud', '{PREV SALUD}', 'completar', 'Orden, DNI y carnet'),
  ('Sancor Salud', '{SANCOR}', 'completar', 'Orden, DNI y carnet'),
  ('SUTIAGA', '{}', 'completar', 'Orden, DNI y carnet'),
  ('Swiss Medical', '{S MEDICAL}', 'completar', 'Orden, DNI y carnet')
on conflict (nombre) do nothing;

insert into public.estudios_web (id, orden, grupo, etiqueta, estudio, preparacion) values
  ('mama', 10, 'Mujer', 'Mamaria', 'Ecografía Mamaria', 'No necesita preparación. Traé tu última mamografía y ecografías anteriores.'),
  ('tv', 11, 'Mujer', 'Transvaginal', 'Ecografía Ginecológica Transvaginal', 'Vení con la vejiga vacía.'),
  ('gine', 12, 'Mujer', 'Ginecológica', 'Ecografía Ginecológica', 'Vejiga llena: tomá 5 vasos de agua una hora antes y no vayas al baño.'),
  ('obst', 20, 'Embarazo', 'Obstétrica', 'Ecografía Obstétrica', 'No necesita preparación. Traé tus estudios anteriores.'),
  ('tn', 21, 'Embarazo', 'Translucencia nucal', 'Ecografía Obstétrica TN', 'Se hace entre las semanas 11 y 13. Traé tus estudios anteriores.'),
  ('morf', 22, 'Embarazo', 'Morfológica', 'Ecografía Obstétrica Morfológica', 'Se hace entre las semanas 20 y 24. Traé tus estudios anteriores.'),
  ('cinco', 23, 'Embarazo', '5D', 'Ecografía Obstétrica 5D', 'La mejor etapa es entre las semanas 26 y 32. Traé tus estudios anteriores.'),
  ('dopf', 24, 'Embarazo', 'Doppler materno-fetal', 'Doppler Materno-Fetal', 'No necesita preparación. Traé tus estudios anteriores.'),
  ('abdo', 30, 'Abdomen y vías urinarias', 'Abdominal', 'Ecografía Abdominal', '8 horas sin comer. Agua podés tomar, y también tu medicación habitual. Si tenés diabetes o el estudio es para un niño, consultanos antes.'),
  ('reno', 31, 'Abdomen y vías urinarias', 'Renal y vesical', 'Ecografía Renal + Ecografía Vesical', 'Vejiga llena: tomá 5 vasos de agua una hora antes y no vayas al baño.'),
  ('pros', 32, 'Abdomen y vías urinarias', 'Vesical y prostática', 'Ecografía Vesical y Prostática', 'Vejiga llena: tomá 5 vasos de agua una hora antes y no vayas al baño.'),
  ('test', 33, 'Abdomen y vías urinarias', 'Testicular', 'Ecografía Testicular', 'No necesita preparación.'),
  ('tiro', 40, 'Cuello, músculos y piel', 'Tiroides', 'Ecografía Tiroidea', 'No necesita preparación.'),
  ('part', 41, 'Cuello, músculos y piel', 'Partes blandas', 'Ecografía de Partes Blandas', 'No necesita preparación.'),
  ('musc', 42, 'Cuello, músculos y piel', 'Músculos y articulaciones', 'Ecografía Articular', 'No necesita preparación. Si tenés radiografía o resonancia, traela.'),
  ('cade', 43, 'Cuello, músculos y piel', 'Caderas del bebé', 'Ecografía de Caderas', 'Traelo alimentado y con un pañal de repuesto.'),
  ('dcue', 50, 'Doppler', 'Vasos del cuello', 'Doppler Arterial de Vasos de Cuello', 'No necesita preparación.'),
  ('dven', 51, 'Doppler', 'Venas de las piernas', 'Doppler Venoso de Miembros Inferiores', 'No necesita preparación.'),
  ('dart', 52, 'Doppler', 'Arterias de las piernas', 'Doppler Arterial de Miembros Inferiores', 'No necesita preparación.'),
  ('dren', 53, 'Doppler', 'Renal', 'Doppler Renal', '8 horas sin comer. Agua podés tomar, y también tu medicación habitual. Si tenés diabetes o el estudio es para un niño, consultanos antes.')
on conflict (id) do nothing;

-- 3) De dónde vino el turno y si falta que lo revise la secretaría
alter table public.appointments add column if not exists origen text not null default 'secretaria';
alter table public.appointments add column if not exists cobertura text;
alter table public.appointments add column if not exists revision text;
alter table public.appointments add column if not exists revision_motivo text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'appointments_revision_check') then
    alter table public.appointments add constraint appointments_revision_check check (revision is null or revision in ('pendiente','ok'));
    alter table public.appointments add constraint appointments_origen_check check (origen in ('secretaria','web','whatsapp'));
  end if;
end $$;
create index if not exists appointments_revision_idx on public.appointments (date) where revision = 'pendiente';

-- 4) Candado: dos personas no pueden tomar el mismo horario en el mismo instante.
-- Corre antes que enforce_double_slot_trigger (orden alfabético) y no cambia ninguna regla.
create or replace function public.candado_agenda() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtext('agenda'), (NEW.date - date '2000-01-01'));
  return NEW;
end $$;
drop trigger if exists agenda_candado_trigger on public.appointments;
create trigger agenda_candado_trigger
  before insert or update of study_type, date, time, status, doctor_id, es_sobreturno
  on public.appointments for each row execute function public.candado_agenda();

-- 5) Quién puede usar las funciones de turnos web: el personal o el servidor. Nunca un visitante directo.
create or replace function public.puede_turnos_web() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(auth.role() = 'service_role', false)
      or coalesce(public.has_role(auth.uid(),'doctor'::app_role), false)
      or coalesce(public.has_role(auth.uid(),'secretary'::app_role), false)
$$;

-- 6) Horarios libres. Devuelve solo fecha, hora y médico: ningún dato de pacientes.
create or replace function public.web_horarios(_estudios text[], _doctor uuid default null, _desde date default null, _dias int default 30)
returns table (fecha date, hora text, doctor_id uuid, medico text)
language plpgsql stable security definer set search_path = public as $$
declare
  v_hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
  v_desde date;
  v_n int;
begin
  if not public.puede_turnos_web() then raise exception 'Sin permiso.' using errcode = '42501'; end if;
  if coalesce(array_length(_estudios,1),0) = 0
     or (select count(*) from public.estudios_web e where e.id = any(_estudios) and e.activo) <> (select count(distinct x) from unnest(_estudios) x) then
    raise exception 'Ese estudio no se puede pedir por la web.' using errcode = 'P0001';
  end if;
  v_desde := greatest(coalesce(_desde, v_hoy + 1), v_hoy + 1);
  select max(public.appt_slots_needed(e.estudio)) into v_n from public.estudios_web e where e.id = any(_estudios);

  return query
  with dias as (
    select v_desde + g as f from generate_series(0, least(greatest(_dias,1),60) - 1) g where v_desde + g <= v_hoy + 90
  ), tramos as (
    select d.f, s.doctor_id as doc, public.appt_time(s.start_time) as a, public.appt_time(s.end_time) as b
      from dias d join public.doctor_schedules s on s.active and s.day_of_week = extract(dow from d.f)::int
    union
    select d.f, x.doctor_id, public.appt_time(x.start_time), public.appt_time(x.end_time)
      from dias d join public.doctor_schedule_exceptions x on x.kind = 'open' and d.f between x.date_from and x.date_to
  ), cand as (
    select distinct t.f, t.doc, m.ini
      from tramos t
      cross join lateral generate_series((extract(epoch from t.a)/60)::int, (extract(epoch from t.b)/60)::int - 1, 10) as m(ini)
     where t.a is not null and t.b is not null and (_doctor is null or t.doc = _doctor)
  ), ocup as (
    select b.date as f, (extract(epoch from public.appt_time(b.time))/60)::int as ini, public.appt_slots_needed(b.study_type) * 10 as dur
      from public.appointments b join dias d on d.f = b.date
     where b.status not in ('cancelled','no-show') and not b.es_sobreturno and public.appt_time(b.time) is not null
  )
  select c.f, to_char(time '00:00' + c.ini * interval '1 minute', 'HH24:MI'), c.doc, p.full_name
    from cand c
    join public.profiles p on p.user_id = c.doc
    join public.user_roles r on r.user_id = c.doc and r.role = 'doctor'
   where not exists (select 1 from ocup o where o.f = c.f and c.ini < o.ini + o.dur and o.ini < c.ini + v_n * 10)
     and (select bool_and(public.doctor_works_at(c.doc, c.f, to_char(time '00:00' + (c.ini + k*10) * interval '1 minute', 'HH24:MI')))
            from generate_series(0, v_n - 1) k)
   order by 1, 2, 4;
end $$;

-- 7) Reservar. Usa la ficha que ya existe con ese DNI y nunca la modifica: si algo no coincide, avisa en la bandeja.
create or replace function public.web_reservar(
  _estudios text[], _doctor uuid, _fecha date, _hora text, _cobertura text,
  _apellido text, _nombres text, _dni text, _nacimiento date, _telefono text, _origen text default 'web')
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_hoy date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
  v_dni text := regexp_replace(coalesce(_dni,''), '\D', '', 'g');
  v_tel text := regexp_replace(coalesce(_telefono,''), '\D', '', 'g');
  v_ape text := upper(regexp_replace(btrim(coalesce(_apellido,'')), '\s+', ' ', 'g'));
  v_nom text := upper(regexp_replace(btrim(coalesce(_nombres,'')), '\s+', ' ', 'g'));
  v_cob public.coberturas;
  v_pac public.patients;
  v_fichas int;
  v_mot text[] := '{}';
  v_est text;
  v_prep text[];
  v_id uuid;
  v_med text;
  v_quita constant text := 'ÁÉÍÓÚÜ';
  v_pone constant text := 'AEIOUU';
begin
  if not public.puede_turnos_web() then raise exception 'Sin permiso.' using errcode = '42501'; end if;
  if _origen not in ('web','whatsapp') then raise exception 'Origen no válido.' using errcode = 'P0001'; end if;
  if v_ape = '' or v_nom = '' or length(v_ape) > 60 or length(v_nom) > 60 then raise exception 'Completá apellido y nombres.' using errcode = 'P0001'; end if;
  if v_dni !~ '^\d{7,8}$' then raise exception 'Revisá el DNI: tiene que tener 7 u 8 números.' using errcode = 'P0001'; end if;
  if _nacimiento is null or _nacimiento > v_hoy or _nacimiento < date '1900-01-01' then raise exception 'Revisá la fecha de nacimiento.' using errcode = 'P0001'; end if;
  v_tel := regexp_replace(regexp_replace(v_tel, '^549?', ''), '^0', '');
  if v_tel !~ '^\d{10}$' then raise exception 'Escribí el celular con característica, sin 0 ni 15.' using errcode = 'P0001'; end if;

  select * into v_cob from public.coberturas c where c.nombre = _cobertura and c.activo;
  if not found then raise exception 'Elegí una cobertura de la lista.' using errcode = 'P0001'; end if;

  perform pg_advisory_xact_lock(hashtext('agenda'), (_fecha - date '2000-01-01'));
  select h.medico into v_med from public.web_horarios(_estudios, _doctor, _fecha, 1) h where h.fecha = _fecha and h.hora = _hora;
  if v_med is null then raise exception 'Ese horario ya no está libre. Elegí otro.' using errcode = 'P0001'; end if;

  if (select count(*) from public.appointments a join public.patients p on p.id = a.patient_id
       where a.origen <> 'secretaria' and a.date >= v_hoy and a.status = 'pending'
         and regexp_replace(coalesce(p.dni,''),'\D','','g') = v_dni) >= 2 then
    raise exception 'Ya hay dos turnos pedidos con ese DNI. Para otro, escribinos por WhatsApp.' using errcode = 'P0001';
  end if;

  select string_agg(e.estudio, ' + ' order by e.orden), array_agg(distinct e.preparacion) filter (where e.preparacion <> '')
    into v_est, v_prep from public.estudios_web e where e.id = any(_estudios);
  -- Indicaciones que se contradicen al combinar estudios: primero se hace el de vejiga llena
  if exists (select 1 from unnest(v_prep) x where x like 'Vejiga llena%') then v_prep := array_remove(v_prep, 'Vení con la vejiga vacía.'); end if;
  if cardinality(v_prep) > 1 then
    v_prep := array(select distinct btrim(replace(x, 'No necesita preparación.', '')) from unnest(v_prep) x where btrim(replace(x, 'No necesita preparación.', '')) <> '');
  end if;

  if v_cob.autorizacion = 'completar' then
    v_mot := v_mot || ('Revisar si ' || v_cob.nombre || ' pide autorización');
  elsif v_cob.autorizacion = 'siempre' or (v_cob.autorizacion = 'algunos' and v_cob.estudios_autorizan && _estudios) then
    v_mot := v_mot || (v_cob.nombre || ' pide autorización para este estudio');
  end if;

  -- Un recién nacido cargado con el DNI de la madre no es la misma persona
  select count(*) into v_fichas from public.patients p where regexp_replace(coalesce(p.dni,''),'\D','','g') = v_dni and not p.dni_materno;
  if v_fichas > 0 then
    select p.* into v_pac from public.patients p
     where regexp_replace(coalesce(p.dni,''),'\D','','g') = v_dni and not p.dni_materno
     order by (select max(a.date) from public.appointments a where a.patient_id = p.id) desc nulls last, p.created_at desc limit 1;
    if v_fichas > 1 then v_mot := v_mot || ('Hay ' || v_fichas || ' fichas con este DNI'); end if;
    if position(translate(v_ape, v_quita, v_pone) in translate(upper(v_pac.name), v_quita, v_pone)) = 0 then
      v_mot := v_mot || ('El nombre no coincide con la ficha. Escribió: ' || v_ape || ' ' || v_nom);
    end if;
    if v_pac.fecha_nacimiento is distinct from _nacimiento then
      v_mot := v_mot || ('Fecha de nacimiento distinta o sin cargar. Escribió: ' || to_char(_nacimiento,'DD/MM/YYYY'));
    end if;
    if right(regexp_replace(coalesce(v_pac.phone,''),'\D','','g'), 10) <> v_tel then
      v_mot := v_mot || ('Teléfono distinto al de la ficha. Escribió: ' || v_tel);
    end if;
  else
    insert into public.patients (dni, dni_tipo, name, apellido, nombres, age, phone, fecha_nacimiento, obra_social)
    values (v_dni, 'DNI', v_ape || ' ' || v_nom, v_ape, v_nom, extract(year from age(v_hoy, _nacimiento))::int, '+549' || v_tel, _nacimiento,
            case when v_cob.autorizacion = 'sin_convenio' then 'Particular' else v_cob.nombre end)
    returning * into v_pac;
  end if;

  insert into public.appointments (patient_id, study_type, status, date, time, doctor_id, origen, cobertura, revision, revision_motivo)
  values (v_pac.id, v_est, 'pending', _fecha, _hora, _doctor, _origen,
          case when v_cob.autorizacion = 'sin_convenio' then 'Particular' else v_cob.nombre end,
          case when cardinality(v_mot) = 0 then 'ok' else 'pendiente' end, nullif(array_to_string(v_mot, E'\n'), ''))
  returning id into v_id;

  -- Al paciente no se le cuenta qué hay en su ficha: solo si queda confirmado o a confirmar.
  return jsonb_build_object('id', v_id, 'confirmado', cardinality(v_mot) = 0, 'fecha', _fecha, 'hora', _hora, 'medico', v_med,
    'estudio', v_est, 'preparacion', to_jsonb(coalesce(v_prep,'{}'::text[])), 'trae', v_cob.trae);
end $$;

revoke all on function public.puede_turnos_web() from public, anon;
revoke all on function public.candado_agenda() from public, anon, authenticated;
revoke all on function public.web_horarios(text[], uuid, date, int) from public, anon;
revoke all on function public.web_reservar(text[], uuid, date, text, text, text, text, text, date, text, text) from public, anon;
grant execute on function public.puede_turnos_web() to authenticated, service_role;
grant execute on function public.web_horarios(text[], uuid, date, int) to authenticated, service_role;
grant execute on function public.web_reservar(text[], uuid, date, text, text, text, text, text, date, text, text) to authenticated, service_role;
