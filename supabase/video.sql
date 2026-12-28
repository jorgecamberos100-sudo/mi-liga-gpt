-- Video de los partidos: transmisión en vivo que la liga vende a sus equipos, jugadas, grabación y estadísticas.
-- PREPARADO, SIN APLICAR. Se corre una vez, después de schema.sql, el día que se encienda (docs/VIDEO-PARTIDOS.md). Se puede repetir sin perder nada.
-- La base es la que decide quién transmite y quién ve: la página solo lo enseña. Para quitarlo todo: supabase/video-quitar.sql.
create table if not exists public.video_servicio (
  league_id text primary key references public.leagues(id) on delete cascade,
  paquetes jsonb not null default '[]', nota text not null default '' check (length(nota) <= 400), updated_at timestamptz not null default now()
);
create table if not exists public.video_pases (
  id uuid primary key default gen_random_uuid(), league_id text not null references public.leagues(id) on delete cascade,
  team_id uuid not null references public.tournament_teams(id) on delete cascade, match_id uuid references public.league_matches(id) on delete cascade,
  paquete text not null check (length(paquete) between 1 and 60), incluye text[] not null check (incluye <@ array['vivo','clips','partido','analisis','jugador']::text[] and cardinality(incluye) > 0),
  precio numeric(10,2) check (precio is null or precio between 0 and 1000000), pagado boolean not null default false,
  desde date not null, hasta date, nota text check (nota is null or length(nota) <= 200), created_by uuid references auth.users(id) on delete set null, created_at timestamptz not null default now(), check (hasta is null or hasta >= desde)
);
create index if not exists video_pases_equipo on public.video_pases (team_id, match_id);
create table if not exists public.video_vivos (
  match_id uuid primary key references public.league_matches(id) on delete cascade, league_id text not null references public.leagues(id) on delete cascade,
  sesion text, pistas text[] not null default '{}', kbps int not null default 1500 check (kbps between 0 and 20000), desde timestamptz not null default now(), hasta timestamptz, latido timestamptz not null default now(), enlace text check (enlace is null or (enlace ~ '^https://' and length(enlace) <= 500)), quien uuid references auth.users(id) on delete set null
);
create table if not exists public.video_viendo (match_id uuid not null references public.league_matches(id) on delete cascade, user_id uuid not null references auth.users(id) on delete cascade, visto timestamptz not null default now(), primary key (match_id, user_id));
create table if not exists public.video_uso (mes text primary key, gb numeric(12,4) not null default 0);
create table if not exists public.video_marcas (
  id uuid primary key, match_id uuid not null references public.league_matches(id) on delete cascade, league_id text not null references public.leagues(id) on delete cascade,
  tipo text not null check (tipo in ('gol','atajada','tiro','fuera','jugada','corner','falta','amarilla','roja','inicia','descanso','segundo','termina','balon')), equipo text check (equipo in ('l','v')),
  jugador text check (jugador is null or length(jugador) <= 80), player_id uuid references public.league_players(id) on delete set null, x real check (x between 0 and 1), y real check (y between 0 and 1), en bigint not null, minuto smallint check (minuto between 0 and 200)
);
create index if not exists video_marcas_partido on public.video_marcas (match_id, en);
create table if not exists public.video_clips (
  id uuid primary key references public.video_marcas(id) on delete cascade, match_id uuid not null references public.league_matches(id) on delete cascade, league_id text not null references public.leagues(id) on delete cascade,
  ruta text not null, dura real not null, peso int not null check (peso between 1 and 52428800), poster text check (poster is null or (poster ~ '^data:image/jpeg;base64,' and length(poster) <= 200000)), created_at timestamptz not null default now()
);
do $$ declare t text; begin foreach t in array array['video_servicio','video_pases','video_vivos','video_viendo','video_uso','video_marcas','video_clips'] loop
  execute format('alter table public.%I enable row level security', t); execute format('revoke all on public.%I from public, anon, authenticated', t); end loop; end $$;   -- nadie toca las tablas: todo pasa por las funciones de abajo

-- ¿Qué puede ver quien pregunta en este partido? Los administradores de la liga, todo. Los de un equipo, lo que ese equipo tenga vigente.
create or replace function public.video_incluye(m uuid) returns text[] language sql stable security definer set search_path = public as $$
  select case when is_league_admin(x.league_id, 'results') then array['vivo','clips','partido','analisis','jugador']
    else coalesce((select array_agg(distinct i) from video_pases p cross join unnest(p.incluye) i join tournament_teams tt on tt.id = p.team_id join league_teams lt on lt.id = tt.link_id and lt.status = 'approved'
      where p.team_id in (x.home_id, x.away_id) and (p.match_id is null or p.match_id = x.id) and p.desde <= league_today(x.league_id) and (p.hasta is null or p.hasta >= league_today(x.league_id)) and is_member(lt.club_id, lt.team_id)), '{}') end
  from league_matches x where x.id = m $$;
create or replace function public.video_de_equipo(m uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from league_matches x join tournament_teams tt on tt.id in (x.home_id, x.away_id) join league_teams lt on lt.id = tt.link_id and lt.status = 'approved' where x.id = m and is_member(lt.club_id, lt.team_id)) $$;
create or replace function public.video_puede_emitir(m uuid) returns boolean language sql stable security definer set search_path = public as $$ select coalesce((select is_league_admin(league_id, 'results') from league_matches where id = m), false) $$;

-- El servicio: paquetes y precios. Los ve la liga y quien está en uno de sus equipos.
create or replace function public.video_servicio_de(l text) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not (is_league_admin(l) or exists (select 1 from league_teams t where t.league_id = l and t.status = 'approved' and is_member(t.club_id, t.team_id))) then raise exception 'Sin permiso'; end if;
  return (select jsonb_build_object('paquetes', paquetes, 'nota', nota) from video_servicio where league_id = l);
end $$;
create or replace function public.video_guarda_servicio(l text, s jsonb) returns void language plpgsql security definer set search_path = public as $$
declare p jsonb;
begin
  if not is_league_admin(l, 'finance') then raise exception 'Sin permiso'; end if;
  if jsonb_typeof(s->'paquetes') is distinct from 'array' or jsonb_array_length(s->'paquetes') not between 1 and 8 or length(s::text) > 8000 then raise exception 'Datos no válidos'; end if;
  for p in select * from jsonb_array_elements(s->'paquetes') loop
    if coalesce(length(trim(p->>'nombre')), 0) not between 2 and 60 or p->>'por' not in ('partido','mes','torneo') or jsonb_typeof(p->'incluye') is distinct from 'array' or jsonb_array_length(p->'incluye') = 0
      or not (array(select jsonb_array_elements_text(p->'incluye')) <@ array['vivo','clips','partido','analisis','jugador']) or (p->>'precio' is not null and (p->>'precio')::numeric not between 0 and 1000000) then raise exception 'Datos no válidos'; end if; end loop;
  insert into video_servicio (league_id, paquetes, nota) values (l, s->'paquetes', coalesce(left(s->>'nota', 400), '')) on conflict (league_id) do update set paquetes = excluded.paquetes, nota = excluded.nota, updated_at = now();
  perform log_action(l, 'video.service', '{}');
end $$;
create or replace function public.video_pases_de(l text) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin if not is_league_admin(l, 'finance') then raise exception 'Sin permiso'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'equipo', team_id, 'partido', match_id, 'paquete', paquete, 'incluye', incluye, 'precio', precio, 'pagado', pagado, 'desde', desde, 'hasta', hasta, 'nota', nota, 'creado', created_at) order by created_at desc) from video_pases where league_id = l), '[]'); end $$;
create or replace function public.video_pon_pase(l text, p jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare e uuid := (p->>'equipo')::uuid; q uuid := nullif(p->>'partido', '')::uuid; r video_pases; tid uuid;
begin
  if not is_league_admin(l, 'finance') then raise exception 'Sin permiso'; end if;
  select tournament_id into tid from tournament_teams where id = e and league_id = l; if tid is null then raise exception 'Equipo no encontrado'; end if;
  if q is not null and not exists (select 1 from league_matches where id = q and e in (home_id, away_id)) then raise exception 'Partido no encontrado'; end if;
  insert into video_pases (id, league_id, team_id, match_id, paquete, incluye, precio, pagado, desde, hasta, nota, created_by)
    values (coalesce(nullif(p->>'id', '')::uuid, gen_random_uuid()), l, e, q, trim(p->>'paquete'), array(select jsonb_array_elements_text(p->'incluye')), (p->>'precio')::numeric, coalesce((p->>'pagado')::boolean, false), coalesce((p->>'desde')::date, league_today(l)), (p->>'hasta')::date, nullif(trim(p->>'nota'), ''), auth.uid())
    on conflict (id) do update set team_id = excluded.team_id, match_id = excluded.match_id, paquete = excluded.paquete, incluye = excluded.incluye, precio = excluded.precio, pagado = excluded.pagado, desde = excluded.desde, hasta = excluded.hasta, nota = excluded.nota where video_pases.league_id = l returning * into r;
  if r.id is null then raise exception 'Sin permiso'; end if; perform log_action(l, 'video.pass', jsonb_build_object('team', e, 'package', r.paquete, 'paid', r.pagado)); return jsonb_build_object('id', r.id);
end $$;
create or replace function public.video_quita_pase(l text, pid uuid) returns void language plpgsql security definer set search_path = public as $$
begin if not is_league_admin(l, 'finance') then raise exception 'Sin permiso'; end if; delete from video_pases where id = pid and league_id = l; perform log_action(l, 'video.pass.remove', jsonb_build_object('pass', pid)); end $$;
create or replace function public.video_uso_de(l text) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin if not is_league_admin(l) then raise exception 'Sin permiso'; end if;
  return jsonb_build_object('gb', coalesce((select gb from video_uso where mes = to_char(league_today(l), 'YYYY-MM')), 0), 'tope', 1000, 'clips', coalesce((select sum(peso) from video_clips where league_id = l), 0)); end $$;

-- La transmisión. La sesión de Cloudflare no se entrega a la página de quien ve: la pide el servidor (cloudflare/vivo.js) con la cuenta de esa persona.
create or replace function public.video_abrir(m uuid, ses text, pistas text[], kb int default null) returns void language plpgsql security definer set search_path = public as $$
declare l text;
begin
  select league_id into l from league_matches where id = m; if l is null or not is_league_admin(l, 'results') then raise exception 'Sin permiso'; end if;
  if ses is not null and ses !~ '^[A-Za-z0-9_-]{8,128}$' then raise exception 'Datos no válidos'; end if;
  insert into video_vivos (match_id, league_id, sesion, pistas, kbps, quien) values (m, l, ses, pistas, coalesce(kb, 1500), auth.uid())
    on conflict (match_id) do update set sesion = excluded.sesion, pistas = excluded.pistas, kbps = coalesce(kb, video_vivos.kbps), hasta = null, latido = now(), quien = auth.uid(), desde = case when video_vivos.hasta is null then video_vivos.desde else now() end;
end $$;
create or replace function public.video_kbps(m uuid, kb int) returns void language plpgsql security definer set search_path = public as $$ begin if not video_puede_emitir(m) then raise exception 'Sin permiso'; end if; update video_vivos set kbps = greatest(0, least(20000, kb)) where match_id = m; end $$;
create or replace function public.video_cerrar(m uuid) returns void language plpgsql security definer set search_path = public as $$ begin if not video_puede_emitir(m) then raise exception 'Sin permiso'; end if; update video_vivos set hasta = now(), sesion = null where match_id = m; delete from video_viendo where match_id = m; end $$;
create or replace function public.video_entrar(m uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare v video_vivos; l text;
begin
  select league_id into l from league_matches where id = m; if l is null then return jsonb_build_object('error', 'no_hay'); end if;
  if not ('vivo' = any (video_incluye(m))) then return jsonb_build_object('error', 'sin_servicio'); end if;
  select * into v from video_vivos where match_id = m; if v.match_id is null or v.hasta is not null or v.sesion is null or v.latido < now() - interval '3 minutes' then return jsonb_build_object('error', 'no_hay'); end if;
  if coalesce((select gb from video_uso where mes = to_char(league_today(l), 'YYYY-MM')), 0) >= 950 then return jsonb_build_object('error', 'lleno'); end if;   -- antes de llegar a lo que ya cobra Cloudflare (1,000 GB)
  insert into video_viendo (match_id, user_id) values (m, auth.uid()) on conflict (match_id, user_id) do update set visto = now();
  return jsonb_build_object('sesion', v.sesion, 'pistas', v.pistas, 'de', md5(v.sesion));
end $$;
create or replace function public.video_latido(m uuid, que text) returns jsonb language plpgsql security definer set search_path = public as $$
declare v video_vivos; s timestamptz; seg numeric;
begin
  if que = 'emite' then if not video_puede_emitir(m) then raise exception 'Sin permiso'; end if; update video_vivos set latido = now() where match_id = m; return jsonb_build_object('viendo', (select count(*) from video_viendo where match_id = m and visto > now() - interval '2 minutes')); end if;
  if not ('vivo' = any (video_incluye(m))) then return jsonb_build_object('fuera', true); end if;
  select * into v from video_vivos where match_id = m; if v.match_id is null or v.hasta is not null then return jsonb_build_object('fin', true); end if;
  select visto into s from video_viendo where match_id = m and user_id = auth.uid() for update; seg := least(90, greatest(0, extract(epoch from now() - coalesce(s, now()))));
  insert into video_viendo (match_id, user_id) values (m, auth.uid()) on conflict (match_id, user_id) do update set visto = now();
  insert into video_uso (mes, gb) values (to_char(league_today(v.league_id), 'YYYY-MM'), v.kbps * seg / 8e6) on conflict (mes) do update set gb = video_uso.gb + excluded.gb;
  return jsonb_build_object('de', md5(v.sesion));
end $$;

-- Lo de un partido para su pantalla. A quien no tiene el servicio solo se le dice que hay video, para que lo pida.
create or replace function public.video_partido(m uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare i text[] := video_incluye(m); v video_vivos; e boolean := video_puede_emitir(m);
begin
  if not e and not video_de_equipo(m) then raise exception 'Sin permiso'; end if; select * into v from video_vivos where match_id = m;
  return jsonb_build_object('emite', e, 'incluye', coalesce(i, '{}'), 'enlace', case when 'partido' = any (i) then v.enlace end,
    'vivo', case when v.match_id is not null then jsonb_build_object('desde', extract(epoch from v.desde) * 1000, 'hasta', case when v.hasta is not null then extract(epoch from v.hasta) * 1000 when v.latido < now() - interval '3 minutes' then extract(epoch from v.latido) * 1000 end, 'solo', v.sesion is null and v.hasta is null) end,
    'hay', jsonb_build_object('marcas', (select count(*) from video_marcas where match_id = m), 'clips', (select count(*) from video_clips where match_id = m)),
    'marcas', case when cardinality(i) > 0 then coalesce((select jsonb_agg(jsonb_build_object('id', id, 'partido', match_id, 'tipo', tipo, 'equipo', equipo, 'jugador', jugador, 'jid', player_id, 'x', x, 'y', y, 'en', en, 'min', minuto) order by en) from video_marcas where match_id = m), '[]') else '[]' end,
    'clips', case when i && array['clips','jugador'] then coalesce((select jsonb_agg(jsonb_build_object('id', id, 'marca', id, 'partido', match_id, 'ruta', ruta, 'dura', dura, 'peso', peso, 'poster', poster)) from video_clips where match_id = m), '[]') else '[]' end);
end $$;
create or replace function public.video_en_vivo() returns jsonb language sql stable security definer set search_path = public as $$ select coalesce(jsonb_agg(match_id), '[]') from video_vivos where hasta is null and latido > now() - interval '3 minutes' and auth.uid() is not null and (is_league_admin(league_id) or video_de_equipo(match_id)) $$;
create or replace function public.video_con_video() returns jsonb language sql stable security definer set search_path = public as $$ select coalesce(jsonb_agg(match_id), '[]') from video_vivos where auth.uid() is not null and (is_league_admin(league_id) or video_de_equipo(match_id)) $$;
create or replace function public.video_marca(m uuid, x jsonb) returns void language plpgsql security definer set search_path = public as $$
declare l text;
begin
  select league_id into l from league_matches where id = m; if l is null or not is_league_admin(l, 'results') then raise exception 'Sin permiso'; end if;
  if (select count(*) from video_marcas where match_id = m) >= 1500 then raise exception 'Datos no válidos'; end if;
  insert into video_marcas (id, match_id, league_id, tipo, equipo, jugador, player_id, x, y, en, minuto)
    values ((x->>'id')::uuid, m, l, x->>'tipo', x->>'equipo', nullif(left(x->>'jugador', 80), ''), (select id from league_players where id = nullif(x->>'jid', '')::uuid and league_id = l), (x->>'x')::real, (x->>'y')::real, (x->>'en')::bigint, (x->>'min')::smallint)
    on conflict (id) do update set tipo = excluded.tipo, equipo = excluded.equipo, jugador = excluded.jugador, player_id = excluded.player_id, x = excluded.x, y = excluded.y, minuto = excluded.minuto where video_marcas.match_id = m;
end $$;
create or replace function public.video_desmarca(m uuid, mid uuid) returns void language plpgsql security definer set search_path = public as $$ begin if not video_puede_emitir(m) then raise exception 'Sin permiso'; end if; delete from video_marcas where id = mid and match_id = m; end $$;
create or replace function public.video_clip(m uuid, c jsonb) returns void language plpgsql security definer set search_path = public as $$
declare l text;
begin
  select league_id into l from league_matches where id = m; if l is null or not is_league_admin(l, 'results') then raise exception 'Sin permiso'; end if;
  if c->>'ruta' is distinct from l || '/' || m || '/' || (c->>'id') || '.mp4' then raise exception 'Datos no válidos'; end if;
  insert into video_clips (id, match_id, league_id, ruta, dura, peso, poster) values ((c->>'id')::uuid, m, l, c->>'ruta', (c->>'dura')::real, (c->>'peso')::int, c->>'poster') on conflict (id) do update set dura = excluded.dura, peso = excluded.peso, poster = excluded.poster where video_clips.match_id = m;
end $$;
create or replace function public.video_enlace(m uuid, u text) returns void language plpgsql security definer set search_path = public as $$
declare l text; begin select league_id into l from league_matches where id = m; if l is null or not is_league_admin(l, 'results') then raise exception 'Sin permiso'; end if;
  insert into video_vivos (match_id, league_id, hasta, enlace) values (m, l, now(), u) on conflict (match_id) do update set enlace = excluded.enlace; end $$;

-- Los clips: espacio privado. Los sube quien captura resultados y los abre solo quien tiene el servicio en ese partido.
insert into storage.buckets (id, name, public) values ('partidos', 'partidos', false) on conflict (id) do nothing;
create or replace function public.video_archivo(ruta text, escribe boolean) returns boolean language plpgsql stable security definer set search_path = public as $$
declare a text[] := string_to_array(ruta, '/'); m uuid;
begin
  if cardinality(a) <> 3 or a[2] !~ '^[0-9a-f-]{36}$' or a[3] !~ '^[0-9a-f-]{36}\.mp4$' then return false; end if; m := a[2]::uuid;
  if not exists (select 1 from league_matches where id = m and league_id = a[1]) then return false; end if;
  return case when escribe then is_league_admin(a[1], 'results') else video_incluye(m) && array['clips','jugador'] end;
end $$;
drop policy if exists partidos_lee on storage.objects; create policy partidos_lee on storage.objects for select using (bucket_id = 'partidos' and video_archivo(name, false));
drop policy if exists partidos_sube on storage.objects; create policy partidos_sube on storage.objects for insert with check (bucket_id = 'partidos' and video_archivo(name, true));
drop policy if exists partidos_cambia on storage.objects; create policy partidos_cambia on storage.objects for update using (bucket_id = 'partidos' and video_archivo(name, true));
drop policy if exists partidos_borra on storage.objects; create policy partidos_borra on storage.objects for delete using (bucket_id = 'partidos' and video_archivo(name, true));

do $$ declare f record; begin for f in select p.oid::regprocedure as s from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'video\_%' loop
  execute format('revoke execute on function %s from public, anon', f.s); execute format('grant execute on function %s to authenticated', f.s); end loop; end $$;
