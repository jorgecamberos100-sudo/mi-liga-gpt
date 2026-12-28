-- Base de datos de la app. Se pega UNA vez en Supabase: SQL Editor > New query > Run.
-- Se puede volver a correr sin riesgo (usa "if not exists" / "or replace").

-- ============ Tablas ============
create table if not exists public.members (
  club_id text not null, team_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  player_id text, display_name text not null,
  role text not null default 'player' check (role in ('admin','player')),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  primary key (club_id, team_id, user_id)
);
-- un nombre del plantel solo lo puede reclamar una cuenta
create unique index if not exists members_one_claim on public.members (club_id, team_id, player_id)
  where player_id is not null and status <> 'rejected';

create table if not exists public.profiles (
  club_id text not null, player_id text not null,
  photo_url text, positions text[], updated_at timestamptz not null default now(),
  primary key (club_id, player_id)
);

create table if not exists public.availability (
  club_id text not null, team_id text not null, match_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  player_id text not null, answer text not null check (answer in ('va','no','duda')),
  updated_at timestamptz not null default now(),
  primary key (club_id, team_id, match_id, user_id)
);

create table if not exists public.results (
  club_id text not null, team_id text not null, match_id text not null,
  score_for smallint not null check (score_for >= 0), score_against smallint not null check (score_against >= 0),
  played text[] not null default '{}', stats jsonb not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (club_id, team_id, match_id)
);

create table if not exists public.attr_votes (
  club_id text not null, team_id text not null,
  voter uuid not null references auth.users(id) on delete cascade, target text not null,
  vel smallint not null check (vel between 1 and 10), tir smallint not null check (tir between 1 and 10),
  pas smallint not null check (pas between 1 and 10), reg smallint not null check (reg between 1 and 10),
  def smallint not null check (def between 1 and 10), fis smallint not null check (fis between 1 and 10),
  updated_at timestamptz not null default now(),
  primary key (club_id, team_id, voter, target)
);

create table if not exists public.match_votes (
  club_id text not null, team_id text not null, match_id text not null,
  voter uuid not null references auth.users(id) on delete cascade, target text not null,
  score smallint not null check (score between 1 and 10),
  primary key (club_id, team_id, match_id, voter, target)
);

create table if not exists public.mvp_votes (
  club_id text not null, team_id text not null, match_id text not null,
  voter uuid not null references auth.users(id) on delete cascade, target text not null,
  primary key (club_id, team_id, match_id, voter)
);

-- ============ Ayudas de permisos ============
-- Verificación en dos pasos (código de una app como Google Authenticator; viene gratis en Supabase).
-- Quien la activó solo actúa como administrador (de liga o de equipo) si entró CON el código: así, aunque alguien sepa su
-- contraseña, no puede tocar nada. Quien no la ha activado sigue igual que siempre.
create or replace function public.mfa_ok() returns boolean
language sql stable security definer set search_path = public, auth as $$
  select coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
      or not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified') $$;
create or replace function public.is_member(c text, t text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from members where club_id = c and team_id = t and user_id = auth.uid() and status = 'approved') $$;

create or replace function public.is_admin(c text, t text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from members where club_id = c and team_id = t and user_id = auth.uid() and status = 'approved' and role = 'admin')
    and public.mfa_ok() $$;

create or replace function public.my_player(c text, t text) returns text
language sql stable security definer set search_path = public as $$
  select player_id from members where club_id = c and team_id = t and user_id = auth.uid() and status = 'approved' $$;

-- ============ Funciones que usa la app ============
-- Pedir entrada a un equipo. La primera cuenta de un equipo sin administrador queda como administrador.
create or replace function public.join_team(c text, t text, pid text, nm text) returns text
language plpgsql security definer set search_path = public as $$
declare has_admin boolean; r text; s text;
begin
  if auth.uid() is null then raise exception 'Inicia sesión primero'; end if;
  if nm is null or length(trim(nm)) < 2 then raise exception 'Escribe tu nombre'; end if;
  select exists (select 1 from members where club_id = c and team_id = t and role = 'admin' and status = 'approved') into has_admin;
  r := case when has_admin then 'player' else 'admin' end;
  s := case when has_admin then 'pending' else 'approved' end;
  insert into members (club_id, team_id, user_id, player_id, display_name, role, status)
  values (c, t, auth.uid(), nullif(pid, ''), left(trim(nm), 60), r, s)
  on conflict (club_id, team_id, user_id) do update
    set player_id = excluded.player_id, display_name = excluded.display_name
    where members.status = 'pending';
  select status into s from members where club_id = c and team_id = t and user_id = auth.uid();
  return s;
end $$;

-- Nombres del plantel que ya tienen dueño (para no mostrarlos al elegir).
create or replace function public.claimed(c text, t text) returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(player_id), '{}') from members
  where club_id = c and team_id = t and player_id is not null and status <> 'rejected' $$;

-- Votos del equipo sin decir quién votó (cada votante aparece con un código que no se puede rastrear).
create or replace function public.team_votes(c text, t text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_member(c, t) then return jsonb_build_object('attr','[]'::jsonb,'rating','[]'::jsonb,'mvp','[]'::jsonb); end if;
  return jsonb_build_object(
    'attr', coalesce((select jsonb_agg(jsonb_build_object('voter', left(md5(voter::text || c || t), 8), 'target', target, 'vel', vel, 'tir', tir, 'pas', pas, 'reg', reg, 'def', def, 'fis', fis)) from attr_votes where club_id = c and team_id = t), '[]'),
    'rating', coalesce((select jsonb_agg(jsonb_build_object('match', match_id, 'voter', left(md5(voter::text || c || t), 8), 'target', target, 'score', score)) from match_votes where club_id = c and team_id = t), '[]'),
    'mvp', coalesce((select jsonb_agg(jsonb_build_object('match', match_id, 'voter', left(md5(voter::text || c || t), 8), 'target', target)) from mvp_votes where club_id = c and team_id = t), '[]'));
end $$;

-- Disponibilidad con nombres (solo miembros aprobados).
create or replace function public.team_availability(c text, t text) returns setof public.availability
language sql stable security definer set search_path = public as $$
  select * from availability where club_id = c and team_id = t and is_member(c, t) $$;

-- ============ Permisos por fila (RLS) ============
alter table public.members enable row level security;
alter table public.profiles enable row level security;
alter table public.availability enable row level security;
alter table public.results enable row level security;
alter table public.attr_votes enable row level security;
alter table public.match_votes enable row level security;
alter table public.mvp_votes enable row level security;

-- members: cada quien ve la suya; el admin ve y decide las de su equipo
drop policy if exists members_read on public.members;
create policy members_read on public.members for select using (user_id = auth.uid() or is_admin(club_id, team_id));
drop policy if exists members_decide on public.members;
create policy members_decide on public.members for update using (is_admin(club_id, team_id)) with check (is_admin(club_id, team_id));

-- profiles: lectura pública; cada jugador edita el suyo; el admin edita los de su club
drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select using (true);
drop policy if exists profiles_write on public.profiles;
create policy profiles_write on public.profiles for all
  using (exists (select 1 from members m where m.club_id = profiles.club_id and m.user_id = auth.uid() and m.status = 'approved' and (m.player_id = profiles.player_id or m.role = 'admin')))
  with check (exists (select 1 from members m where m.club_id = profiles.club_id and m.user_id = auth.uid() and m.status = 'approved' and (m.player_id = profiles.player_id or m.role = 'admin')));

-- availability: cada miembro escribe y lee solo la suya (la lista completa sale por team_availability)
drop policy if exists avail_own on public.availability;
create policy avail_own on public.availability for all
  using (user_id = auth.uid()) with check (user_id = auth.uid() and is_member(club_id, team_id) and player_id = my_player(club_id, team_id));

-- results: lectura pública; solo el admin escribe
drop policy if exists results_read on public.results;
create policy results_read on public.results for select using (true);
drop policy if exists results_write on public.results;
create policy results_write on public.results for all using (is_admin(club_id, team_id)) with check (is_admin(club_id, team_id));

-- votos: cada quien ve y escribe solo los suyos, nunca a sí mismo
drop policy if exists attr_own on public.attr_votes;
create policy attr_own on public.attr_votes for all using (voter = auth.uid())
  with check (voter = auth.uid() and is_member(club_id, team_id) and target <> coalesce(my_player(club_id, team_id), ''));

drop policy if exists mv_own on public.match_votes;
create policy mv_own on public.match_votes for all using (voter = auth.uid())
  with check (voter = auth.uid() and is_member(club_id, team_id) and target <> coalesce(my_player(club_id, team_id), '')
    and exists (select 1 from results r where r.club_id = match_votes.club_id and r.team_id = match_votes.team_id and r.match_id = match_votes.match_id
                and my_player(club_id, team_id) = any (r.played) and target = any (r.played)));

drop policy if exists mvp_own on public.mvp_votes;
create policy mvp_own on public.mvp_votes for all using (voter = auth.uid())
  with check (voter = auth.uid() and is_member(club_id, team_id) and target <> coalesce(my_player(club_id, team_id), '')
    and exists (select 1 from results r where r.club_id = mvp_votes.club_id and r.team_id = mvp_votes.team_id and r.match_id = mvp_votes.match_id
                and my_player(club_id, team_id) = any (r.played) and target = any (r.played)));

-- ============ Fotos ============
insert into storage.buckets (id, name, public) values ('photos', 'photos', true) on conflict (id) do nothing;
drop policy if exists photos_read on storage.objects;
create policy photos_read on storage.objects for select using (bucket_id = 'photos');
drop policy if exists photos_write on storage.objects;
create policy photos_write on storage.objects for insert with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists photos_update on storage.objects;
create policy photos_update on storage.objects for update using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- ============ Permisos de acceso ============
grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.results to anon, authenticated;
grant select, insert, update, delete on public.members, public.profiles, public.availability, public.results,
  public.attr_votes, public.match_votes, public.mvp_votes to authenticated;
revoke insert, delete on public.members from authenticated;   -- entrar solo por join_team
revoke insert, update, delete on public.profiles, public.results from anon;
grant execute on function public.join_team(text,text,text,text), public.claimed(text,text),
  public.team_votes(text,text), public.team_availability(text,text) to authenticated;
grant execute on function public.claimed(text,text) to anon;

-- ============ Pagos ============
-- El jugador reporta su pago con comprobante (queda pendiente); el administrador lo aprueba con un toque.
-- El administrador también registra pagos en efectivo, uniformes y lo que se paga a la liga (kind = 'salida').
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  club_id text not null, team_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  player_id text,
  kind text not null check (kind in ('cuota','uniforme','salida')),
  item text,
  amount numeric(10,2) not null check (amount > 0 and amount <= 50000),
  detail text check (detail is null or length(detail) <= 120),
  receipt text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index if not exists payments_team on public.payments (club_id, team_id, status);

-- Pagos aprobados, sin comprobantes ni cuentas (para que cualquiera vea las cuentas del equipo).
create or replace function public.team_paid(c text, t text)
returns table (kind text, item text, player_id text, amount numeric, detail text, decided_at timestamptz)
language sql stable security definer set search_path = public as $$
  select kind, item, player_id, amount, detail, decided_at from payments
  where club_id = c and team_id = t and status = 'approved' order by decided_at $$;

alter table public.payments enable row level security;
drop policy if exists pay_read on public.payments;
create policy pay_read on public.payments for select using (user_id = auth.uid() or is_admin(club_id, team_id));
drop policy if exists pay_insert on public.payments;
create policy pay_insert on public.payments for insert with check (
  user_id = auth.uid() and (
    is_admin(club_id, team_id)
    or (status = 'pending' and decided_at is null and kind in ('cuota','uniforme')
        and is_member(club_id, team_id) and player_id = my_player(club_id, team_id))));
drop policy if exists pay_decide on public.payments;
create policy pay_decide on public.payments for update using (is_admin(club_id, team_id)) with check (is_admin(club_id, team_id));

grant select, insert, update on public.payments to authenticated;
grant execute on function public.team_paid(text,text) to anon, authenticated;

-- Comprobantes: privados. Ruta club/equipo/usuario/archivo. Los ve quien lo subió y el administrador.
insert into storage.buckets (id, name, public) values ('receipts', 'receipts', false) on conflict (id) do nothing;
drop policy if exists receipts_write on storage.objects;
create policy receipts_write on storage.objects for insert with check (
  bucket_id = 'receipts' and (storage.foldername(name))[3] = auth.uid()::text
  and is_member((storage.foldername(name))[1], (storage.foldername(name))[2]));
drop policy if exists receipts_read on storage.objects;
create policy receipts_read on storage.objects for select using (
  bucket_id = 'receipts' and ((storage.foldername(name))[3] = auth.uid()::text
  or is_admin((storage.foldername(name))[1], (storage.foldername(name))[2])));

-- ============ Cuentas, planes y ligas (etapa 1 del producto) ============
-- Una cuenta puede organizar equipos, ligas o ambos. Los planes y sus límites viven en la tabla
-- "plans": se cambian ahí (Table Editor de Supabase) sin tocar la app.
-- Precios decididos (nov 2026, modelo de negocio con la competencia verificada en vivo):
-- Free $0, Pro Equipo $49/mes, Pro Liga $999/mes, Liga + Equipos $1,499/mes,
-- Enterprise desde $4,999/mes (por cotización). Anual = mensual x 12. El cobro
-- (Stripe/PayPal) aún no existe: las suscripciones las crea la plataforma (manual).
-- La suscripción a la plataforma (subscriptions) está separada de las finanzas internas (payments).

create table if not exists public.accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  roles text[] not null default '{}' check (roles <@ array['team','league']::text[]),
  created_at timestamptz not null default now()
);

create table if not exists public.plans (
  id text primary key,
  audience text not null check (audience in ('team','league')),
  name text not null,
  tier smallint not null default 0,                 -- 0 = gratis; el mayor gana si hay varias suscripciones
  features text[] not null default '{}',            -- funciones habilitadas (ver app/plans.js)
  limits jsonb not null default '{}',               -- ej. {"teams": 1, "players": 30}; null = sin límite
  price_monthly numeric(10,2), price_annual numeric(10,2),  -- vacíos hasta decidir precios
  is_default boolean not null default false,        -- plan que recibe quien no tiene suscripción
  active boolean not null default true
);
insert into public.plans (id, audience, name, tier, features, limits, price_monthly, price_annual, is_default) values
  ('team-free', 'team', 'Equipo Gratis', 0,
     array['roster','attendance','matches','lineup'], '{"teams": 1, "players": 30}', 0, 0, true),
  ('team-pro', 'team', 'Equipo Pro', 1,
     array['roster','attendance','matches','lineup','ratings','finance','receipts','stats','themes','share_capture'], '{"teams": 5, "players": null}', 49, 588, false),
  ('league-free', 'league', 'Liga Gratis', 0,
     array['league_panel','tournaments','schedule','standings'], '{"tournaments": 1, "admins": 2, "pro_teams_included": 0}', 0, 0, true),
  ('league-pro', 'league', 'Liga Pro', 2,
     array['league_panel','tournaments','schedule','standings','sanctions','league_finance','registration','credentials','public_page','actas','team_pro_grant'], '{"tournaments": null, "admins": 5, "pro_teams_included": 0}', 999, 11988, false),
  ('league-plus', 'league', 'Liga + Equipos', 3,
     array['league_panel','tournaments','schedule','standings','sanctions','league_finance','registration','credentials','public_page','actas','team_pro_grant'], '{"tournaments": null, "admins": 10, "pro_teams_included": null}', 1499, 17988, false),
  ('league-enterprise', 'league', 'Enterprise', 4,
     array['league_panel','tournaments','schedule','standings','sanctions','league_finance','registration','credentials','public_page','actas','team_pro_grant'], '{"tournaments": null, "admins": null, "pro_teams_included": null}', 4999, 59988, false)
on conflict (id) do nothing;

-- subject: 'team' -> 'club/equipo'; 'league' -> id de la liga. source 'league' = Pro pagado por la liga.
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  subject_type text not null check (subject_type in ('team','league')),
  subject_id text not null,
  plan_id text not null references public.plans(id),
  period text check (period in ('monthly','annual')),
  source text not null default 'direct' check (source in ('direct','league','manual','trial')),
  granted_by text,                                  -- liga que lo otorga cuando source = 'league'
  status text not null default 'active' check (status in ('active','past_due','canceled')),
  starts_at timestamptz not null default now(), ends_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists subs_subject on public.subscriptions (subject_type, subject_id, status);

create table if not exists public.leagues (
  id text primary key,
  name text not null check (length(trim(name)) between 2 and 80),
  owner uuid not null references auth.users(id),
  settings jsonb not null default '{}',             -- reglamento, precios, conceptos de cobro, marca…
  created_at timestamptz not null default now()
);

-- Administradores de la liga. owner = superadministrador; perms '*' = todo.
create table if not exists public.league_admins (
  league_id text not null references public.leagues(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'admin' check (role in ('owner','admin')),
  perms text[] not null default '{}',
  status text not null default 'active' check (status in ('active','revoked')),
  created_at timestamptz not null default now(),
  primary key (league_id, user_id)
);

create or replace function public.is_league_admin(l text, perm text default null) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from league_admins where league_id = l and user_id = auth.uid() and status = 'active'
    and (role = 'owner' or perm is null or '*' = any (perms) or perm = any (perms)))
    and public.mfa_ok() $$;

-- Elegir qué organiza la cuenta (se puede tener ambos).
create or replace function public.set_roles(r text[]) returns text[]
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Inicia sesión primero'; end if;
  insert into accounts (user_id, roles) values (auth.uid(), coalesce(r, '{}'))
  on conflict (user_id) do update set roles = excluded.roles;
  return r;
end $$;

-- Crear liga: queda como superadministrador quien la crea.
create or replace function public.create_league(nm text) returns text
language plpgsql security definer set search_path = public as $$
declare base text; lid text; n int := 1;
begin
  if auth.uid() is null then raise exception 'Inicia sesión primero'; end if;
  if nm is null or length(trim(nm)) < 2 then raise exception 'Escribe el nombre de la liga'; end if;
  base := trim(both '-' from regexp_replace(lower(translate(trim(nm), 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunaeiouun')), '[^a-z0-9]+', '-', 'g'));
  if base in ('', 'cuenta', 'liga') then base := 'liga'; end if;
  lid := left(base, 40);
  while exists (select 1 from leagues where id = lid) loop n := n + 1; lid := left(base, 36) || '-' || n; end loop;
  insert into leagues (id, name, owner) values (lid, left(trim(nm), 80), auth.uid());
  insert into league_admins (league_id, user_id, role, perms) values (lid, auth.uid(), 'owner', array['*']);
  insert into accounts (user_id, roles) values (auth.uid(), array['league'])
  on conflict (user_id) do update set roles = (select array(select distinct unnest(accounts.roles || array['league'])));
  return lid;
end $$;

-- Equipos que administro y ligas donde soy administrador.
create or replace function public.my_teams() returns table (club_id text, team_id text)
language sql stable security definer set search_path = public as $$
  select club_id, team_id from members where user_id = auth.uid() and status = 'approved' and role = 'admin' order by created_at $$;

create or replace function public.my_leagues() returns table (id text, name text, role text)
language sql stable security definer set search_path = public as $$
  select l.id, l.name, a.role from leagues l join league_admins a on a.league_id = l.id
  where a.user_id = auth.uid() and a.status = 'active' order by l.created_at $$;

-- Plan vigente de un equipo o liga (el de mayor nivel entre sus suscripciones activas, o el gratuito).
create or replace function public.entitlement(st text, sid text) returns jsonb
language sql stable security definer set search_path = public as $$
  select to_jsonb(p) || jsonb_build_object('source', coalesce(s.source, 'default'), 'period', s.period, 'ends_at', s.ends_at)
  from plans p left join lateral (
    select * from subscriptions x where x.subject_type = st and x.subject_id = sid and x.plan_id = p.id
      and x.status = 'active' and (x.ends_at is null or x.ends_at > now()) limit 1) s on true
  where p.audience = st and p.active and (s.id is not null or p.is_default)
  order by (s.id is not null) desc, p.tier desc limit 1 $$;

alter table public.accounts enable row level security;
alter table public.plans enable row level security;
alter table public.subscriptions enable row level security;
alter table public.leagues enable row level security;
alter table public.league_admins enable row level security;

drop policy if exists acc_own on public.accounts;
create policy acc_own on public.accounts for select using (user_id = auth.uid());
drop policy if exists plans_read on public.plans;
create policy plans_read on public.plans for select using (active);
drop policy if exists subs_read on public.subscriptions;
create policy subs_read on public.subscriptions for select using (
  (subject_type = 'league' and is_league_admin(subject_id))
  or (subject_type = 'team' and is_admin(split_part(subject_id, '/', 1), split_part(subject_id, '/', 2))));
drop policy if exists leagues_read on public.leagues;
create policy leagues_read on public.leagues for select using (is_league_admin(id));
drop policy if exists leagues_edit on public.leagues;   -- ya no hay escritura directa: todo cambio pasa por funciones que validan (hallazgo de la revisión)
drop policy if exists ladm_read on public.league_admins;
create policy ladm_read on public.league_admins for select using (user_id = auth.uid() or is_league_admin(league_id, 'admins'));

-- Altas solo por funciones; suscripciones solo desde el servidor (nadie se da Pro solo).
grant select on public.accounts, public.subscriptions, public.leagues, public.league_admins to authenticated;
revoke update, insert, delete on public.leagues from authenticated, anon;
grant select on public.plans to anon, authenticated;
grant execute on function public.set_roles(text[]), public.create_league(text), public.my_teams(), public.my_leagues(),
  public.entitlement(text,text), public.is_league_admin(text,text) to authenticated;

-- ============ Equipos en la base de datos (etapa 2) ============
-- Los equipos que se crean en la app viven aquí, con la MISMA forma que los archivos de data/clubs.
-- La app lee primero los archivos (Diablos y el club de ejemplo) y, si no existe, la base.
create table if not exists public.club_docs (
  id text primary key,
  owner uuid not null references auth.users(id),
  club jsonb not null,                              -- como club.json
  players jsonb not null default '[]',              -- como players.json
  created_at timestamptz not null default now()
);
create table if not exists public.team_docs (
  club_id text not null references public.club_docs(id) on delete cascade,
  team_id text not null,
  data jsonb not null,                              -- como teams/<equipo>.json
  primary key (club_id, team_id)
);
alter table public.club_docs enable row level security;
alter table public.team_docs enable row level security;
drop policy if exists club_docs_read on public.club_docs;
create policy club_docs_read on public.club_docs for select using (true);
drop policy if exists team_docs_read on public.team_docs;
create policy team_docs_read on public.team_docs for select using (true);
grant select on public.club_docs to anon, authenticated;   -- escribir solo por funciones
revoke select, insert, update, delete on public.team_docs from anon, authenticated;   -- el equipo se lee con team_doc(): las finanzas no son públicas por omisión

create or replace function public.slugify(s text) returns text language sql immutable as $$
  select trim(both '-' from regexp_replace(lower(translate(trim(s), 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunaeiouun')), '[^a-z0-9]+', '-', 'g')) $$;

-- Cuántos equipos puede administrar esta cuenta: el mayor límite "teams" entre sus planes (sin dato = sin límite).
create or replace function public.team_cap() returns int
language sql stable security definer set search_path = public as $$
  select greatest(
    coalesce((select (limits->>'teams')::int from plans where id = 'team-free'), 1),
    coalesce((select max(coalesce((entitlement('team', m.club_id || '/' || m.team_id)->'limits'->>'teams')::int, 1000000))
              from members m where m.user_id = auth.uid() and m.status = 'approved' and m.role = 'admin'), 0)) $$;

-- Crear equipo: queda como administrador quien lo crea. fmt = jugadores por lado (hoy 7 u 11).
create or replace function public.create_team(nm text, fmt int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare base text; cid text; n int := 1; who text;
begin
  if auth.uid() is null then raise exception 'Inicia sesión primero'; end if;
  if nm is null or length(trim(nm)) < 2 then raise exception 'Escribe el nombre del equipo'; end if;
  if fmt not in (7, 11) then raise exception 'Elige el formato del equipo'; end if;
  if (select count(*) from members where user_id = auth.uid() and status = 'approved' and role = 'admin') >= team_cap()
    then raise exception 'Ya tienes el máximo de equipos de tu plan'; end if;
  base := slugify(nm);
  if base in ('', 'cuenta', 'liga', 'diablos', 'ejemplo') then base := 'equipo'; end if;
  cid := left(base, 40);
  while exists (select 1 from club_docs where id = cid) or cid in ('cuenta', 'liga', 'diablos', 'ejemplo') loop n := n + 1; cid := left(base, 36) || '-' || n; end loop;
  insert into club_docs (id, owner, club) values (cid, auth.uid(), jsonb_build_object(
    'id', cid, 'name', left(trim(nm), 60), 'shortName', left(trim(nm), 24), 'crest', '', 'contact', 'el administrador',
    'teams', jsonb_build_array(jsonb_build_object('id', 'principal', 'name', 'Principal')),
    'theme', jsonb_build_object('colors', jsonb_build_object('bg', '#0e1110', 'panel', '#151a18', 'raise', '#1c2321', 'line', '#2a3330',
      'text', '#ffffff', 'muted', '#a0aaa6', 'primary', '#1f9d61', 'primarySoft', '#3fd18a', 'onPrimary', '#ffffff'), 'card', 'escudo', 'pattern', 'franjas')));
  insert into team_docs (club_id, team_id, data) values (cid, 'principal', jsonb_build_object(
    'id', 'principal', 'name', 'Principal', 'competition', '', 'format', fmt, 'roster', '[]'::jsonb, 'matches', '[]'::jsonb, 'evaluations', '[]'::jsonb, 'lineups', '[]'::jsonb));
  select coalesce(nullif(split_part(email, '@', 1), ''), 'Administrador') into who from auth.users where id = auth.uid();
  insert into members (club_id, team_id, user_id, display_name, role, status) values (cid, 'principal', auth.uid(), left(who, 60), 'admin', 'approved');
  return jsonb_build_object('club', cid, 'team', 'principal');
end $$;

-- Agregar un jugador al plantel (sin que tenga cuenta). Respeta el límite "players" del plan del equipo.
create or replace function public.add_player(c text, t text, nm text, num text, pos text) returns text
language plpgsql security definer set search_path = public as $$
declare pid text; lim int; cnt int;
begin
  if not is_admin(c, t) then raise exception 'Sin permiso'; end if;
  if nm is null or length(trim(nm)) < 2 then raise exception 'Escribe el nombre del jugador'; end if;
  if pos is not null and pos <> '' and pos not in ('POR','LAT','DFC','MCD','MCO','EXT','DC') then raise exception 'Posición no válida'; end if;
  select jsonb_array_length(data->'roster') into cnt from team_docs where club_id = c and team_id = t;
  if cnt is null then raise exception 'Este equipo se administra desde archivos'; end if;
  lim := (entitlement('team', c || '/' || t)->'limits'->>'players')::int;
  if lim is not null and cnt >= lim then raise exception 'Tu plan llegó al límite de jugadores'; end if;
  select 'p' || (jsonb_array_length(players) + 1) into pid from club_docs where id = c;
  update club_docs set players = players || jsonb_build_array(jsonb_build_object('id', pid, 'name', left(trim(nm), 40),
    'positions', case when coalesce(pos, '') = '' then '[]'::jsonb else jsonb_build_array(pos) end, 'photo', null, 'attrs', null)) where id = c;
  update team_docs set data = jsonb_set(data, '{roster}', (data->'roster') || jsonb_build_array(jsonb_build_object('player', pid, 'number', left(coalesce(num, ''), 3))))
    where club_id = c and team_id = t;
  return pid;
end $$;

grant execute on function public.create_team(text,int), public.add_player(text,text,text,text,text), public.team_cap() to authenticated;

-- ============ Etapa 3 del producto: invitaciones, vinculación y Pro por contrato de liga ============
-- Importante: en Supabase las tablas nuevas de "public" nacen con permisos amplios; por eso TODAS llevan RLS
-- y solo las funciones de abajo (security definer) escriben. Los contratos los administra la plataforma
-- (SQL Editor / servidor), nunca la app: nadie puede darse cupos de Pro.

-- Bitácora de acciones administrativas (se llena solo por log_action; nadie la edita ni la borra desde la app).
create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  league_id text references public.leagues(id) on delete cascade,
  actor uuid references auth.users(id) on delete set null,
  action text not null, detail jsonb not null default '{}',
  at timestamptz not null default now()
);
create index if not exists audit_league on public.audit_log (league_id, at desc);
alter table public.audit_log enable row level security;
drop policy if exists audit_read on public.audit_log;
create policy audit_read on public.audit_log for select using (is_league_admin(league_id, 'audit'));
grant select on public.audit_log to authenticated;

create or replace function public.log_action(l text, a text, d jsonb default '{}') returns void
language sql security definer set search_path = public as $$
  insert into audit_log (league_id, actor, action, detail) values (l, auth.uid(), a, coalesce(d, '{}')) $$;
revoke all on function public.log_action(text,text,jsonb) from public, anon, authenticated;

-- Contrato de la liga con la plataforma: cuántos equipos con Pro incluye y hasta cuándo. Sin precios aquí.
create table if not exists public.league_contracts (
  league_id text primary key references public.leagues(id) on delete cascade,
  pro_slots int not null default 0 check (pro_slots >= 0),
  pro_plan text not null default 'team-pro' references public.plans(id),
  status text not null default 'active' check (status in ('active','paused','canceled')),
  starts_at timestamptz not null default now(), ends_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.league_contracts enable row level security;
drop policy if exists contracts_read on public.league_contracts;
create policy contracts_read on public.league_contracts for select using (is_league_admin(league_id));
grant select on public.league_contracts to authenticated;

-- Códigos de invitación. El código es largo y aleatorio (48 bits); además hay límite de intentos fallidos.
create table if not exists public.league_invites (
  code text primary key,
  league_id text not null references public.leagues(id) on delete cascade,
  label text, max_uses int check (max_uses is null or max_uses > 0), uses int not null default 0,
  expires_at timestamptz, active boolean not null default true,
  created_by uuid references auth.users(id), created_at timestamptz not null default now()
);
alter table public.league_invites enable row level security;
drop policy if exists invites_read on public.league_invites;
create policy invites_read on public.league_invites for select using (is_league_admin(league_id, 'teams'));
grant select on public.league_invites to authenticated;

create table if not exists public.invite_attempts (
  user_id uuid not null, at timestamptz not null default now()
);
create index if not exists invite_attempts_user on public.invite_attempts (user_id, at desc);
alter table public.invite_attempts enable row level security;   -- sin políticas: solo las funciones la usan

-- Equipos vinculados a una liga. La historia se conserva (removed / left / rejected), nunca se borra.
create table if not exists public.league_teams (
  id uuid primary key default gen_random_uuid(),
  league_id text not null references public.leagues(id) on delete cascade,
  club_id text not null, team_id text not null, team_name text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected','removed','left')),
  pro boolean not null default false,
  invite_code text, requested_by uuid references auth.users(id), requested_at timestamptz not null default now(),
  decided_by uuid references auth.users(id), decided_at timestamptz
);
create unique index if not exists league_teams_open on public.league_teams (league_id, club_id, team_id) where status in ('pending','approved');
create index if not exists league_teams_team on public.league_teams (club_id, team_id);
alter table public.league_teams enable row level security;
drop policy if exists lteams_read on public.league_teams;
create policy lteams_read on public.league_teams for select using (is_league_admin(league_id, 'teams') or is_admin(club_id, team_id));
grant select on public.league_teams to authenticated;

-- Equipos que hoy reciben Pro de su liga: aprobados, con Pro, contrato vigente y dentro del cupo
-- (si el cupo baja, conservan Pro los más antiguos). Interna: no la puede llamar la app.
create or replace function public.league_pro_teams(l text default null)
returns table (league_id text, club_id text, team_id text)
language sql stable security definer set search_path = public as $$
  select r.league_id, r.club_id, r.team_id from (
    select lt.*, row_number() over (partition by lt.league_id order by lt.decided_at, lt.id) rn
    from league_teams lt where lt.status = 'approved' and lt.pro and (l is null or lt.league_id = l)) r
  join league_contracts c on c.league_id = r.league_id
  where c.status = 'active' and (c.ends_at is null or c.ends_at > now()) and c.starts_at <= now() and r.rn <= c.pro_slots $$;
revoke all on function public.league_pro_teams(text) from public, anon, authenticated;

-- Los planes están apagados: cada equipo y cada liga tienen todas las funciones, sin límites ni precios (igual que FUNCIONES.planes en app/config.js).
-- El día que se quieran vender planes: cambiar false por true aquí y en config.js.
create or replace function public.planes_activos() returns boolean language sql immutable as $$ select false $$;

-- El plan vigente de un equipo o liga: el de mayor nivel entre suscripción propia, Pro de liga y el plan gratuito.
-- A igualdad de nivel gana la suscripción propia, así el Pro propio se conserva si la liga lo retira.
create or replace function public.entitlement(st text, sid text) returns jsonb
language sql stable security definer set search_path = public as $$
  with cands as (
    select x.plan_id, x.source, x.period, x.ends_at, null::text as league_id, 0 as pri
    from subscriptions x where x.subject_type = st and x.subject_id = sid and x.status = 'active' and (x.ends_at is null or x.ends_at > now())
    union all
    select c.pro_plan, 'league', null, c.ends_at, p.league_id, 1
    from league_pro_teams() p join league_contracts c on c.league_id = p.league_id
    where st = 'team' and p.club_id || '/' || p.team_id = sid)
  select case when st in ('team', 'league') and not planes_activos()
    then jsonb_build_object('id', 'completo', 'audience', st, 'features', (select jsonb_agg(distinct f) from plans p, unnest(p.features) f where p.audience = st), 'limits', '{}'::jsonb, 'source', 'completo')
    else (select to_jsonb(p) || jsonb_build_object('source', coalesce(s.source, 'default'), 'period', s.period, 'ends_at', s.ends_at, 'league_id', s.league_id)
      from plans p left join cands s on s.plan_id = p.id
      where p.audience = st and p.active and (s.plan_id is not null or p.is_default)
      order by (s.plan_id is not null) desc, p.tier desc, s.pri asc limit 1) end $$;

-- ---- Operaciones de la liga ----
create or replace function public.create_invite(l text, lbl text, max_uses int default null, days int default null) returns text
language plpgsql security definer set search_path = public as $$
declare raw text; code text;
begin
  if not is_league_admin(l, 'teams') then raise exception 'Sin permiso'; end if;
  if max_uses is not null and max_uses < 1 then raise exception 'Datos no válidos'; end if;
  raw := upper(substr(md5(gen_random_uuid()::text || clock_timestamp()::text), 1, 12));
  code := substr(raw, 1, 4) || '-' || substr(raw, 5, 4) || '-' || substr(raw, 9, 4);
  insert into league_invites (code, league_id, label, max_uses, expires_at, created_by)
  values (code, l, nullif(left(trim(coalesce(lbl, '')), 60), ''), max_uses, case when days is null then null else now() + make_interval(days => days) end, auth.uid());
  perform log_action(l, 'invite.create', jsonb_build_object('code_end', right(code, 4), 'max_uses', max_uses));
  return code;
end $$;

create or replace function public.revoke_invite(l text, c text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_league_admin(l, 'teams') then raise exception 'Sin permiso'; end if;
  update league_invites set active = false where league_id = l and code = c;
  perform log_action(l, 'invite.revoke', jsonb_build_object('code_end', right(c, 4)));
end $$;

-- El delegado pide vincular su equipo con un código. Un código malo devuelve {error} (sin excepción)
-- para que el intento quede contado; tras 8 fallos en una hora se bloquea un rato.
create or replace function public.request_link(p_code text, c text, t text, nm text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare inv league_invites; tname text; cid text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
begin
  if auth.uid() is null then raise exception 'Inicia sesión primero'; end if;
  if not is_admin(c, t) then raise exception 'Sin permiso'; end if;
  if (select count(*) from invite_attempts where user_id = auth.uid() and at > now() - interval '1 hour') >= 8 then
    return jsonb_build_object('error', 'throttled');
  end if;
  select * into inv from league_invites i
   where i.code = substr(cid, 1, 4) || '-' || substr(cid, 5, 4) || '-' || substr(cid, 9, 4) and i.active
     and (i.expires_at is null or i.expires_at > now()) and (i.max_uses is null or i.uses < i.max_uses);
  if inv.code is null then
    insert into invite_attempts (user_id) values (auth.uid());
    return jsonb_build_object('error', 'invalid');
  end if;
  if exists (select 1 from league_teams where league_id = inv.league_id and club_id = c and team_id = t and status in ('pending','approved')) then
    return jsonb_build_object('error', 'duplicate');
  end if;
  select club->>'name' into tname from club_docs where id = c;
  tname := coalesce(tname, nullif(left(trim(coalesce(nm, '')), 60), ''), c);
  insert into league_teams (league_id, club_id, team_id, team_name, invite_code, requested_by) values (inv.league_id, c, t, tname, inv.code, auth.uid());
  update league_invites set uses = uses + 1 where code = inv.code;
  return jsonb_build_object('ok', true, 'league', (select name from leagues where id = inv.league_id));
end $$;

-- La liga aprueba o rechaza. Al aprobar recibe Pro solo si hay cupo en un contrato vigente.
create or replace function public.decide_link(l text, lt uuid, approve boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r league_teams; c league_contracts; v_pro boolean := false;
begin
  if not is_league_admin(l, 'teams') then raise exception 'Sin permiso'; end if;
  select * into r from league_teams where id = lt and league_id = l and status = 'pending' for update;
  if r.id is null then raise exception 'La solicitud ya no está pendiente'; end if;
  if approve then
    select * into c from league_contracts where league_id = l;
    v_pro := c.league_id is not null and c.status = 'active' and (c.ends_at is null or c.ends_at > now()) and c.starts_at <= now()
           and (select count(*) from league_teams x where x.league_id = l and x.status = 'approved' and x.pro) < c.pro_slots;
  end if;
  update league_teams set status = case when approve then 'approved' else 'rejected' end, pro = v_pro and approve, decided_by = auth.uid(), decided_at = now() where id = lt;
  perform log_action(l, case when approve then 'team.approve' else 'team.reject' end, jsonb_build_object('team', r.club_id || '/' || r.team_id, 'pro', v_pro and approve));
  return jsonb_build_object('ok', true, 'pro', v_pro and approve);
end $$;

-- Asignar o quitar el Pro de un equipo ya vinculado, dentro del cupo.
create or replace function public.set_team_pro(l text, lt uuid, want boolean) returns void
language plpgsql security definer set search_path = public as $$
declare c league_contracts; r league_teams;
begin
  if not is_league_admin(l, 'teams') then raise exception 'Sin permiso'; end if;
  select * into r from league_teams where id = lt and league_id = l and status = 'approved' for update;
  if r.id is null then raise exception 'Equipo no vinculado'; end if;
  if want and not r.pro then
    select * into c from league_contracts where league_id = l;
    if c.league_id is null or c.status <> 'active' or (c.ends_at is not null and c.ends_at <= now()) then raise exception 'La liga no tiene un contrato vigente'; end if;
    if (select count(*) from league_teams x where x.league_id = l and x.status = 'approved' and x.pro) >= c.pro_slots then raise exception 'No quedan espacios de Pro en tu contrato'; end if;
  end if;
  update league_teams set pro = want where id = lt;
  perform log_action(l, 'team.pro', jsonb_build_object('team', r.club_id || '/' || r.team_id, 'pro', want));
end $$;

-- Desvincular (la liga o el delegado). Solo se retira el beneficio que venía de la liga; todo lo demás se conserva.
create or replace function public.unlink_team(lt uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r league_teams; by_league boolean;
begin
  select * into r from league_teams where id = lt and status in ('pending','approved') for update;
  if r.id is null then raise exception 'La vinculación ya no está activa'; end if;
  by_league := is_league_admin(r.league_id, 'teams');
  if not by_league and not is_admin(r.club_id, r.team_id) then raise exception 'Sin permiso'; end if;
  update league_teams set status = case when by_league then 'removed' else 'left' end, decided_by = auth.uid(), decided_at = now() where id = lt;
  perform log_action(r.league_id, 'team.unlink', jsonb_build_object('team', r.club_id || '/' || r.team_id, 'by', case when by_league then 'league' else 'team' end));
end $$;

-- Contrato y cupo de una liga (solo sus administradores).
create or replace function public.league_contract(l text) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when not is_league_admin(l) then null else coalesce(
    (select jsonb_build_object('pro_slots', c.pro_slots, 'status', c.status, 'ends_at', c.ends_at,
       'valid', c.status = 'active' and (c.ends_at is null or c.ends_at > now()) and c.starts_at <= now(),
       'used', (select count(*) from league_teams x where x.league_id = l and x.status = 'approved' and x.pro)) from league_contracts c where c.league_id = l),
    jsonb_build_object('pro_slots', 0, 'status', 'none', 'valid', false, 'used', 0)) end $$;

-- Vínculos de un equipo, para su delegado.
create or replace function public.team_links(c text, t text)
returns table (id uuid, league_id text, league_name text, status text, pro boolean, requested_at timestamptz)
language sql stable security definer set search_path = public as $$
  select x.id, x.league_id, (select name from leagues where id = x.league_id), x.status, x.pro, x.requested_at
  from league_teams x where x.club_id = c and x.team_id = t and is_admin(c, t) order by x.requested_at desc $$;

grant execute on function public.create_invite(text,text,int,int), public.revoke_invite(text,text), public.request_link(text,text,text,text),
  public.decide_link(text,uuid,boolean), public.set_team_pro(text,uuid,boolean), public.unlink_team(uuid),
  public.league_contract(text), public.team_links(text,text) to authenticated;

-- ============ Etapa 4 del producto: gestión completa de equipos ============
-- Permiso por función según el plan del equipo. Los equipos de archivo (Diablos, ejemplo) no tienen restricción:
-- se conservan tal cual. Solo los equipos creados en la app (team_docs) respetan las funciones de su plan.
create or replace function public.has_feature(c text, t text, f text) returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from team_docs where club_id = c and team_id = t)
      or f = any (array(select jsonb_array_elements_text(entitlement('team', c || '/' || t)->'features'))) $$;

-- Funciones de Pro también en la base de datos: calificaciones y finanzas.
drop policy if exists attr_own on public.attr_votes;
create policy attr_own on public.attr_votes for all using (voter = auth.uid())
  with check (voter = auth.uid() and is_member(club_id, team_id) and has_feature(club_id, team_id, 'ratings') and target <> coalesce(my_player(club_id, team_id), ''));
drop policy if exists mv_own on public.match_votes;
create policy mv_own on public.match_votes for all using (voter = auth.uid())
  with check (voter = auth.uid() and is_member(club_id, team_id) and has_feature(club_id, team_id, 'ratings') and target <> coalesce(my_player(club_id, team_id), '')
    and exists (select 1 from results r where r.club_id = match_votes.club_id and r.team_id = match_votes.team_id and r.match_id = match_votes.match_id
                and my_player(club_id, team_id) = any (r.played) and target = any (r.played)));
drop policy if exists mvp_own on public.mvp_votes;
create policy mvp_own on public.mvp_votes for all using (voter = auth.uid())
  with check (voter = auth.uid() and is_member(club_id, team_id) and has_feature(club_id, team_id, 'ratings') and target <> coalesce(my_player(club_id, team_id), '')
    and exists (select 1 from results r where r.club_id = mvp_votes.club_id and r.team_id = mvp_votes.team_id and r.match_id = mvp_votes.match_id
                and my_player(club_id, team_id) = any (r.played) and target = any (r.played)));

-- Ingresos distintos de cuotas (patrocinio, venta de cosas…) y finanzas solo con la función del plan.
alter table public.payments drop constraint if exists payments_kind_check;
alter table public.payments add constraint payments_kind_check check (kind in ('cuota','uniforme','salida','ingreso'));
drop policy if exists pay_insert on public.payments;
create policy pay_insert on public.payments for insert with check (
  user_id = auth.uid() and has_feature(club_id, team_id, 'finance') and (
    is_admin(club_id, team_id)
    or (status = 'pending' and decided_at is null and kind in ('cuota','uniforme')
        and is_member(club_id, team_id) and player_id = my_player(club_id, team_id))));

-- Formatos: fútbol 5, 6, 7, 8, 9 y 11.
create or replace function public.create_team(nm text, fmt int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare base text; cid text; n int := 1; who text;
begin
  if auth.uid() is null then raise exception 'Inicia sesión primero'; end if;
  if nm is null or length(trim(nm)) < 2 then raise exception 'Escribe el nombre del equipo'; end if;
  if fmt not in (5, 6, 7, 8, 9, 11) then raise exception 'Elige el formato del equipo'; end if;
  if (select count(*) from members where user_id = auth.uid() and status = 'approved' and role = 'admin') >= team_cap()
    then raise exception 'Ya tienes el máximo de equipos de tu plan'; end if;
  base := slugify(nm);
  if base in ('', 'cuenta', 'liga', 'diablos', 'ejemplo', 'muestra', 'w', 'p', 'embed', 'registro', 'mi-entrenamiento') then base := 'equipo'; end if;
  cid := left(base, 40);
  while exists (select 1 from club_docs where id = cid) or exists (select 1 from members where club_id = cid) or cid in ('cuenta', 'liga', 'diablos', 'ejemplo') loop n := n + 1; cid := left(base, 36) || '-' || n; end loop;
  insert into club_docs (id, owner, club) values (cid, auth.uid(), jsonb_build_object(
    'id', cid, 'name', left(trim(nm), 60), 'shortName', left(trim(nm), 24), 'crest', '', 'contact', 'el administrador',
    'teams', jsonb_build_array(jsonb_build_object('id', 'principal', 'name', 'Principal'))));
  insert into team_docs (club_id, team_id, data) values (cid, 'principal', jsonb_build_object(
    'id', 'principal', 'name', 'Principal', 'competition', '', 'format', fmt, 'roster', '[]'::jsonb, 'matches', '[]'::jsonb, 'evaluations', '[]'::jsonb, 'lineups', '[]'::jsonb));
  select coalesce(nullif(split_part(email, '@', 1), ''), 'Administrador') into who from auth.users where id = auth.uid();
  insert into members (club_id, team_id, user_id, display_name, role, status) values (cid, 'principal', auth.uid(), left(who, 60), 'admin', 'approved');
  return jsonb_build_object('club', cid, 'team', 'principal');
end $$;

-- Datos del equipo.
create or replace function public.update_team(c text, t text, nm text, comp text, fmt int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin(c, t) then raise exception 'Sin permiso'; end if;
  if nm is null or length(trim(nm)) < 2 then raise exception 'Escribe el nombre del equipo'; end if;
  if fmt not in (5, 6, 7, 8, 9, 11) then raise exception 'Elige el formato del equipo'; end if;
  if not exists (select 1 from team_docs where club_id = c and team_id = t) then raise exception 'Este equipo se administra desde archivos'; end if;
  update club_docs set club = club || jsonb_build_object('name', left(trim(nm), 60), 'shortName', left(trim(nm), 24)) where id = c;
  update team_docs set data = data || jsonb_build_object('competition', left(trim(coalesce(comp, '')), 80), 'format', fmt) where club_id = c and team_id = t;
end $$;

-- Escudo: la imagen se sube a la carpeta propia del usuario en el almacenamiento público; aquí solo se guarda su enlace.
create or replace function public.set_crest(c text, url text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin(c, t_of(c)) then raise exception 'Sin permiso'; end if;
  if url is null or url !~ ('^https?://[^ ]+/storage/v1/object/public/photos/' || auth.uid()::text || '/[^ ]+$') then raise exception 'Datos no válidos'; end if;
  update club_docs set club = club || jsonb_build_object('crest', url) where id = c;
end $$;
create or replace function public.t_of(c text) returns text language sql stable security definer set search_path = public as $$
  select team_id from team_docs where club_id = c order by team_id limit 1 $$;
revoke all on function public.t_of(text) from public, anon, authenticated;

-- Colores y forma de las tarjetas (función Pro "themes").
create or replace function public.set_theme(c text, t text, colors jsonb, card text, pattern text) returns void
language plpgsql security definer set search_path = public as $$
declare k text; v text;
begin
  if not is_admin(c, t) then raise exception 'Sin permiso'; end if;
  if not has_feature(c, t, 'themes') then raise exception 'Tu plan no incluye esa función'; end if;
  if card not in ('escudo', 'redonda', 'recta') or pattern not in ('franjas', 'diagonal', 'liso') then raise exception 'Datos no válidos'; end if;
  for k, v in select key, value from jsonb_each_text(colors) loop
    if k not in ('bg','panel','raise','line','text','muted','primary','primarySoft','onPrimary') or v !~ '^#[0-9a-fA-F]{6}$' then raise exception 'Datos no válidos'; end if;
  end loop;
  update club_docs set club = jsonb_set(club, '{theme}', coalesce(club->'theme', '{}') || jsonb_build_object('colors', coalesce(club->'theme'->'colors', '{}') || colors, 'card', card, 'pattern', pattern)) where id = c;
end $$;

-- Jugadores: editar datos y dar de baja/alta. Nunca se borran: su historial de partidos y cuentas se conserva.
create or replace function public.update_player(c text, t text, pid text, nm text, num text, pos text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin(c, t) then raise exception 'Sin permiso'; end if;
  if nm is null or length(trim(nm)) < 2 then raise exception 'Escribe el nombre del jugador'; end if;
  if coalesce(pos, '') <> '' and pos not in ('POR','LAT','DFC','MCD','MCO','EXT','DC') then raise exception 'Posición no válida'; end if;
  if not exists (select 1 from team_docs d, jsonb_array_elements(d.data->'roster') e where d.club_id = c and d.team_id = t and e->>'player' = pid) then raise exception 'Jugador no encontrado'; end if;
  update club_docs set players = (select coalesce(jsonb_agg(case when e->>'id' = pid then e || jsonb_build_object('name', left(trim(nm), 40),
      'positions', case when coalesce(pos, '') = '' then '[]'::jsonb else jsonb_build_array(pos) end) else e end order by ord), '[]')
    from jsonb_array_elements(players) with ordinality x(e, ord)) where id = c;
  update team_docs set data = jsonb_set(data, '{roster}', (select coalesce(jsonb_agg(case when e->>'player' = pid then e || jsonb_build_object('number', left(coalesce(num, ''), 3)) else e end order by ord), '[]')
    from jsonb_array_elements(data->'roster') with ordinality x(e, ord))) where club_id = c and team_id = t;
end $$;

create or replace function public.set_player_status(c text, t text, pid text, st text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin(c, t) then raise exception 'Sin permiso'; end if;
  if st not in ('activo', 'congelado') then raise exception 'Datos no válidos'; end if;
  if not exists (select 1 from team_docs d, jsonb_array_elements(d.data->'roster') e where d.club_id = c and d.team_id = t and e->>'player' = pid) then raise exception 'Jugador no encontrado'; end if;
  update team_docs set data = jsonb_set(data, '{roster}', (select coalesce(jsonb_agg(case when e->>'player' = pid then
      case when st = 'activo' then e - 'status' else e || jsonb_build_object('status', 'congelado') end else e end order by ord), '[]')
    from jsonb_array_elements(data->'roster') with ordinality x(e, ord))) where club_id = c and team_id = t;
end $$;

-- add_player: cuenta solo a los jugadores activos para el límite del plan.
create or replace function public.add_player(c text, t text, nm text, num text, pos text) returns text
language plpgsql security definer set search_path = public as $$
declare pid text; lim int; cnt int;
begin
  if not is_admin(c, t) then raise exception 'Sin permiso'; end if;
  if nm is null or length(trim(nm)) < 2 then raise exception 'Escribe el nombre del jugador'; end if;
  if pos is not null and pos <> '' and pos not in ('POR','LAT','DFC','MCD','MCO','EXT','DC') then raise exception 'Posición no válida'; end if;
  select count(*) filter (where e->>'status' is distinct from 'congelado') into cnt from team_docs d, jsonb_array_elements(d.data->'roster') e where d.club_id = c and d.team_id = t;
  if not exists (select 1 from team_docs where club_id = c and team_id = t) then raise exception 'Este equipo se administra desde archivos'; end if;
  lim := (entitlement('team', c || '/' || t)->'limits'->>'players')::int;
  if lim is not null and cnt >= lim then raise exception 'Tu plan llegó al límite de jugadores'; end if;
  select 'p' || (jsonb_array_length(players) + 1) into pid from club_docs where id = c;
  update club_docs set players = players || jsonb_build_array(jsonb_build_object('id', pid, 'name', left(trim(nm), 40),
    'positions', case when coalesce(pos, '') = '' then '[]'::jsonb else jsonb_build_array(pos) end, 'photo', null, 'attrs', null)) where id = c;
  update team_docs set data = jsonb_set(data, '{roster}', (data->'roster') || jsonb_build_array(jsonb_build_object('player', pid, 'number', left(coalesce(num, ''), 3))))
    where club_id = c and team_id = t;
  return pid;
end $$;

-- Calendario: agregar o editar un partido (los resultados viven aparte, en "results").
create or replace function public.save_match(c text, t text, m jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare mid text := nullif(m->>'id', ''); ts timestamptz; item jsonb; rival text := left(trim(coalesce(m->>'rival', '')), 40);
begin
  if not is_admin(c, t) then raise exception 'Sin permiso'; end if;
  if not exists (select 1 from team_docs where club_id = c and team_id = t) then raise exception 'Este equipo se administra desde archivos'; end if;
  if rival = '' then raise exception 'Escribe el rival'; end if;
  begin ts := (m->>'date')::timestamptz; exception when others then raise exception 'Fecha no válida'; end;
  if ts is null then raise exception 'Fecha no válida'; end if;
  item := jsonb_build_object('jornada', left(trim(coalesce(m->>'jornada', '')), 20), 'date', m->>'date', 'rival', rival,
    'home', coalesce((m->>'home')::boolean, true), 'venue', left(trim(coalesce(m->>'venue', '')), 40));
  if mid is null then
    mid := 'm' || substr(md5(gen_random_uuid()::text), 1, 6);
    update team_docs set data = jsonb_set(data, '{matches}', coalesce(data->'matches', '[]') || jsonb_build_array(item || jsonb_build_object('id', mid))) where club_id = c and team_id = t;
  else
    if not exists (select 1 from team_docs d, jsonb_array_elements(d.data->'matches') e where d.club_id = c and d.team_id = t and e->>'id' = mid) then raise exception 'Partido no encontrado'; end if;
    update team_docs set data = jsonb_set(data, '{matches}', (select jsonb_agg(case when e->>'id' = mid then e || item else e end order by ord)
      from jsonb_array_elements(data->'matches') with ordinality x(e, ord))) where club_id = c and team_id = t;
  end if;
  return mid;
end $$;

-- Un partido con resultado no se borra (es historial); sin resultado sí se puede quitar del calendario.
create or replace function public.delete_match(c text, t text, mid text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin(c, t) then raise exception 'Sin permiso'; end if;
  if exists (select 1 from results where club_id = c and team_id = t and match_id = mid) then raise exception 'Ese partido ya tiene resultado'; end if;
  update team_docs set data = jsonb_set(data, '{matches}', (select coalesce(jsonb_agg(e order by ord), '[]') from jsonb_array_elements(data->'matches') with ordinality x(e, ord) where e->>'id' <> mid))
    where club_id = c and team_id = t;
end $$;

-- Finanzas internas del equipo (registros administrativos, no pagos reales). Lo "pagado" no lo manda el cliente:
-- se calcula con los pagos aprobados. Solo con la función "finance" del plan.
create or replace function public.save_finance(c text, t text, fin jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare cuota numeric; item jsonb; liga jsonb := '[]'; gastos jsonb := '[]'; cuentas jsonb := '[]'; orden jsonb := '[]'; multa jsonb := null;
        k text; lbl text; costo numeric; n int := 0; used text[] := '{}'; r jsonb; flags jsonb := coalesce(fin->'multas', '[]'); fl jsonb; mt numeric;
begin
  if not is_admin(c, t) then raise exception 'Sin permiso'; end if;
  if not exists (select 1 from team_docs where club_id = c and team_id = t) then raise exception 'Este equipo se administra desde archivos'; end if;
  if not has_feature(c, t, 'finance') then raise exception 'Tu plan no incluye las finanzas del equipo'; end if;
  begin cuota := (fin->>'cuota')::numeric; exception when others then raise exception 'Datos no válidos'; end;
  if cuota is null or cuota < 0 or cuota > 50000 then raise exception 'Datos no válidos'; end if;
  -- conceptos de la liga y gastos
  for item in select jsonb_build_object('s', 'liga', 'x', x) from jsonb_array_elements(coalesce(fin->'liga', '[]')) x
              union all select jsonb_build_object('s', 'gastos', 'x', x) from jsonb_array_elements(coalesce(fin->'gastos', '[]')) x loop
    n := n + 1; if n > 40 then raise exception 'Datos no válidos'; end if;
    lbl := left(trim(coalesce(item->'x'->>'label', '')), 40); if lbl = '' then raise exception 'Datos no válidos'; end if;
    begin costo := (item->'x'->>'costo')::numeric; exception when others then raise exception 'Datos no válidos'; end;
    if costo is null or costo < 0 or costo > 500000 then raise exception 'Datos no válidos'; end if;
    k := left(coalesce(nullif(slugify(coalesce(item->'x'->>'k', '')), ''), slugify(lbl), 'x'), 24); if k = '' then k := 'x'; end if;
    while k = any (used) loop k := left(k, 21) || '-' || n; end loop;
    used := used || k; orden := orden || to_jsonb(k);
    r := jsonb_build_object('k', k, 'label', lbl, 'costo', costo, 'pagado', 0, 'desc', left(trim(coalesce(item->'x'->>'desc', '')), 120));
    if item->>'s' = 'liga' then liga := liga || jsonb_build_array(r); else gastos := gastos || jsonb_build_array(r); end if;
  end loop;
  -- multa repartida entre los jugadores marcados
  begin mt := coalesce((fin->>'multaTotal')::numeric, 0); exception when others then raise exception 'Datos no válidos'; end;
  if mt < 0 or mt > 50000 then raise exception 'Datos no válidos'; end if;
  if mt > 0 then multa := jsonb_build_object('total', mt, 'original', mt); liga := liga || jsonb_build_array(jsonb_build_object('k', 'multa', 'label', 'Multas', 'costo', mt, 'pagado', 0, 'desc', '')); orden := orden || '"multa"'; end if;
  for r in select e from team_docs d, jsonb_array_elements(d.data->'roster') e where d.club_id = c and d.team_id = t and e->>'status' is distinct from 'congelado' loop
    select f into fl from jsonb_array_elements(flags) f where f->>'player' = r->>'player' limit 1;
    cuentas := cuentas || jsonb_build_array(jsonb_build_object('player', r->>'player', 'aportado', 0, 'multa', mt > 0 and fl is not null, 'why', case when mt > 0 and fl is not null then left(coalesce(fl->>'why', ''), 60) else '' end));
  end loop;
  update team_docs set data = jsonb_set(data, '{finance}', jsonb_strip_nulls(jsonb_build_object('updated', now(), 'cuota', cuota, 'multa', multa, 'liga', liga, 'gastos', gastos, 'orden', orden,
    'cuotaNota', left(trim(coalesce(fin->>'cuotaNota', '')), 200), 'cuentas', cuentas, 'faq', '[]'::jsonb))) where club_id = c and team_id = t;
end $$;

grant execute on function public.has_feature(text,text,text), public.update_team(text,text,text,text,int), public.set_crest(text,text),
  public.set_theme(text,text,jsonb,text,text), public.update_player(text,text,text,text,text,text), public.set_player_status(text,text,text,text),
  public.save_match(text,text,jsonb), public.delete_match(text,text,text), public.save_finance(text,text,jsonb) to authenticated;

-- ============ Etapa 5 del producto: torneos, calendario, resultados ============
-- Todas las tablas llevan RLS (lectura solo para administradores de la liga) y se escriben únicamente por funciones.
-- La lectura pública llega en la etapa de página pública, por funciones que no exponen datos privados.

create or replace function public.league_feature(l text, f text) returns boolean
language sql stable security definer set search_path = public as $$
  select f = any (array(select jsonb_array_elements_text(entitlement('league', l)->'features'))) $$;
revoke all on function public.league_feature(text,text) from public, anon, authenticated;

-- ============ Etapa 9: infraestructura de seguridad (va antes de todo lo que la usa) ============
-- Migraciones de datos de una sola vez: cada cambio de datos se anota aquí y no se repite al volver a correr el archivo.
create table if not exists public.schema_migrations (id text primary key, applied_at timestamptz not null default now());
alter table public.schema_migrations enable row level security;
revoke all on public.schema_migrations from anon, authenticated;

-- Secreto interno, generado al azar en la primera corrida. Sirve para guardar huellas de IP en vez de IPs.
create table if not exists public.app_secret (id int primary key default 1 check (id = 1), salt text not null);
alter table public.app_secret enable row level security;
revoke all on public.app_secret from anon, authenticated;
insert into public.app_secret (id, salt) values (1, replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')) on conflict (id) do nothing;

-- Contadores para límites de frecuencia (ventanas fijas). Nadie los lee ni escribe directo.
create unlogged table if not exists public.rate_limits (bucket text not null, k text not null, win timestamptz not null, n int not null default 0, primary key (bucket, k, win));
alter table public.rate_limits enable row level security;
-- Son contadores de paso: no hace falta escribirlos en el disco en cada visita (medido con tests/carga: eso frenaba la base cuando llega mucha gente).
do $$ begin if (select relpersistence from pg_class where oid = 'public.rate_limits'::regclass) = 'p' then alter table public.rate_limits set unlogged; end if; end $$;
revoke all on public.rate_limits from anon, authenticated;

-- Huella de quien llama: la IP que Supabase pasa en X-Forwarded-For, mezclada con el secreto (la IP nunca se guarda).
-- Los topes por enlace, por liga y por cuenta no dependen de la IP: aunque alguien falsifique la cabecera, esos siguen aplicando.
-- Si no hay cabeceras (por ejemplo, en pruebas), se usa la cuenta o "sin-ip": el límite se vuelve común y más estricto, nunca más laxo.
create or replace function public.client_key() returns text
language plpgsql stable security definer set search_path = public as $$
declare h json; ip text;
begin
  begin h := nullif(current_setting('request.headers', true), '')::json; exception when others then h := null; end;
  -- cf-connecting-ip la pone Cloudflare (delante de Supabase) y nadie la puede inventar. X-Forwarded-For sí: comprobado en la base real el 28-dic-2026,
  -- quien manda su propia cabecera se salta el tope. Por eso solo se usa si no viene la otra, y de ella la última, que es la que agrega el servidor.
  ip := coalesce(nullif(trim(h->>'cf-connecting-ip'), ''), nullif(trim(reverse(split_part(reverse(coalesce(h->>'x-forwarded-for', '')), ',', 1))), ''));
  if ip is null then return coalesce(auth.uid()::text, 'sin-ip'); end if;
  return encode(sha256(convert_to((select salt from app_secret where id = 1) || ip, 'UTF8')), 'hex');
end $$;

-- Los topes por conexión son holgados a propósito: en la cancha, muchos celulares de la misma compañía o del mismo wifi salen con la misma IP.
-- Cuenta un intento y dice si todavía está dentro del límite (p_max intentos por ventana de p_secs segundos).
create or replace function public.rate_ok(p_bucket text, p_key text, p_max int, p_secs int) returns boolean
language plpgsql security definer set search_path = public as $$
declare w timestamptz := to_timestamp(floor(extract(epoch from now()) / p_secs) * p_secs); c int;
begin
  insert into rate_limits as r (bucket, k, win, n) values (p_bucket, left(coalesce(p_key, '-'), 200), w, 1)
    on conflict (bucket, k, win) do update set n = r.n + 1 where r.n < p_max returning r.n into c;
  if random() < 0.02 then delete from rate_limits where win < now() - interval '2 days'; end if;
  return c is not null;
end $$;
revoke all on function public.client_key(), public.rate_ok(text,text,int,int) from public, anon, authenticated;
-- El tope de la página pública, sin hacer fila. rate_ok aparta su renglón hasta que termina la consulta: con muchos celulares en el mismo wifi, cada uno
-- esperaba al anterior y a todos se les atoraba (medido con tests/carga el 28-dic-2026). Aquí, si alguien de esa misma conexión se está contando en
-- este instante, los demás solo miran cuánto va: nadie espera a nadie y el tope sigue cortando a quien abusa.
create or replace function public.rate_ok_publico(p_bucket text, p_key text, p_max int, p_secs int) returns boolean
language plpgsql security definer set search_path = public as $$
declare w timestamptz := to_timestamp(floor(extract(epoch from now()) / p_secs) * p_secs); c int; kk text := left(coalesce(p_key, '-'), 200);
begin
  if pg_try_advisory_xact_lock(hashtextextended(p_bucket || '|' || kk, 0)) then return rate_ok(p_bucket, p_key, p_max, p_secs); end if;
  select n into c from rate_limits where bucket = p_bucket and k = kk and win = w;
  return coalesce(c, 0) < p_max;
end $$;
revoke all on function public.rate_ok_publico(text,text,int,int) from public, anon, authenticated;

create table if not exists public.tournaments (
  id uuid primary key default gen_random_uuid(),
  league_id text not null references public.leagues(id) on delete cascade,
  name text not null check (length(trim(name)) between 2 and 80),
  season text check (season is null or length(season) <= 40),
  category text check (category is null or length(category) <= 40),
  modality smallint not null default 7 check (modality in (5,6,7,8,9,11)),
  day text check (day is null or length(day) <= 20), shift text check (shift is null or length(shift) <= 20),
  fee numeric(10,2) check (fee is null or (fee >= 0 and fee <= 100000)), fee_note text check (fee_note is null or length(fee_note) <= 200),
  rules text check (rules is null or length(rules) <= 8000),
  pts_win smallint not null default 3 check (pts_win between 0 and 10),
  pts_draw smallint not null default 1 check (pts_draw between 0 and 10),
  pts_loss smallint not null default 0 check (pts_loss between 0 and 10),
  tiebreakers text[] not null default '{dg,gf,h2h,fairplay}' check (tiebreakers <@ array['dg','gf','wins','gc_low','h2h','fairplay','alpha']::text[]),
  status text not null default 'draft' check (status in ('draft','published','paused','finished')),
  created_by uuid references auth.users(id), created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists tournaments_league on public.tournaments (league_id, created_at desc);

create table if not exists public.tournament_teams (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  league_id text not null references public.leagues(id) on delete cascade,
  name text not null check (length(trim(name)) between 2 and 60),
  link_id uuid references public.league_teams(id) on delete set null,   -- equipo de la app, si lo tiene
  contact text check (contact is null or length(contact) <= 120),        -- PRIVADO: nunca sale en páginas públicas
  status text not null default 'active' check (status in ('active','withdrawn')),
  created_at timestamptz not null default now()
);
create unique index if not exists tt_name on public.tournament_teams (tournament_id, lower(name)) where status = 'active';
create unique index if not exists tt_link on public.tournament_teams (tournament_id, link_id) where status = 'active' and link_id is not null;

create table if not exists public.league_matches (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  league_id text not null references public.leagues(id) on delete cascade,
  round text check (round is null or length(round) <= 20), starts_at timestamptz, venue text check (venue is null or length(venue) <= 40),
  home_id uuid not null references public.tournament_teams(id), away_id uuid not null references public.tournament_teams(id),
  status text not null default 'scheduled' check (status in ('scheduled','played','postponed','canceled')),
  home_goals smallint check (home_goals between 0 and 99), away_goals smallint check (away_goals between 0 and 99),
  notes text check (notes is null or length(notes) <= 500),
  updated_by uuid references auth.users(id), updated_at timestamptz not null default now(),
  check (home_id <> away_id),
  check ((status = 'played') = (home_goals is not null and away_goals is not null))
);
create index if not exists lm_tournament on public.league_matches (tournament_id, starts_at);
create unique index if not exists lm_pair on public.league_matches (tournament_id, coalesce(round, ''), home_id, away_id);

create table if not exists public.match_events (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.league_matches(id) on delete cascade,
  league_id text not null references public.leagues(id) on delete cascade,
  team_id uuid not null references public.tournament_teams(id),
  player text not null check (length(trim(player)) between 1 and 60), player_id uuid,   -- player_id se enlaza con el registro de jugadores (etapa 7)
  kind text not null check (kind in ('goal','own_goal','yellow','red')),
  n smallint not null default 1 check (n between 1 and 20)
);
create index if not exists me_match on public.match_events (match_id);

alter table public.tournaments enable row level security;
alter table public.tournament_teams enable row level security;
alter table public.league_matches enable row level security;
alter table public.match_events enable row level security;
drop policy if exists tournaments_read on public.tournaments;
create policy tournaments_read on public.tournaments for select using (is_league_admin(league_id));
drop policy if exists tt_read on public.tournament_teams;
create policy tt_read on public.tournament_teams for select using (is_league_admin(league_id));
drop policy if exists lm_read on public.league_matches;
create policy lm_read on public.league_matches for select using (is_league_admin(league_id));
drop policy if exists me_read on public.match_events;
create policy me_read on public.match_events for select using (is_league_admin(league_id));
grant select on public.tournaments, public.tournament_teams, public.league_matches, public.match_events to authenticated;

-- Un equipo no juega dos veces en la misma jornada; los equipos son del torneo y están activos; un torneo terminado no se modifica.
create or replace function public.lm_guard() returns trigger language plpgsql as $$
declare st text;
begin
  select status into st from tournaments where id = new.tournament_id;
  if st = 'finished' then raise exception 'El torneo ya terminó'; end if;
  if tg_op = 'INSERT' or new.home_id is distinct from old.home_id or new.away_id is distinct from old.away_id then
    if (select count(*) from tournament_teams where tournament_id = new.tournament_id and status = 'active' and id in (new.home_id, new.away_id)) <> 2 then
      raise exception 'Los equipos deben estar inscritos y activos en el torneo'; end if;
  end if;
  if new.round is not null and new.status <> 'canceled' and exists (
      select 1 from league_matches m where m.tournament_id = new.tournament_id and m.round = new.round and m.status <> 'canceled' and m.id <> new.id
        and (m.home_id in (new.home_id, new.away_id) or m.away_id in (new.home_id, new.away_id))) then
    raise exception 'Un equipo ya juega en esa jornada'; end if;
  return new;
end $$;
drop trigger if exists lm_guard on public.league_matches;
create trigger lm_guard before insert or update on public.league_matches for each row execute function public.lm_guard();

-- ---- Torneos ----
create or replace function public.create_tournament(l text, t jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare tid uuid; lim int; n int; tb text[] := '{dg,gf,h2h,fairplay}'; fm text; gr int; adv int;
begin
  if not is_league_admin(l, 'tournaments') then raise exception 'Sin permiso'; end if;
  if not league_feature(l, 'tournaments') then raise exception 'Tu plan no incluye esa función'; end if;
  lim := (entitlement('league', l)->'limits'->>'tournaments')::int;
  select count(*) into n from tournaments where league_id = l and status <> 'finished';
  if lim is not null and n >= lim then raise exception 'Tu plan llegó al límite de torneos'; end if;
  if t ? 'tiebreakers' then select coalesce(array_agg(x), '{}') into tb from jsonb_array_elements_text(t->'tiebreakers') x; end if;
  fm := coalesce(nullif(t->>'format', ''), 'league'); gr := coalesce(nullif(t->>'groups', '')::int, 0); adv := coalesce(nullif(t->>'advance', '')::int, 2);
  if fm not in ('league','groups','knockout','groups_knockout') or adv not between 1 and 4 or (fm in ('groups','groups_knockout') and gr not between 2 and 8) then raise exception 'Datos no válidos'; end if;
  if fm in ('league','knockout') then gr := 0; end if;
  insert into tournaments (league_id, name, season, category, modality, day, shift, fee, fee_note, rules, pts_win, pts_draw, pts_loss, tiebreakers, format, groups, advance, created_by)
  values (l, left(trim(coalesce(t->>'name', '')), 80), nullif(left(trim(coalesce(t->>'season', '')), 40), ''), nullif(left(trim(coalesce(t->>'category', '')), 40), ''),
    coalesce((t->>'modality')::int, 7), nullif(left(trim(coalesce(t->>'day', '')), 20), ''), nullif(left(trim(coalesce(t->>'shift', '')), 20), ''),
    nullif(t->>'fee', '')::numeric, nullif(left(trim(coalesce(t->>'fee_note', '')), 200), ''), nullif(left(coalesce(t->>'rules', ''), 8000), ''),
    coalesce((t->>'pts_win')::int, 3), coalesce((t->>'pts_draw')::int, 1), coalesce((t->>'pts_loss')::int, 0), tb, fm, gr, adv, auth.uid())
  returning id into tid;
  perform log_action(l, 'tournament.create', jsonb_build_object('tournament', tid, 'name', t->>'name'));
  return tid;
end $$;

create or replace function public.update_tournament(l text, tid uuid, t jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare tb text[]; cur tournaments; fm text; gr int; adv int;
begin
  if not is_league_admin(l, 'tournaments') then raise exception 'Sin permiso'; end if;
  select * into cur from tournaments where id = tid and league_id = l for update;
  if cur.id is null then raise exception 'Torneo no encontrado'; end if;
  if cur.status = 'finished' then raise exception 'El torneo ya terminó'; end if;
  tb := cur.tiebreakers; if t ? 'tiebreakers' then select coalesce(array_agg(x), '{}') into tb from jsonb_array_elements_text(t->'tiebreakers') x; end if;
  fm := coalesce(nullif(t->>'format', ''), cur.format); gr := coalesce(nullif(t->>'groups', '')::int, cur.groups); adv := coalesce(nullif(t->>'advance', '')::int, cur.advance);
  if fm not in ('league','groups','knockout','groups_knockout') or adv not between 1 and 4 or (fm in ('groups','groups_knockout') and gr not between 2 and 8) then raise exception 'Datos no válidos'; end if;
  if fm in ('league','knockout') then gr := 0; end if;
  if (fm <> cur.format or gr <> cur.groups) and exists (select 1 from league_matches where tournament_id = tid) then raise exception 'Ya hay partidos: el formato ya no se puede cambiar'; end if;
  update tournaments set format = fm, groups = gr, advance = adv,
    name = case when t ? 'name' then left(trim(t->>'name'), 80) else name end,
    season = case when t ? 'season' then nullif(left(trim(coalesce(t->>'season', '')), 40), '') else season end,
    category = case when t ? 'category' then nullif(left(trim(coalesce(t->>'category', '')), 40), '') else category end,
    modality = case when t ? 'modality' then (t->>'modality')::int else modality end,
    day = case when t ? 'day' then nullif(left(trim(coalesce(t->>'day', '')), 20), '') else day end,
    shift = case when t ? 'shift' then nullif(left(trim(coalesce(t->>'shift', '')), 20), '') else shift end,
    fee = case when t ? 'fee' then nullif(t->>'fee', '')::numeric else fee end,
    fee_note = case when t ? 'fee_note' then nullif(left(trim(coalesce(t->>'fee_note', '')), 200), '') else fee_note end,
    rules = case when t ? 'rules' then nullif(left(coalesce(t->>'rules', ''), 8000), '') else rules end,
    pts_win = case when t ? 'pts_win' then (t->>'pts_win')::int else pts_win end,
    pts_draw = case when t ? 'pts_draw' then (t->>'pts_draw')::int else pts_draw end,
    pts_loss = case when t ? 'pts_loss' then (t->>'pts_loss')::int else pts_loss end,
    tiebreakers = tb, updated_at = now()
  where id = tid;
  perform log_action(l, 'tournament.update', jsonb_build_object('tournament', tid, 'fields', (select jsonb_agg(k) from jsonb_object_keys(t) k)));
end $$;

create or replace function public.set_tournament_status(l text, tid uuid, st text) returns void
language plpgsql security definer set search_path = public as $$
declare cur tournaments; lim int; n int;
begin
  if not is_league_admin(l, 'tournaments') then raise exception 'Sin permiso'; end if;
  if st not in ('draft','published','paused','finished') then raise exception 'Datos no válidos'; end if;
  select * into cur from tournaments where id = tid and league_id = l for update;
  if cur.id is null then raise exception 'Torneo no encontrado'; end if;
  if cur.status = 'finished' and st <> 'published' then raise exception 'El torneo ya terminó'; end if;   -- solo se puede reabrir publicándolo de nuevo
  if cur.status = 'finished' then   -- reabrir cuenta como torneo activo: respeta el mismo límite del plan
    lim := (entitlement('league', l)->'limits'->>'tournaments')::int;
    select count(*) into n from tournaments where league_id = l and status <> 'finished';
    if lim is not null and n >= lim then raise exception 'Tu plan llegó al límite de torneos'; end if;
  end if;
  update tournaments set status = st, updated_at = now() where id = tid;
  perform log_action(l, 'tournament.status', jsonb_build_object('tournament', tid, 'from', cur.status, 'to', st));
end $$;

-- ---- Inscripción de equipos ----
create or replace function public.add_tournament_team(l text, tid uuid, nm text, link uuid default null, contact text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare ttid uuid; nm2 text := left(trim(coalesce(nm, '')), 60); lt league_teams;
begin
  if not is_league_admin(l, 'tournaments') then raise exception 'Sin permiso'; end if;
  if not exists (select 1 from tournaments where id = tid and league_id = l and status <> 'finished') then raise exception 'Torneo no encontrado'; end if;
  if link is not null then
    select * into lt from league_teams where id = link and league_id = l and status = 'approved';
    if lt.id is null then raise exception 'Ese equipo no está vinculado a la liga'; end if;
    nm2 := coalesce(nullif(nm2, ''), lt.team_name);
  end if;
  if length(nm2) < 2 then raise exception 'Escribe el nombre del equipo'; end if;
  if exists (select 1 from tournament_teams where tournament_id = tid and status = 'active' and (lower(name) = lower(nm2) or (link is not null and link_id = link))) then raise exception 'Ese equipo ya está inscrito'; end if;
  insert into tournament_teams (tournament_id, league_id, name, link_id, contact) values (tid, l, nm2, link, nullif(left(trim(coalesce(contact, '')), 120), '')) returning id into ttid;
  perform log_action(l, 'tournament.team_add', jsonb_build_object('tournament', tid, 'team', nm2));
  return ttid;
end $$;

create or replace function public.remove_tournament_team(l text, ttid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r tournament_teams;
begin
  if not is_league_admin(l, 'tournaments') then raise exception 'Sin permiso'; end if;
  select * into r from tournament_teams where id = ttid and league_id = l and status = 'active' for update;
  if r.id is null then raise exception 'Equipo no encontrado'; end if;
  if exists (select 1 from league_matches where status = 'played' and (home_id = ttid or away_id = ttid))
     or exists (select 1 from league_charges where team_id = ttid) or exists (select 1 from league_movements where team_id = ttid) or exists (select 1 from player_registrations where team_id = ttid) then
    update tournament_teams set status = 'withdrawn' where id = ttid;       -- con partidos jugados, cobros o jugadores registrados no se borra: se retira y se conserva el historial
    update league_matches set status = 'canceled', notes = coalesce(notes || ' · ', '') || 'Equipo retirado' where status in ('scheduled','postponed') and (home_id = ttid or away_id = ttid);
  else
    delete from league_matches where home_id = ttid or away_id = ttid;
    delete from tournament_teams where id = ttid;
  end if;
  perform log_action(l, 'tournament.team_remove', jsonb_build_object('tournament', r.tournament_id, 'team', r.name));
end $$;

-- ---- Calendario ----
create or replace function public.league_save_match(l text, m jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare mid uuid := nullif(m->>'id', '')::uuid; tid uuid := (m->>'tournament')::uuid; cur league_matches; st text := coalesce(m->>'status', 'scheduled'); t tournaments; sh jsonb;
begin
  if not is_league_admin(l, 'schedule') then raise exception 'Sin permiso'; end if;
  if not league_feature(l, 'schedule') then raise exception 'Tu plan no incluye esa función'; end if;
  if st not in ('scheduled','postponed','canceled') then raise exception 'Datos no válidos'; end if;
  if mid is null then
    select * into t from tournaments where id = tid and league_id = l;
    if t.id is null then raise exception 'Torneo no encontrado'; end if;
    sh := match_stage(t, m, (m->>'home')::uuid, (m->>'away')::uuid);
    insert into league_matches (tournament_id, league_id, round, starts_at, venue, home_id, away_id, status, notes, updated_by, stage, group_label, ko_round, ko_slot, ko_leg, home_seed, away_seed)
    values (tid, l, nullif(left(trim(coalesce(m->>'round', '')), 20), ''), nullif(m->>'starts_at', '')::timestamptz, nullif(left(trim(coalesce(m->>'venue', '')), 40), ''),
      (m->>'home')::uuid, (m->>'away')::uuid, st, nullif(left(trim(coalesce(m->>'notes', '')), 500), ''), auth.uid(), sh->>'stage', sh->>'group', (sh->>'ko_round')::int, (sh->>'ko_slot')::int, (sh->>'ko_leg')::int, (sh->>'home_seed')::int, (sh->>'away_seed')::int) returning id into mid;
    perform log_action(l, 'match.create', jsonb_build_object('match', mid));
  else
    select * into cur from league_matches where id = mid and league_id = l for update;
    if cur.id is null then raise exception 'Partido no encontrado'; end if;
    if cur.status = 'played' then raise exception 'Ese partido ya tiene resultado'; end if;
    -- en grupos y eliminatorias los equipos de un partido no cambian (se cambia fecha, cancha o estado). En la liguilla de una liga, solo si el cruce lo armó la app.
    select * into t from tournaments where id = cur.tournament_id;
    update league_matches set round = nullif(left(trim(coalesce(m->>'round', '')), 20), ''), starts_at = nullif(m->>'starts_at', '')::timestamptz,
      venue = nullif(left(trim(coalesce(m->>'venue', '')), 40), ''), status = st, notes = nullif(left(trim(coalesce(m->>'notes', '')), 500), ''),
      home_id = case when cur.stage = 'league' or (t.format = 'league' and cur.ko_slot is null) then coalesce(nullif(m->>'home', '')::uuid, home_id) else home_id end,
      away_id = case when cur.stage = 'league' or (t.format = 'league' and cur.ko_slot is null) then coalesce(nullif(m->>'away', '')::uuid, away_id) else away_id end, updated_by = auth.uid(), updated_at = now() where id = mid;
    if t.format = 'league' and trim(coalesce(m->>'round', '')) is distinct from coalesce(cur.round, '') then      -- cambió de jornada: puede entrar o salir de la liguilla
      sh := match_stage(t, jsonb_build_object('round', m->>'round'), cur.home_id, cur.away_id);
      update league_matches set stage = sh->>'stage', ko_leg = (sh->>'ko_leg')::int, ko_slot = case when (sh->>'ko_round')::int = cur.ko_round then cur.ko_slot end,
        home_seed = case when sh->>'stage' = 'knockout' then home_seed end, away_seed = case when sh->>'stage' = 'knockout' then away_seed end, ko_round = (sh->>'ko_round')::int where id = mid;
    end if;
    perform log_action(l, case when cur.starts_at is distinct from nullif(m->>'starts_at', '')::timestamptz or cur.venue is distinct from nullif(m->>'venue', '') then 'match.reschedule' else 'match.update' end,
      jsonb_build_object('match', mid, 'from', jsonb_build_object('starts_at', cur.starts_at, 'venue', cur.venue, 'status', cur.status), 'to', jsonb_build_object('starts_at', m->>'starts_at', 'venue', m->>'venue', 'status', st)));
  end if;
  return mid;
end $$;

create or replace function public.league_create_matches(l text, tid uuid, ms jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare m jsonb; n int := 0; t tournaments; sh jsonb;
begin
  if not is_league_admin(l, 'schedule') then raise exception 'Sin permiso'; end if;
  if not league_feature(l, 'schedule') then raise exception 'Tu plan no incluye esa función'; end if;
  if jsonb_typeof(ms) <> 'array' or jsonb_array_length(ms) > 400 then raise exception 'Datos no válidos'; end if;
  select * into t from tournaments where id = tid and league_id = l;
  if t.id is null then raise exception 'Torneo no encontrado'; end if;
  for m in select * from jsonb_array_elements(ms) loop
    sh := match_stage(t, m, (m->>'home')::uuid, (m->>'away')::uuid);
    insert into league_matches (tournament_id, league_id, round, starts_at, venue, home_id, away_id, updated_by, stage, group_label, ko_round, ko_slot, ko_leg, home_seed, away_seed)
    values (tid, l, nullif(left(trim(coalesce(m->>'round', '')), 20), ''), nullif(m->>'starts_at', '')::timestamptz, nullif(left(trim(coalesce(m->>'venue', '')), 40), ''), (m->>'home')::uuid, (m->>'away')::uuid, auth.uid(),
      sh->>'stage', sh->>'group', (sh->>'ko_round')::int, (sh->>'ko_slot')::int, (sh->>'ko_leg')::int, (sh->>'home_seed')::int, (sh->>'away_seed')::int);
    n := n + 1;
  end loop;
  perform log_action(l, 'match.generate', jsonb_build_object('tournament', tid, 'count', n));
  return n;
end $$;

create or replace function public.league_delete_match(l text, mid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare cur league_matches;
begin
  if not is_league_admin(l, 'schedule') then raise exception 'Sin permiso'; end if;
  select * into cur from league_matches where id = mid and league_id = l for update;
  if cur.id is null then raise exception 'Partido no encontrado'; end if;
  if cur.status = 'played' then raise exception 'Ese partido ya tiene resultado'; end if;
  delete from league_matches where id = mid;
  perform log_action(l, 'match.delete', jsonb_build_object('match', mid, 'round', cur.round));
end $$;

-- ---- Resultados oficiales (solo administradores con permiso; todo cambio queda en la bitácora con el antes y el después) ----
drop function if exists public.record_result(text,uuid,int,int,jsonb,text);
create or replace function public.record_result(l text, mid uuid, hg int, ag int, events jsonb default '[]', note text default null, hp int default null, ap int default null) returns void
language plpgsql security definer set search_path = public as $$
declare cur league_matches; e jsonb; k text; tm uuid; gh int := 0; ga int := 0; cnt int; pid uuid; pen text; antes uuid;
begin
  if not is_league_admin(l, 'results') then raise exception 'Sin permiso'; end if;
  select * into cur from league_matches where id = mid and league_id = l for update;
  if cur.id is null then raise exception 'Partido no encontrado'; end if;
  if (select status from tournaments where id = cur.tournament_id) = 'finished' then raise exception 'El torneo ya terminó'; end if;
  if hg is null or ag is null or hg < 0 or ag < 0 or hg > 99 or ag > 99 then raise exception 'Datos no válidos'; end if;
  if cur.stage = 'knockout' and (select format from tournaments where id = cur.tournament_id) = 'league' then      -- liguilla de una liga: manda el global
    pen := ko_decide(cur, hg, ag); antes := case when cur.status = 'played' then ko_tie_winner(cur) end;
    if pen = 'no' then hp := null; ap := null;
    elsif (pen = 'si' or hp is not null or ap is not null) and (hp is null or ap is null or hp = ap or hp not between 0 and 99 or ap not between 0 and 99) then raise exception 'El global quedó empatado: escribe los penales'; end if;
  elsif cur.stage = 'knockout' then
    if hg = ag and (hp is null or ap is null or hp = ap or hp not between 0 and 99 or ap not between 0 and 99) then raise exception 'En eliminatoria un empate se define por penales'; end if;
    if hg <> ag then hp := null; ap := null; end if;
    if cur.status = 'played' and exists (select 1 from league_matches where tournament_id = cur.tournament_id and stage = 'knockout' and ko_round = cur.ko_round + 1 and ko_slot = (cur.ko_slot + 1) / 2 and status <> 'canceled') then
      raise exception 'La siguiente ronda ya está armada: bórrala para corregir este resultado'; end if;
  else hp := null; ap := null; end if;
  if jsonb_typeof(coalesce(events, '[]')) <> 'array' or jsonb_array_length(coalesce(events, '[]')) > 100 then raise exception 'Datos no válidos'; end if;
  for e in select * from jsonb_array_elements(coalesce(events, '[]')) loop
    tm := (e->>'team')::uuid; k := e->>'kind';
    if tm not in (cur.home_id, cur.away_id) or k not in ('goal','own_goal','yellow','red') or length(trim(coalesce(e->>'player', ''))) < 1 then raise exception 'Datos no válidos'; end if;
    if k = 'goal' then if tm = cur.home_id then gh := gh + coalesce((e->>'n')::int, 1); else ga := ga + coalesce((e->>'n')::int, 1); end if;
    elsif k = 'own_goal' then if tm = cur.home_id then ga := ga + coalesce((e->>'n')::int, 1); else gh := gh + coalesce((e->>'n')::int, 1); end if; end if;
  end loop;
  if gh > hg or ga > ag then raise exception 'Los goles de los jugadores superan el marcador'; end if;
  select count(*) into cnt from match_events where match_id = mid;
  delete from match_events where match_id = mid;
  for e in select * from jsonb_array_elements(coalesce(events, '[]')) loop
    pid := event_player((e->>'team')::uuid, e->>'player_id', e->>'player');
    insert into match_events (match_id, league_id, team_id, player, player_id, kind, n) values (mid, l, (e->>'team')::uuid, left(trim(coalesce(case when nullif(e->>'player_id', '') is not null then (select name from league_players where id = pid) end, e->>'player')), 60), pid, e->>'kind', coalesce((e->>'n')::int, 1));
  end loop;
  update league_matches set status = 'played', home_goals = hg, away_goals = ag, home_pens = hp, away_pens = ap, notes = nullif(left(trim(coalesce(note, '')), 500), ''), updated_by = auth.uid(), updated_at = now() where id = mid;
  if antes is not null and ko_tie_winner(cur) is distinct from antes and ko_later(cur) then raise exception 'La siguiente ronda ya está armada: bórrala para corregir este resultado'; end if;
  perform log_action(l, case when cur.status = 'played' then 'result.correct' else 'result.record' end, jsonb_build_object('match', mid,
    'before', jsonb_build_object('status', cur.status, 'home', cur.home_goals, 'away', cur.away_goals, 'events', cnt), 'after', jsonb_build_object('home', hg, 'away', ag, 'events', jsonb_array_length(coalesce(events, '[]')))));
  perform sync_suspensions(cur.tournament_id);
end $$;

create or replace function public.clear_result(l text, mid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare cur league_matches;
begin
  if not is_league_admin(l, 'results') then raise exception 'Sin permiso'; end if;
  select * into cur from league_matches where id = mid and league_id = l and status = 'played' for update;
  if cur.id is null then raise exception 'Partido no encontrado'; end if;
  if (select status from tournaments where id = cur.tournament_id) = 'finished' then raise exception 'El torneo ya terminó'; end if;
  if cur.stage = 'knockout' and (case when (select format from tournaments where id = cur.tournament_id) = 'league' then ko_later(cur)
      else exists (select 1 from league_matches where tournament_id = cur.tournament_id and stage = 'knockout' and ko_round = cur.ko_round + 1 and ko_slot = (cur.ko_slot + 1) / 2 and status <> 'canceled') end) then
    raise exception 'La siguiente ronda ya está armada: bórrala para corregir este resultado'; end if;
  delete from match_events where match_id = mid; delete from match_players where match_id = mid;
  update league_matches set status = 'scheduled', home_goals = null, away_goals = null, home_pens = null, away_pens = null, updated_by = auth.uid(), updated_at = now() where id = mid;
  perform log_action(l, 'result.clear', jsonb_build_object('match', mid, 'before', jsonb_build_object('home', cur.home_goals, 'away', cur.away_goals)));
  perform sync_suspensions(cur.tournament_id);
end $$;

grant execute on function public.create_tournament(text,jsonb), public.update_tournament(text,uuid,jsonb), public.set_tournament_status(text,uuid,text),
  public.add_tournament_team(text,uuid,text,uuid,text), public.remove_tournament_team(text,uuid), public.league_save_match(text,jsonb),
  public.league_create_matches(text,uuid,jsonb), public.league_delete_match(text,uuid), public.record_result(text,uuid,int,int,jsonb,text,int,int),
  public.clear_result(text,uuid) to authenticated;

-- ============ Etapa 6 del producto: administradores, sanciones, objeciones, finanzas de liga ============
-- Las finanzas de la liga (cargos y pagos de los equipos a la liga) son registros administrativos de la liga.
-- No tienen relación con las suscripciones ni el contrato con la plataforma (tablas subscriptions y league_contracts).

create or replace function public.valid_admin_perms(p text[]) returns boolean language sql immutable as $$
  select coalesce(p <@ array['teams','tournaments','schedule','results','sanctions','finance','registration','gate','audit','settings']::text[], false) $$;

create table if not exists public.admin_invites (
  code text primary key,
  league_id text not null references public.leagues(id) on delete cascade,
  perms text[] not null check (valid_admin_perms(perms)),
  label text check (label is null or length(label) <= 60),
  expires_at timestamptz not null,
  active boolean not null default true,
  used_by uuid references auth.users(id), used_at timestamptz,
  created_by uuid references auth.users(id), created_at timestamptz not null default now()
);
alter table public.admin_invites enable row level security;
drop policy if exists admin_invites_read on public.admin_invites;
create policy admin_invites_read on public.admin_invites for select using (is_league_admin(league_id, 'admins'));
grant select on public.admin_invites to authenticated;

create or replace function public.create_admin_invite(l text, p text[], lbl text default null, days int default 7) returns text
language plpgsql security definer set search_path = public as $$
declare raw text; c text;
begin
  if not is_league_admin(l, 'admins') then raise exception 'Sin permiso'; end if;
  if p is null or cardinality(p) = 0 or not valid_admin_perms(p) then raise exception 'Datos no válidos'; end if;
  if days is null or days < 1 or days > 60 then raise exception 'Datos no válidos'; end if;
  raw := upper(substr(md5(gen_random_uuid()::text || clock_timestamp()::text), 1, 12));
  c := substr(raw, 1, 4) || '-' || substr(raw, 5, 4) || '-' || substr(raw, 9, 4);
  insert into admin_invites (code, league_id, perms, label, expires_at, created_by) values (c, l, p, nullif(left(trim(coalesce(lbl, '')), 60), ''), now() + make_interval(days => days), auth.uid());
  perform log_action(l, 'admin.invite', jsonb_build_object('code_end', right(c, 4), 'perms', p));
  return c;
end $$;

create or replace function public.revoke_admin_invite(l text, c text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_league_admin(l, 'admins') then raise exception 'Sin permiso'; end if;
  update admin_invites set active = false where code = c and league_id = l;
  perform log_action(l, 'admin.invite_revoke', jsonb_build_object('code_end', right(c, 4)));
end $$;

-- Un código sirve una sola vez. Comparte el límite de intentos fallidos con las invitaciones de equipos.
create or replace function public.accept_admin_invite(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare inv admin_invites; cid text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')); lim int; n int; cur league_admins;
begin
  if auth.uid() is null then raise exception 'Inicia sesión primero'; end if;
  if (select count(*) from invite_attempts where user_id = auth.uid() and at > now() - interval '1 hour') >= 8 then return jsonb_build_object('error', 'throttled'); end if;
  select * into inv from admin_invites i where i.code = substr(cid, 1, 4) || '-' || substr(cid, 5, 4) || '-' || substr(cid, 9, 4) and i.active and i.used_by is null and i.expires_at > now() for update;
  if inv.code is null then insert into invite_attempts (user_id) values (auth.uid()); return jsonb_build_object('error', 'invalid'); end if;
  select * into cur from league_admins where league_id = inv.league_id and user_id = auth.uid();
  if cur.user_id is not null and cur.status = 'active' then return jsonb_build_object('error', 'already'); end if;
  lim := (entitlement('league', inv.league_id)->'limits'->>'admins')::int;
  select count(*) into n from league_admins where league_id = inv.league_id and status = 'active';
  if lim is not null and n >= lim then return jsonb_build_object('error', 'limit'); end if;
  insert into league_admins (league_id, user_id, role, perms, status) values (inv.league_id, auth.uid(), 'admin', inv.perms, 'active')
    on conflict (league_id, user_id) do update set status = 'active', perms = excluded.perms, role = 'admin';
  update admin_invites set used_by = auth.uid(), used_at = now(), active = false where code = inv.code;
  perform log_action(inv.league_id, 'admin.join', jsonb_build_object('user', auth.uid(), 'perms', inv.perms));
  return jsonb_build_object('ok', true, 'league', (select name from leagues where id = inv.league_id), 'league_id', inv.league_id);
end $$;

create or replace function public.set_admin_perms(l text, u uuid, p text[]) returns void
language plpgsql security definer set search_path = public as $$
declare cur league_admins;
begin
  if not is_league_admin(l, 'admins') then raise exception 'Sin permiso'; end if;
  if p is null or not valid_admin_perms(p) then raise exception 'Datos no válidos'; end if;
  select * into cur from league_admins where league_id = l and user_id = u and status = 'active' for update;
  if cur.user_id is null then raise exception 'Administrador no encontrado'; end if;
  if cur.role = 'owner' then raise exception 'El superadministrador no se modifica'; end if;
  update league_admins set perms = p where league_id = l and user_id = u;
  perform log_action(l, 'admin.perms', jsonb_build_object('user', u, 'before', cur.perms, 'after', p));
end $$;

create or replace function public.revoke_admin(l text, u uuid) returns void
language plpgsql security definer set search_path = public as $$
declare cur league_admins;
begin
  if not is_league_admin(l, 'admins') then raise exception 'Sin permiso'; end if;
  select * into cur from league_admins where league_id = l and user_id = u and status = 'active' for update;
  if cur.user_id is null then raise exception 'Administrador no encontrado'; end if;
  if cur.role = 'owner' then raise exception 'El superadministrador no se modifica'; end if;
  update league_admins set status = 'revoked' where league_id = l and user_id = u;
  perform log_action(l, 'admin.revoke', jsonb_build_object('user', u, 'perms', cur.perms));
end $$;

create or replace function public.league_admins_list(l text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_league_admin(l, 'admins') then raise exception 'Sin permiso'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('user_id', a.user_id, 'email', u.email, 'role', a.role, 'perms', a.perms, 'status', a.status, 'since', a.created_at) order by a.role, a.created_at)
    from league_admins a join auth.users u on u.id = a.user_id where a.league_id = l), '[]');
end $$;

-- Historial de la liga con el nombre (correo) de quien actuó; ref filtra por un registro concreto (partido, sanción, objeción…).
create or replace function public.audit_view(l text, lim int default 100, ref text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_league_admin(l, 'audit') then raise exception 'Sin permiso'; end if;
  return coalesce((select jsonb_agg(x order by x->>'at' desc) from (
    select jsonb_build_object('id', a.id, 'action', a.action, 'detail', a.detail, 'at', a.at, 'actor', u.email) x
    from audit_log a left join auth.users u on u.id = a.actor
    where a.league_id = l and (ref is null or exists (select 1 from jsonb_each_text(a.detail) e where e.value = ref))
    order by a.at desc, a.id desc limit least(greatest(coalesce(lim, 100), 1), 500)) s), '[]');
end $$;

-- ---- Finanzas de la liga ----
create table if not exists public.sanctions (
  id uuid primary key default gen_random_uuid(),
  league_id text not null references public.leagues(id) on delete cascade,
  tournament_id uuid references public.tournaments(id) on delete set null,
  team_id uuid references public.tournament_teams(id) on delete set null,
  player text check (player is null or length(trim(player)) between 1 and 60),
  kind text not null check (kind in ('amonestacion','suspension','multa','puntos','expulsion')),
  reason text not null check (length(trim(reason)) between 3 and 500),
  matches smallint check (matches is null or matches between 1 and 99),
  points smallint check (points is null or points between 1 and 50),
  amount numeric(10,2) check (amount is null or (amount > 0 and amount <= 100000)),
  starts_on date, ends_on date, evidence text check (evidence is null or length(evidence) <= 500),
  status text not null default 'active' check (status in ('active','served','revoked')),
  created_by uuid references auth.users(id), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (team_id is not null or player is not null),
  check (kind <> 'multa' or amount is not null),
  check (kind <> 'puntos' or (points is not null and team_id is not null)),
  check (kind <> 'suspension' or matches is not null or ends_on is not null),
  check (ends_on is null or starts_on is null or ends_on >= starts_on)
);
create index if not exists sanctions_league on public.sanctions (league_id, created_at desc);

create table if not exists public.disputes (
  id uuid primary key default gen_random_uuid(),
  league_id text not null references public.leagues(id) on delete cascade,
  tournament_id uuid references public.tournaments(id) on delete set null,
  match_id uuid references public.league_matches(id) on delete set null,
  sanction_id uuid references public.sanctions(id) on delete set null,
  team_id uuid references public.tournament_teams(id) on delete set null,
  kind text not null check (kind in ('objection','protest')),
  subject text not null check (length(trim(subject)) between 3 and 120),
  detail text check (detail is null or length(detail) <= 2000),
  status text not null default 'open' check (status in ('open','in_review','accepted','rejected','withdrawn')),
  resolution text check (resolution is null or length(resolution) <= 2000),
  resolved_by uuid references auth.users(id), resolved_at timestamptz,
  created_by uuid references auth.users(id), created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists disputes_league on public.disputes (league_id, created_at desc);

create table if not exists public.league_charges (
  id uuid primary key default gen_random_uuid(),
  league_id text not null references public.leagues(id) on delete cascade,
  tournament_id uuid references public.tournaments(id) on delete set null,
  team_id uuid not null references public.tournament_teams(id),
  concept text not null check (length(trim(concept)) between 2 and 80),
  amount numeric(10,2) not null check (amount > 0 and amount <= 1000000),
  due_on date, sanction_id uuid references public.sanctions(id) on delete set null,
  status text not null default 'active' check (status in ('active','void')), void_reason text check (void_reason is null or length(void_reason) <= 300),
  created_by uuid references auth.users(id), created_at timestamptz not null default now()
);
create index if not exists charges_league on public.league_charges (league_id, created_at desc);

create table if not exists public.league_movements (
  id uuid primary key default gen_random_uuid(),
  league_id text not null references public.leagues(id) on delete cascade,
  tournament_id uuid references public.tournaments(id) on delete set null,
  team_id uuid references public.tournament_teams(id),
  charge_id uuid references public.league_charges(id),
  kind text not null check (kind in ('payment','income','expense')),
  concept text not null check (length(trim(concept)) between 2 and 80),
  amount numeric(10,2) not null check (amount > 0 and amount <= 1000000),
  method text not null default 'efectivo' check (method in ('efectivo','transferencia','otro')),
  paid_on date not null default current_date, note text check (note is null or length(note) <= 300),
  status text not null default 'active' check (status in ('active','void')), void_reason text check (void_reason is null or length(void_reason) <= 300),
  created_by uuid references auth.users(id), created_at timestamptz not null default now(),
  check (kind <> 'payment' or team_id is not null)
);
create index if not exists movements_league on public.league_movements (league_id, paid_on desc);

-- De dónde salió una suspensión puesta por tarjetas, y si la cerró la cuenta de partidos (no una persona).
alter table public.sanctions add column if not exists origin text check (origin is null or origin in ('red','yellow'));
alter table public.sanctions add column if not exists match_id uuid references public.league_matches(id) on delete set null;
alter table public.sanctions add column if not exists auto_closed boolean not null default false;
alter table public.sanctions add column if not exists player_id uuid;             -- a quién, en el padrón (ver «Registro único»)
create index if not exists sanctions_player on public.sanctions (player_id) where player_id is not null;
alter table public.sanctions enable row level security; alter table public.disputes enable row level security;
alter table public.league_charges enable row level security; alter table public.league_movements enable row level security;
drop policy if exists sanctions_read on public.sanctions; create policy sanctions_read on public.sanctions for select using (is_league_admin(league_id, 'sanctions'));
drop policy if exists disputes_read on public.disputes; create policy disputes_read on public.disputes for select using (is_league_admin(league_id, 'sanctions'));
drop policy if exists charges_read on public.league_charges; create policy charges_read on public.league_charges for select using (is_league_admin(league_id, 'finance'));
drop policy if exists movements_read on public.league_movements; create policy movements_read on public.league_movements for select using (is_league_admin(league_id, 'finance'));
grant select on public.sanctions, public.disputes, public.league_charges, public.league_movements to authenticated;

create or replace function public.save_sanction(l text, s jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare sid uuid := nullif(s->>'id', '')::uuid; cur sanctions; tm tournament_teams; k text := s->>'kind'; cid uuid; pid uuid; pn text := s->>'player';
begin
  if not is_league_admin(l, 'sanctions') then raise exception 'Sin permiso'; end if;
  if not league_feature(l, 'sanctions') then raise exception 'Tu plan no incluye esa función'; end if;
  if nullif(s->>'team', '') is not null then
    select * into tm from tournament_teams where id = (s->>'team')::uuid and league_id = l;
    if tm.id is null then raise exception 'Equipo no encontrado'; end if;
  end if;
  if sid is null then
    if tm.id is not null then pid := event_player(tm.id, s->>'player_id', pn); elsif nullif(s->>'player_id', '') is not null then select id into pid from league_players where id::text = s->>'player_id' and league_id = l and status <> 'merged'; if pid is null then raise exception 'Jugador no encontrado'; end if; end if;
    if nullif(s->>'player_id', '') is not null then select name into pn from league_players where id = pid; end if;
    insert into sanctions (league_id, tournament_id, team_id, player_id, player, kind, reason, matches, points, amount, starts_on, ends_on, evidence, created_by)
    values (l, tm.tournament_id, tm.id, pid, nullif(left(trim(coalesce(pn, '')), 60), ''), k, left(trim(coalesce(s->>'reason', '')), 500), nullif(s->>'matches', '')::int, nullif(s->>'points', '')::int,
      nullif(s->>'amount', '')::numeric, nullif(s->>'starts_on', '')::date, nullif(s->>'ends_on', '')::date, nullif(left(trim(coalesce(s->>'evidence', '')), 500), ''), auth.uid()) returning id into sid;
    if k = 'multa' and tm.id is not null and coalesce((s->>'charge')::boolean, false) then
      insert into league_charges (league_id, tournament_id, team_id, concept, amount, sanction_id, created_by)
      values (l, tm.tournament_id, tm.id, left('Multa: ' || trim(s->>'reason'), 80), (s->>'amount')::numeric, sid, auth.uid()) returning id into cid;
      if not league_feature(l, 'league_finance') then raise exception 'Tu plan no incluye esa función'; end if;
    end if;
    perform log_action(l, 'sanction.create', jsonb_build_object('sanction', sid, 'kind', k, 'team', tm.id, 'player', pn, 'player_id', pid, 'charge', cid));
  else
    select * into cur from sanctions where id = sid and league_id = l for update;
    if cur.id is null then raise exception 'Sanción no encontrada'; end if;
    if cur.status = 'revoked' then raise exception 'Esa sanción está revocada'; end if;
    update sanctions set reason = left(trim(coalesce(s->>'reason', reason)), 500), matches = nullif(coalesce(s->>'matches', matches::text), '')::int, points = nullif(coalesce(s->>'points', points::text), '')::int,
      amount = nullif(coalesce(s->>'amount', amount::text), '')::numeric, starts_on = nullif(coalesce(s->>'starts_on', starts_on::text), '')::date, ends_on = nullif(coalesce(s->>'ends_on', ends_on::text), '')::date,
      evidence = case when s ? 'evidence' then nullif(left(trim(coalesce(s->>'evidence', '')), 500), '') else evidence end, updated_at = now() where id = sid;
    perform log_action(l, 'sanction.update', jsonb_build_object('sanction', sid, 'before', jsonb_build_object('reason', cur.reason, 'matches', cur.matches, 'points', cur.points, 'amount', cur.amount, 'ends_on', cur.ends_on, 'evidence', cur.evidence),
      'after', jsonb_build_object('reason', s->>'reason', 'matches', s->>'matches', 'points', s->>'points', 'amount', s->>'amount', 'ends_on', s->>'ends_on', 'evidence', s->>'evidence')));
  end if;
  perform sync_suspensions((select tournament_id from sanctions where id = sid));
  return sid;
end $$;

create or replace function public.set_sanction_status(l text, sid uuid, st text, note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare cur sanctions;
begin
  if not is_league_admin(l, 'sanctions') then raise exception 'Sin permiso'; end if;
  if st not in ('active','served','revoked') then raise exception 'Datos no válidos'; end if;
  select * into cur from sanctions where id = sid and league_id = l for update;
  if cur.id is null then raise exception 'Sanción no encontrada'; end if;
  if cur.status = 'revoked' then raise exception 'Esa sanción está revocada'; end if;
  if st = 'revoked' and length(trim(coalesce(note, ''))) < 3 then raise exception 'Escribe el motivo'; end if;
  update sanctions set status = st, auto_closed = false, updated_at = now() where id = sid;
  if st = 'revoked' then update league_charges set status = 'void', void_reason = 'Sanción revocada' where sanction_id = sid and status = 'active'; end if;
  perform log_action(l, 'sanction.status', jsonb_build_object('sanction', sid, 'from', cur.status, 'to', st, 'note', left(note, 300)));
end $$;

create or replace function public.file_dispute(l text, d jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare did uuid; tid uuid; m league_matches; tm tournament_teams;
begin
  if not is_league_admin(l, 'sanctions') then raise exception 'Sin permiso'; end if;
  if not league_feature(l, 'sanctions') then raise exception 'Tu plan no incluye esa función'; end if;
  if d->>'kind' not in ('objection','protest') then raise exception 'Datos no válidos'; end if;
  if nullif(d->>'match', '') is not null then select * into m from league_matches where id = (d->>'match')::uuid and league_id = l; if m.id is null then raise exception 'Partido no encontrado'; end if; tid := m.tournament_id; end if;
  if nullif(d->>'team', '') is not null then select * into tm from tournament_teams where id = (d->>'team')::uuid and league_id = l; if tm.id is null then raise exception 'Equipo no encontrado'; end if; tid := coalesce(tid, tm.tournament_id); end if;
  if nullif(d->>'sanction', '') is not null and not exists (select 1 from sanctions where id = (d->>'sanction')::uuid and league_id = l) then raise exception 'Sanción no encontrada'; end if;
  insert into disputes (league_id, tournament_id, match_id, sanction_id, team_id, kind, subject, detail, created_by)
  values (l, tid, m.id, nullif(d->>'sanction', '')::uuid, tm.id, d->>'kind', left(trim(coalesce(d->>'subject', '')), 120), nullif(left(trim(coalesce(d->>'detail', '')), 2000), ''), auth.uid()) returning id into did;
  perform log_action(l, 'dispute.file', jsonb_build_object('dispute', did, 'kind', d->>'kind', 'match', m.id, 'sanction', d->>'sanction', 'team', tm.id));
  return did;
end $$;

create or replace function public.resolve_dispute(l text, did uuid, st text, res text default null) returns void
language plpgsql security definer set search_path = public as $$
declare cur disputes;
begin
  if not is_league_admin(l, 'sanctions') then raise exception 'Sin permiso'; end if;
  if st not in ('open','in_review','accepted','rejected','withdrawn') then raise exception 'Datos no válidos'; end if;
  select * into cur from disputes where id = did and league_id = l for update;
  if cur.id is null then raise exception 'Objeción no encontrada'; end if;
  if st in ('accepted','rejected') and length(trim(coalesce(res, ''))) < 3 then raise exception 'Escribe la resolución'; end if;
  update disputes set status = st, resolution = case when st in ('accepted','rejected') then left(trim(res), 2000) else coalesce(nullif(left(trim(coalesce(res, '')), 2000), ''), resolution) end,
    resolved_by = case when st in ('accepted','rejected','withdrawn') then auth.uid() else null end, resolved_at = case when st in ('accepted','rejected','withdrawn') then now() else null end, updated_at = now() where id = did;
  perform log_action(l, case when cur.status in ('accepted','rejected','withdrawn') then 'dispute.change' else 'dispute.resolve' end,
    jsonb_build_object('dispute', did, 'before', jsonb_build_object('status', cur.status, 'resolution', cur.resolution), 'after', jsonb_build_object('status', st, 'resolution', left(res, 2000))));
end $$;

create or replace function public.create_charges(l text, tid uuid, p_concept text, p_amount numeric, p_due date default null, p_team uuid default null) returns int
language plpgsql security definer set search_path = public as $$
declare n int := 0; r tournament_teams; cn text := left(trim(coalesce(p_concept, '')), 80);
begin
  if not is_league_admin(l, 'finance') then raise exception 'Sin permiso'; end if;
  if not league_feature(l, 'league_finance') then raise exception 'Tu plan no incluye esa función'; end if;
  if length(cn) < 2 or p_amount is null or p_amount <= 0 or p_amount > 1000000 then raise exception 'Datos no válidos'; end if;
  if not exists (select 1 from tournaments where id = tid and league_id = l) then raise exception 'Torneo no encontrado'; end if;
  for r in select * from tournament_teams where tournament_id = tid and league_id = l and status = 'active' and (p_team is null or id = p_team) loop
    if not exists (select 1 from league_charges where team_id = r.id and lower(concept) = lower(cn) and status = 'active' and sanction_id is null) then    -- sin duplicar el mismo concepto
      insert into league_charges (league_id, tournament_id, team_id, concept, amount, due_on, created_by) values (l, tid, r.id, cn, p_amount, p_due, auth.uid()); n := n + 1;
    end if;
  end loop;
  if p_team is not null and n = 0 then raise exception 'Ese cargo ya existe para el equipo'; end if;
  perform log_action(l, 'charge.create', jsonb_build_object('tournament', tid, 'concept', cn, 'amount', p_amount, 'count', n));
  return n;
end $$;

create or replace function public.void_charge(l text, cid uuid, reason text) returns void
language plpgsql security definer set search_path = public as $$
declare cur league_charges;
begin
  if not is_league_admin(l, 'finance') then raise exception 'Sin permiso'; end if;
  if length(trim(coalesce(reason, ''))) < 3 then raise exception 'Escribe el motivo'; end if;
  select * into cur from league_charges where id = cid and league_id = l and status = 'active' for update;
  if cur.id is null then raise exception 'Cargo no encontrado'; end if;
  update league_charges set status = 'void', void_reason = left(trim(reason), 300) where id = cid;
  perform log_action(l, 'charge.void', jsonb_build_object('charge', cid, 'team', cur.team_id, 'concept', cur.concept, 'amount', cur.amount, 'reason', left(reason, 300)));
end $$;

create or replace function public.record_movement(l text, m jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare mid uuid; k text := m->>'kind'; tm tournament_teams; ch league_charges; amt numeric := nullif(m->>'amount', '')::numeric;
begin
  if not is_league_admin(l, 'finance') then raise exception 'Sin permiso'; end if;
  if not league_feature(l, 'league_finance') then raise exception 'Tu plan no incluye esa función'; end if;
  if k not in ('payment','income','expense') or amt is null or amt <= 0 then raise exception 'Datos no válidos'; end if;
  if nullif(m->>'team', '') is not null then select * into tm from tournament_teams where id = (m->>'team')::uuid and league_id = l; if tm.id is null then raise exception 'Equipo no encontrado'; end if; end if;
  if k = 'payment' and tm.id is null then raise exception 'Elige el equipo que pagó'; end if;
  if k <> 'payment' and length(trim(coalesce(m->>'concept', ''))) < 2 then raise exception 'Escribe el concepto'; end if;
  if nullif(m->>'charge', '') is not null then
    select * into ch from league_charges where id = (m->>'charge')::uuid and league_id = l and status = 'active';
    if ch.id is null or ch.team_id is distinct from tm.id then raise exception 'Cargo no encontrado'; end if;
  end if;
  insert into league_movements (league_id, tournament_id, team_id, charge_id, kind, concept, amount, method, paid_on, note, created_by)
  values (l, coalesce(tm.tournament_id, ch.tournament_id), tm.id, ch.id, k, left(trim(coalesce(nullif(trim(m->>'concept'), ''), ch.concept, case when k = 'payment' then 'Pago' end, '')), 80), amt, coalesce(nullif(m->>'method', ''), 'efectivo'),
    coalesce(nullif(m->>'paid_on', '')::date, current_date), nullif(left(trim(coalesce(m->>'note', '')), 300), ''), auth.uid()) returning id into mid;
  perform log_action(l, 'movement.' || k, jsonb_build_object('movement', mid, 'team', tm.id, 'charge', ch.id, 'amount', amt));
  return mid;
end $$;

create or replace function public.void_movement(l text, mid uuid, reason text) returns void
language plpgsql security definer set search_path = public as $$
declare cur league_movements;
begin
  if not is_league_admin(l, 'finance') then raise exception 'Sin permiso'; end if;
  if length(trim(coalesce(reason, ''))) < 3 then raise exception 'Escribe el motivo'; end if;
  select * into cur from league_movements where id = mid and league_id = l and status = 'active' for update;
  if cur.id is null then raise exception 'Movimiento no encontrado'; end if;
  update league_movements set status = 'void', void_reason = left(trim(reason), 300) where id = mid;
  perform log_action(l, 'movement.void', jsonb_build_object('movement', mid, 'kind', cur.kind, 'team', cur.team_id, 'amount', cur.amount, 'reason', left(reason, 300)));
end $$;

grant execute on function public.create_admin_invite(text,text[],text,int), public.revoke_admin_invite(text,text), public.accept_admin_invite(text),
  public.set_admin_perms(text,uuid,text[]), public.revoke_admin(text,uuid), public.league_admins_list(text), public.audit_view(text,int,text),
  public.save_sanction(text,jsonb), public.set_sanction_status(text,uuid,text,text), public.file_dispute(text,jsonb), public.resolve_dispute(text,uuid,text,text),
  public.create_charges(text,uuid,text,numeric,date,uuid), public.void_charge(text,uuid,text), public.record_movement(text,jsonb), public.void_movement(text,uuid,text) to authenticated;

-- Descuentos de puntos por sanción: los ve cualquier administrador de la liga (la tabla de posiciones debe ser igual para todos),
-- sin exponer el resto de los datos de la sanción.
create or replace function public.standings_adjustments(l text, tid uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_league_admin(l) then raise exception 'Sin permiso'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('team_id', team_id, 'points', pts)) from (
    select team_id, sum(points)::int as pts from sanctions where league_id = l and tournament_id = tid and kind = 'puntos' and status <> 'revoked' group by team_id) x), '[]');
end $$;
grant execute on function public.standings_adjustments(text,uuid) to authenticated;

-- ============ Etapa 7 del producto: registro de jugadores, padrón central y credenciales ============
-- Reglas de registro por liga (foto, documento, aprobación de lo que mandan los delegados). Valores por omisión: foto y documento opcionales, con aprobación.
create or replace function public.reg_rules(l text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('photo', 'optional', 'doc', 'off', 'delegate_approval', true) || coalesce((select settings->'registration' from leagues where id = l), '{}') $$;
revoke all on function public.reg_rules(text) from public, anon, authenticated;

create or replace function public.set_registration_rules(l text, r jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_league_admin(l, 'settings') then raise exception 'Sin permiso'; end if;
  if (r->>'photo') not in ('off','optional','required') or (r->>'doc') not in ('off','optional','required') or jsonb_typeof(r->'delegate_approval') <> 'boolean' then raise exception 'Datos no válidos'; end if;
  update leagues set settings = jsonb_set(settings, '{registration}', jsonb_build_object('photo', r->>'photo', 'doc', r->>'doc', 'delegate_approval', r->'delegate_approval')) where id = l;
  perform log_action(l, 'registration.rules', jsonb_build_object('rules', r));
end $$;
create or replace function public.registration_rules(l text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not (is_league_admin(l) ) then raise exception 'Sin permiso'; end if;
  return reg_rules(l);
end $$;

-- Nombre normalizado: minúsculas, sin acentos, sin signos ni espacios repetidos.
create or replace function public.norm_name(x text) returns text language sql immutable as $$
  select trim(regexp_replace(translate(lower(coalesce(x, '')), 'áàäâãéèëêíìïîóòöôõúùüûñç', 'aaaaaeeeeiiiiooooouuuunc'), '[^a-z0-9]+', ' ', 'g')) $$;

create table if not exists public.league_players (
  id uuid primary key default gen_random_uuid(),
  league_id text not null references public.leagues(id) on delete cascade,
  name text not null check (length(trim(name)) between 2 and 80),
  norm text not null,
  birth_date date check (birth_date is null or (birth_date > date '1900-01-01' and birth_date <= current_date)),
  doc_id text check (doc_id is null or length(doc_id) between 3 and 30), doc_norm text,
  photo_path text check (photo_path is null or length(photo_path) <= 300),
  status text not null default 'pending' check (status in ('pending','active','inactive')),
  created_by uuid references auth.users(id), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (birth_date is not null or doc_norm is not null)      -- identidad mínima para no duplicar
);
create unique index if not exists lp_doc on public.league_players (league_id, doc_norm) where doc_norm is not null;
drop index if exists public.lp_name;                                          -- antes no dejaba registrar a dos personas con el mismo nombre y la misma fecha; ahora decide el encargado (ver «Registro único»)
create index if not exists lp_name_birth on public.league_players (league_id, norm, birth_date);
create index if not exists lp_birth on public.league_players (league_id, birth_date);
create index if not exists lp_search on public.league_players (league_id, norm);

create table if not exists public.player_registrations (
  id uuid primary key default gen_random_uuid(),
  league_id text not null references public.leagues(id) on delete cascade,
  player_id uuid not null references public.league_players(id),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  team_id uuid not null references public.tournament_teams(id),
  number smallint check (number is null or number between 0 and 99),
  status text not null default 'pending' check (status in ('pending','active','rejected','removed')),
  via text not null check (via in ('office','delegate','link')),
  requested_by uuid references auth.users(id), decided_by uuid references auth.users(id), decided_at timestamptz,
  note text check (note is null or length(note) <= 200),
  created_at timestamptz not null default now()
);
create unique index if not exists pr_one_team on public.player_registrations (tournament_id, player_id) where status in ('pending','active');
create unique index if not exists pr_number on public.player_registrations (team_id, number) where status = 'active' and number is not null;
create index if not exists pr_league on public.player_registrations (league_id, status);

create table if not exists public.registration_links (
  code text primary key,
  league_id text not null references public.leagues(id) on delete cascade,
  team_id uuid not null references public.tournament_teams(id) on delete cascade,
  max_uses int not null check (max_uses between 1 and 200), uses int not null default 0,
  expires_at timestamptz not null, active boolean not null default true,
  created_by uuid references auth.users(id), created_at timestamptz not null default now()
);

alter table public.league_players enable row level security; alter table public.player_registrations enable row level security; alter table public.registration_links enable row level security;
drop policy if exists lp_read on public.league_players; create policy lp_read on public.league_players for select using (is_league_admin(league_id, 'registration'));
drop policy if exists pr_read on public.player_registrations; create policy pr_read on public.player_registrations for select using (is_league_admin(league_id, 'registration'));
drop policy if exists rl_read on public.registration_links; create policy rl_read on public.registration_links for select using (is_league_admin(league_id, 'registration'));
grant select on public.league_players, public.player_registrations, public.registration_links to authenticated;

-- Planes de entrenamiento del jugador. El perfil lo llena el propio jugador (posición, rol,
-- formato, qué quiere mejorar, días y minutos); el plan lo genera la app por reglas locales
-- (app/entrenamiento.js), sin modelo de lenguaje. Las escrituras pasan solo por funciones:
-- el jugador se identifica con nombre + fecha de nacimiento (la misma identidad del padrón)
-- y la liga lo hace con su permiso de registro.
create table if not exists public.player_training_profiles (
  id uuid primary key default gen_random_uuid(),
  league_id text not null references public.leagues(id) on delete cascade,
  player_id uuid not null references public.league_players(id) on delete cascade,
  position text not null check (position in ('portero','defensa','mediocampo','delantero')),
  role text check (role is null or role in ('POR','DFC','LAT','MCD','MC','MCO','MI','MD','EXT','DC')),
  format smallint check (format is null or format in (7,11)),
  focuses text[] not null check (coalesce(array_length(focuses, 1), 0) between 1 and 3 and focuses <@ array['vel','tir','pas','reg','def','fis','res','agi','aer','por']),
  days_per_week smallint not null default 3 check (days_per_week between 1 and 5),
  minutes smallint not null default 45 check (minutes between 20 and 90),
  self_attrs jsonb check (self_attrs is null or (jsonb_typeof(self_attrs) = 'object' and length(self_attrs::text) <= 500)),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (league_id, player_id)
);
create table if not exists public.player_training_plans (
  id uuid primary key default gen_random_uuid(),
  league_id text not null references public.leagues(id) on delete cascade,
  player_id uuid not null references public.league_players(id) on delete cascade,
  profile_hash text not null check (length(profile_hash) between 1 and 64),
  plan jsonb not null check (jsonb_typeof(plan) = 'object' and length(plan::text) <= 20000),
  generated_at timestamptz not null default now(),
  unique (league_id, player_id)
);
alter table public.player_training_profiles enable row level security; alter table public.player_training_plans enable row level security;
drop policy if exists tp_read on public.player_training_profiles; create policy tp_read on public.player_training_profiles for select using (is_league_admin(league_id, 'registration'));
drop policy if exists tpl_read on public.player_training_plans; create policy tpl_read on public.player_training_plans for select using (is_league_admin(league_id, 'registration'));
grant select on public.player_training_profiles, public.player_training_plans to authenticated;

-- Validador interno (sin permisos para nadie): null si el perfil y el plan son válidos, o el mensaje del problema.
create or replace function public.training_check(prof jsonb, plan jsonb, h text) returns text
language plpgsql immutable set search_path = public as $$
begin
  if prof is null or jsonb_typeof(prof) <> 'object' then return 'Falta el perfil'; end if;
  if not (prof->>'position' in ('portero','defensa','mediocampo','delantero')) then return 'Posición no válida'; end if;
  if prof->>'role' is not null and not (prof->>'role' in ('POR','DFC','LAT','MCD','MC','MCO','MI','MD','EXT','DC')) then return 'Rol no válido'; end if;
  if prof->>'role' is not null and not ((prof->>'role' = 'POR' and prof->>'position' = 'portero') or (prof->>'role' in ('DFC','LAT') and prof->>'position' = 'defensa') or (prof->>'role' in ('MCD','MC','MCO','MI','MD') and prof->>'position' = 'mediocampo') or (prof->>'role' in ('EXT','DC') and prof->>'position' = 'delantero')) then return 'El rol no corresponde a la posición'; end if;
  if prof->>'format' is not null and not (prof->>'format' in ('7','11')) then return 'Formato no válido'; end if;
  if jsonb_typeof(prof->'focuses') <> 'array' then return 'Elige de 1 a 3 cosas para mejorar'; end if;
  if jsonb_array_length(prof->'focuses') < 1 or jsonb_array_length(prof->'focuses') > 3 then return 'Elige de 1 a 3 cosas para mejorar'; end if;
  if exists (select 1 from jsonb_array_elements_text(prof->'focuses') f where f not in ('vel','tir','pas','reg','def','fis','res','agi','aer','por')) then return 'Hay cosas para mejorar no válidas'; end if;
  if (select count(distinct f) from jsonb_array_elements_text(prof->'focuses') f) <> jsonb_array_length(prof->'focuses') then return 'Las cosas para mejorar no se repiten'; end if;
  if prof->>'days' is null or (prof->>'days') !~ '^[1-5]$' then return 'Los días por semana son de 1 a 5'; end if;
  if prof->>'minutes' is null or (prof->>'minutes') !~ '^\d+$' or (prof->>'minutes')::int not between 20 and 90 then return 'Los minutos por sesión son de 20 a 90'; end if;
  if prof->'attrs' is not null and (jsonb_typeof(prof->'attrs') <> 'object' or length((prof->'attrs')::text) > 500) then return 'La autoevaluación no es válida'; end if;
  if plan is null or jsonb_typeof(plan) <> 'object' or length(plan::text) > 20000 then return 'El plan no es válido'; end if;
  if h is null or length(h) > 64 then return 'Falta la huella del perfil'; end if;
  return null;
end $$;
revoke all on function public.training_check(jsonb,jsonb,text) from public, anon, authenticated;

-- Identifica al jugador por nombre + fecha de nacimiento (la misma identidad del padrón) y
-- devuelve su perfil y su plan guardados. No revela si el nombre existe: sin coincidencia
-- activa responde igual que con datos mal formados.
create or replace function public.training_identify(l text, p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare pl league_players; team text; prof player_training_profiles; pln player_training_plans;
begin
  if not rate_ok('training-id', client_key(), 30, 600) then return jsonb_build_object('error', 'rate'); end if;
  if p is null or jsonb_typeof(p) <> 'object' or length(p::text) > 1000 then return jsonb_build_object('error', 'data'); end if;
  if (p->>'name') is null or (p->>'birth_date') !~ '^\d{4}-\d{2}-\d{2}$' then return jsonb_build_object('error', 'not_found'); end if;
  select * into pl from league_players where league_id = l and norm = norm_name(p->>'name') and birth_date = (p->>'birth_date')::date and status = 'active' and (select count(*) from league_players where league_id = l and norm = norm_name(p->>'name') and birth_date = (p->>'birth_date')::date and status = 'active') = 1;
  if pl.id is null then return jsonb_build_object('error', 'not_found'); end if;
  select tt.name into team from player_registrations pr join tournament_teams tt on tt.id = pr.team_id where pr.player_id = pl.id and pr.status = 'active' order by pr.created_at desc limit 1;
  select * into prof from player_training_profiles where league_id = l and player_id = pl.id;
  select * into pln from player_training_plans where league_id = l and player_id = pl.id;
  return jsonb_build_object('player_id', pl.id, 'name', pl.name, 'birth_date', pl.birth_date, 'team', team,
    'profile', case when prof.id is null then null else jsonb_build_object('position', prof.position, 'role', prof.role, 'format', prof.format, 'focuses', prof.focuses, 'days', prof.days_per_week, 'minutes', prof.minutes, 'attrs', prof.self_attrs) end,
    'plan', case when pln.id is null then null else pln.plan end);
end $$;

-- Guarda el perfil y el plan del propio jugador: vuelve a verificar nombre + fecha de
-- nacimiento en cada llamada. Quien sepa esos dos datos puede reescribir el plan de otro
-- (igual que puede mandar un registro duplicado por enlace); el plan no lleva datos sensibles.
create or replace function public.training_save_self(l text, p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare pl league_players; prof jsonb; plan jsonb; h text; bad text;
begin
  if not rate_ok('training-save', client_key(), 30, 600) then return jsonb_build_object('error', 'rate'); end if;
  if p is null or jsonb_typeof(p) <> 'object' or length(p::text) > 25000 then return jsonb_build_object('error', 'data'); end if;
  if (p->>'name') is null or (p->>'birth_date') !~ '^\d{4}-\d{2}-\d{2}$' then return jsonb_build_object('error', 'not_found'); end if;
  select * into pl from league_players where league_id = l and norm = norm_name(p->>'name') and birth_date = (p->>'birth_date')::date and status = 'active' and (select count(*) from league_players where league_id = l and norm = norm_name(p->>'name') and birth_date = (p->>'birth_date')::date and status = 'active') = 1;
  if pl.id is null then return jsonb_build_object('error', 'not_found'); end if;
  prof := p->'profile'; plan := p->'plan'; h := p->>'hash';
  bad := training_check(prof, plan, h);
  if bad is not null then return jsonb_build_object('error', 'data', 'message', bad); end if;
  begin
    insert into player_training_profiles (league_id, player_id, position, role, format, focuses, days_per_week, minutes, self_attrs)
    values (l, pl.id, prof->>'position', nullif(prof->>'role', ''), case when prof->>'format' is null then null else (prof->>'format')::smallint end,
      array(select jsonb_array_elements_text(prof->'focuses')), (prof->>'days')::smallint, (prof->>'minutes')::smallint, prof->'attrs')
    on conflict (league_id, player_id) do update set position = excluded.position, role = excluded.role, format = excluded.format, focuses = excluded.focuses, days_per_week = excluded.days_per_week, minutes = excluded.minutes, self_attrs = excluded.self_attrs, updated_at = now();
    insert into player_training_plans (league_id, player_id, profile_hash, plan) values (l, pl.id, h, plan)
    on conflict (league_id, player_id) do update set profile_hash = excluded.profile_hash, plan = excluded.plan, generated_at = now();
  exception when others then
    return jsonb_build_object('error', 'data', 'message', case when sqlstate = 'P0001' then sqlerrm else 'Datos no válidos' end);
  end;
  return jsonb_build_object('ok', true);
end $$;

-- Guarda el perfil y el plan de un jugador como administrador de la liga (permiso de registro).
create or replace function public.training_save(l text, pid uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare pl league_players; prof jsonb; plan jsonb; h text; bad text;
begin
  if not is_league_admin(l, 'registration') then raise exception 'Sin permiso'; end if;
  if p is null or jsonb_typeof(p) <> 'object' or length(p::text) > 25000 then return jsonb_build_object('error', 'data'); end if;
  select * into pl from league_players where id = pid and league_id = l;
  if pl.id is null then raise exception 'Jugador no encontrado'; end if;
  prof := p->'profile'; plan := p->'plan'; h := p->>'hash';
  bad := training_check(prof, plan, h);
  if bad is not null then return jsonb_build_object('error', 'data', 'message', bad); end if;
  insert into player_training_profiles (league_id, player_id, position, role, format, focuses, days_per_week, minutes, self_attrs)
  values (l, pl.id, prof->>'position', nullif(prof->>'role', ''), case when prof->>'format' is null then null else (prof->>'format')::smallint end,
    array(select jsonb_array_elements_text(prof->'focuses')), (prof->>'days')::smallint, (prof->>'minutes')::smallint, prof->'attrs')
  on conflict (league_id, player_id) do update set position = excluded.position, role = excluded.role, format = excluded.format, focuses = excluded.focuses, days_per_week = excluded.days_per_week, minutes = excluded.minutes, self_attrs = excluded.self_attrs, updated_at = now();
  insert into player_training_plans (league_id, player_id, profile_hash, plan) values (l, pl.id, h, plan)
  on conflict (league_id, player_id) do update set profile_hash = excluded.profile_hash, plan = excluded.plan, generated_at = now();
  return jsonb_build_object('ok', true);
end $$;
grant execute on function public.training_save(text,uuid,jsonb) to authenticated;
-- Las dos siguientes las usa el propio jugador, sin cuenta.
grant execute on function public.training_identify(text,jsonb), public.training_save_self(text,jsonb) to anon, authenticated;


-- Fotos de jugadores: bucket PRIVADO (a diferencia de los escudos). Se leen con enlaces firmados temporales y solo los administradores con permiso de registro.
insert into storage.buckets (id, name, public) values ('player-photos', 'player-photos', false) on conflict (id) do nothing;
drop policy if exists pphotos_write on storage.objects;
create policy pphotos_write on storage.objects for insert with check (bucket_id = 'player-photos' and is_league_admin((storage.foldername(name))[1], 'registration'));
drop policy if exists pphotos_update on storage.objects;
create policy pphotos_update on storage.objects for update using (bucket_id = 'player-photos' and is_league_admin((storage.foldername(name))[1], 'registration'));
drop policy if exists pphotos_read on storage.objects;
create policy pphotos_read on storage.objects for select using (bucket_id = 'player-photos' and is_league_admin((storage.foldername(name))[1], 'registration'));

-- Encontrar o crear al jugador del padrón: upsert_player, en «Registro único e historial de cada jugador».

-- Reglas para activar a un jugador en un equipo.
create or replace function public.check_can_activate(l text, pid uuid, rid uuid default null) returns void
language plpgsql security definer set search_path = public as $$
declare r jsonb := reg_rules(l); pl league_players;
begin
  select * into pl from league_players where id = pid and league_id = l;
  if r->>'photo' = 'required' and pl.photo_path is null then raise exception 'Falta la foto del jugador'; end if;
  if r->>'doc' = 'required' and pl.doc_norm is null then raise exception 'Falta el documento del jugador'; end if;
end $$;
revoke all on function public.check_can_activate(text,uuid,uuid) from public, anon, authenticated;

-- Consentimiento al registrar: la liga debe tener publicado su aviso de privacidad; quien registra lo acepta (o lo declara, si es la liga o el delegado);
-- para menores de 18 años se pide a madre, padre o tutor. Se guarda en el registro con la versión del aviso. La fecha de nacimiento es obligatoria (sin ella no se sabe si es menor).
create or replace function public.consent_check(l text, p jsonb, via text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare pv jsonb := coalesce((select settings->'privacy' from leagues where id = l), '{}'); c jsonb := p->'consent'; bd date; minor boolean; g text;
begin
  if coalesce(trim(pv->>'notice'), '') = '' then raise exception 'La liga aún no publica su aviso de privacidad'; end if;
  if c is null or jsonb_typeof(c) <> 'object' or (c->>'accepted') is distinct from 'true' then raise exception 'Falta aceptar el aviso de privacidad'; end if;
  if via = 'link' and (c->>'version') is distinct from (pv->>'version') then raise exception 'El aviso de privacidad cambió; vuelve a abrir el enlace'; end if;
  bd := nullif(p->>'birth_date', '')::date;
  if bd is null then raise exception 'Indica la fecha de nacimiento'; end if;
  minor := bd > (current_date - interval '18 years')::date;
  g := left(trim(coalesce(c->>'guardian_name', '')), 80);
  if minor and ((c->>'by') is distinct from 'guardian' or length(g) < 3) then raise exception 'Para menores de edad se necesita el consentimiento de madre, padre o tutor'; end if;
  return jsonb_build_object('version', (pv->>'version')::int, 'by', case when minor or (c->>'by') = 'guardian' then 'guardian' else 'self' end, 'guardian_name', case when length(g) >= 3 then g end,
    'minor', minor, 'via', via, 'at', now(), 'attested_by', auth.uid());
end $$;
revoke all on function public.consent_check(text,jsonb,text) from public, anon, authenticated;
alter table public.player_registrations add column if not exists consent jsonb;

create or replace function public.conflict_msg(tid uuid, pid uuid) returns text
language sql stable security definer set search_path = public as $$
  select 'Ese jugador ya está inscrito en ' || t.name from player_registrations r join tournament_teams t on t.id = r.team_id where r.tournament_id = tid and r.player_id = pid and r.status in ('pending','active') limit 1 $$;
revoke all on function public.conflict_msg(uuid,uuid) from public, anon, authenticated;

drop function if exists public.add_registration(text,tournament_teams,uuid,int,text,text);
create or replace function public.add_registration(l text, tt tournament_teams, pid uuid, num int, st text, v text, cons jsonb default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare rid uuid; msg text;
begin
  msg := conflict_msg(tt.tournament_id, pid);
  if msg is not null then
    if v = 'office' then raise exception '%', msg; end if;
    raise exception 'Ese jugador ya está inscrito en este torneo';
  end if;
  if st = 'active' and num is not null and exists (select 1 from player_registrations where team_id = tt.id and number = num and status = 'active') then raise exception 'Ese número ya lo usa otro jugador del equipo'; end if;
  if v <> 'office' and league_today(l) > (select (conf->>'reg_close')::date from tournaments where id = tt.tournament_id) then raise exception 'Las altas de este torneo ya cerraron'; end if;   -- cierre que puso la liga
  insert into player_registrations (league_id, player_id, tournament_id, team_id, number, status, via, requested_by, decided_by, decided_at, consent)
  values (l, pid, tt.tournament_id, tt.id, num, st, v, auth.uid(), case when st = 'active' then auth.uid() end, case when st = 'active' then now() end, cons) returning id into rid;
  if st = 'active' then update league_players set status = 'active', updated_at = now() where id = pid; end if;
  return rid;
end $$;
revoke all on function public.add_registration(text,tournament_teams,uuid,int,text,text,jsonb) from public, anon, authenticated;

-- Método 2: registro en oficina por un administrador (con foto y documento según las reglas de la liga).
create or replace function public.office_register(l text, ttid uuid, p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare tt tournament_teams; pid uuid; rid uuid; num int := nullif(p->>'number', '')::int; ph text := nullif(p->>'photo_path', ''); cons jsonb;
begin
  if not is_league_admin(l, 'registration') then raise exception 'Sin permiso'; end if;
  if not league_feature(l, 'registration') then raise exception 'Tu plan no incluye esa función'; end if;
  select * into tt from tournament_teams where id = ttid and league_id = l and status = 'active';
  if tt.id is null then raise exception 'Equipo no encontrado'; end if;
  cons := consent_check(l, p, 'office');
  pid := upsert_player(l, p, 'pending');
  if ph is not null then
    if ph !~ ('^' || l || '/[0-9a-f-]{36}/[A-Za-z0-9._-]+$') then raise exception 'Datos no válidos'; end if;
    update league_players set photo_path = ph where id = pid;
  end if;
  perform check_can_activate(l, pid);
  rid := add_registration(l, tt, pid, num, 'active', 'office', cons);
  update player_registrations set role = reg_role(p->>'role') where id = rid;   -- 13. cargo: Jugador, Capitán o DT
  if p->>'id_kind' = 'ine' and (select photo_path from league_players where id = pid) is not null then   -- 15. «INE revisada» con fecha y quién; la INE no se guarda
    update league_players set id_kind = 'ine', id_checked_at = now(), id_checked_by = auth.uid() where id = pid; end if;
  perform log_action(l, 'player.register', jsonb_build_object('player', pid, 'registration', rid, 'team', tt.id, 'via', 'office'));
  return rid;
end $$;

-- Método 1a: el delegado del equipo vinculado registra a su gente. Queda pendiente si la liga pide aprobación.
create or replace function public.delegate_targets(c text, t text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin(c, t) then raise exception 'Sin permiso'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', tt.id, 'league_id', tt.league_id, 'league', lg.name, 'tournament', tn.name, 'team', tt.name, 'rules', reg_rules(tt.league_id),
      'privacy', case when coalesce(trim(lg.settings->'privacy'->>'notice'), '') = '' then null else jsonb_build_object('notice', lg.settings->'privacy'->>'notice', 'contact', lg.settings->'privacy'->>'contact', 'version', (lg.settings->'privacy'->>'version')::int) end) order by tn.name)
    from tournament_teams tt join league_teams lt on lt.id = tt.link_id and lt.club_id = c and lt.team_id = t and lt.status = 'approved'
    join tournaments tn on tn.id = tt.tournament_id join leagues lg on lg.id = tt.league_id where tt.status = 'active' and tn.status <> 'finished'), '[]');
end $$;

create or replace function public.delegate_register(c text, t text, ttid uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare tt tournament_teams; pid uuid; rid uuid; cons jsonb; st text := 'pending';
begin
  if not is_admin(c, t) then raise exception 'Sin permiso'; end if;
  if not rate_ok('delegate', auth.uid()::text, 60, 3600) then return jsonb_build_object('error', 'rate', 'message', 'Demasiados intentos; espera unos minutos'); end if;
  if p is null or jsonb_typeof(p) <> 'object' or length(p::text) > 3000 then return jsonb_build_object('error', 'data', 'message', 'Datos no válidos'); end if;
  select tt2.* into tt from tournament_teams tt2 join league_teams lt on lt.id = tt2.link_id and lt.club_id = c and lt.team_id = t and lt.status = 'approved'
   where tt2.id = ttid and tt2.status = 'active';
  if tt.id is null then return jsonb_build_object('error', 'data', 'message', 'Equipo no encontrado'); end if;
  begin
    if not league_feature(tt.league_id, 'registration') then raise exception 'Tu plan no incluye esa función'; end if;
    if (select status from tournaments where id = tt.tournament_id) = 'finished' then raise exception 'El torneo ya terminó'; end if;
    cons := consent_check(tt.league_id, p, 'delegate');
    pid := upsert_player(tt.league_id, p, 'pending', false, tt.id);
    rid := add_registration(tt.league_id, tt, pid, null, st, 'delegate', cons);
    update player_registrations set role = reg_role(p->>'role') where id = rid;   -- 13. cargo que eligió el equipo
    perform log_action(tt.league_id, 'player.submit', jsonb_build_object('player', pid, 'registration', rid, 'team', tt.id, 'via', 'delegate'));
  exception when others then
    return jsonb_build_object('error', 'data', 'message', case when sqlstate = 'P0001' then sqlerrm else 'Datos no válidos' end);
  end;
  return jsonb_build_object('ok', true, 'registration', rid, 'status', st);
end $$;

create or replace function public.delegate_registrations(c text, t text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin(c, t) then raise exception 'Sin permiso'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', pr.id, 'name', lp.name, 'status', pr.status, 'number', pr.number, 'team', tt.name, 'created_at', pr.created_at) order by pr.created_at desc)
    from player_registrations pr join league_players lp on lp.id = pr.player_id join tournament_teams tt on tt.id = pr.team_id join league_teams lt on lt.id = tt.link_id and lt.club_id = c and lt.team_id = t
    where pr.status <> 'removed'), '[]');
end $$;

-- Método 1b: enlace de registro. Lo crea la liga para un equipo; quien lo recibe manda sus datos y queda pendiente de aprobación.
create or replace function public.create_reg_link(l text, ttid uuid, max_uses int default 30, days int default 14) returns text
language plpgsql security definer set search_path = public as $$
declare raw text; c text;
begin
  if not is_league_admin(l, 'registration') then raise exception 'Sin permiso'; end if;
  if not league_feature(l, 'registration') then raise exception 'Tu plan no incluye esa función'; end if;
  if not exists (select 1 from tournament_teams where id = ttid and league_id = l and status = 'active') then raise exception 'Equipo no encontrado'; end if;
  if max_uses is null or max_uses < 1 or max_uses > 200 or days is null or days < 1 or days > 90 then raise exception 'Datos no válidos'; end if;
  raw := upper(substr(md5(gen_random_uuid()::text || clock_timestamp()::text), 1, 12));
  c := substr(raw, 1, 4) || '-' || substr(raw, 5, 4) || '-' || substr(raw, 9, 4);
  insert into registration_links (code, league_id, team_id, max_uses, expires_at, created_by) values (c, l, ttid, max_uses, now() + make_interval(days => days), auth.uid());
  perform log_action(l, 'reglink.create', jsonb_build_object('code_end', right(c, 4), 'team', ttid, 'max_uses', max_uses));
  return c;
end $$;

create or replace function public.revoke_reg_link(l text, c text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_league_admin(l, 'registration') then raise exception 'Sin permiso'; end if;
  update registration_links set active = false where code = c and league_id = l;
  perform log_action(l, 'reglink.revoke', jsonb_build_object('code_end', right(c, 4)));
end $$;

create or replace function public.reg_link_info(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare cid text := upper(regexp_replace(left(coalesce(p_code, ''), 40), '[^A-Za-z0-9]', '', 'g')); x record; pv jsonb;
begin
  if not rate_ok('reglink-info', client_key(), 240, 600) then return jsonb_build_object('error', 'rate'); end if;
  select rl.*, lg.name as lname, lg.settings as lset, tn.name as tname, tt.name as team into x from registration_links rl join leagues lg on lg.id = rl.league_id join tournament_teams tt on tt.id = rl.team_id join tournaments tn on tn.id = tt.tournament_id
   where rl.code = substr(cid, 1, 4) || '-' || substr(cid, 5, 4) || '-' || substr(cid, 9, 4) and rl.active and rl.expires_at > now() and rl.uses < rl.max_uses and tt.status = 'active' and tn.status <> 'finished';
  if x.code is null then return jsonb_build_object('error', 'invalid'); end if;
  pv := coalesce(x.lset->'privacy', '{}');
  return jsonb_build_object('league', x.lname, 'tournament', x.tname, 'team', x.team, 'rules', reg_rules(x.league_id) - 'delegate_approval',
    'privacy', case when coalesce(trim(pv->>'notice'), '') = '' then null else jsonb_build_object('notice', pv->>'notice', 'contact', pv->>'contact', 'version', (pv->>'version')::int) end);
end $$;

create or replace function public.register_by_link(p_code text, p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare cid text := upper(regexp_replace(left(coalesce(p_code, ''), 40), '[^A-Za-z0-9]', '', 'g')); rl registration_links; tt tournament_teams; pid uuid; rid uuid; cons jsonb;
begin
  -- Los topes se cuentan ANTES de cualquier error (los errores se devuelven, no se lanzan, para que el conteo no se deshaga).
  -- Topes pensados para equipos que se registran juntos desde la misma red (misma IP): 30 intentos cada 10 minutos.
  if not rate_ok('reglink-ip', client_key(), 120, 600) then return jsonb_build_object('error', 'rate'); end if;
  if p is null or jsonb_typeof(p) <> 'object' or length(p::text) > 3000 then return jsonb_build_object('error', 'data', 'message', 'Datos no válidos'); end if;
  select * into rl from registration_links where code = substr(cid, 1, 4) || '-' || substr(cid, 5, 4) || '-' || substr(cid, 9, 4) and active and expires_at > now() and uses < max_uses for update;
  if rl.code is null then return jsonb_build_object('error', 'invalid'); end if;
  if not rate_ok('reglink-code', rl.code, greatest(60, rl.max_uses * 3), 3600) then return jsonb_build_object('error', 'rate'); end if;
  select * into tt from tournament_teams where id = rl.team_id and status = 'active';
  if tt.id is null or (select status from tournaments where id = tt.tournament_id) = 'finished' then return jsonb_build_object('error', 'invalid'); end if;
  begin
    cons := consent_check(rl.league_id, p, 'link');
    pid := upsert_player(rl.league_id, p, 'pending', false, tt.id);
    if conflict_msg(tt.tournament_id, pid) is not null then
      -- Ya inscrito en este torneo: se responde igual que un registro normal (no se revela nada) y la liga lo ve en la bitácora.
      perform log_action(rl.league_id, 'player.submit_duplicate', jsonb_build_object('player', pid, 'team', tt.id, 'via', 'link', 'code_end', right(rl.code, 4)));
    else
      rid := add_registration(rl.league_id, tt, pid, null, 'pending', 'link', cons);
      perform log_action(rl.league_id, 'player.submit', jsonb_build_object('player', pid, 'registration', rid, 'team', tt.id, 'via', 'link', 'code_end', right(rl.code, 4)));
    end if;
  exception when others then
    return jsonb_build_object('error', 'data', 'message', case when sqlstate = 'P0001' then sqlerrm else 'Datos no válidos' end);
  end;
  update registration_links set uses = uses + 1 where code = rl.code;
  return jsonb_build_object('ok', true, 'team', tt.name);
end $$;

create or replace function public.decide_registration(l text, rid uuid, approve boolean, num int default null, why text default null) returns void
language plpgsql security definer set search_path = public as $$
declare r player_registrations;
begin
  if not is_league_admin(l, 'registration') then raise exception 'Sin permiso'; end if;
  select * into r from player_registrations where id = rid and league_id = l and status = 'pending' for update;
  if r.id is null then raise exception 'ya no está pendiente'; end if;
  if approve then
    if open_doubt(l, r.player_id) then raise exception 'Primero di si es la misma persona'; end if;
    perform check_can_activate(l, r.player_id);
    if num is not null and exists (select 1 from player_registrations where team_id = r.team_id and number = num and status = 'active') then raise exception 'Ese número ya lo usa otro jugador del equipo'; end if;
    update player_registrations set status = 'active', number = num, decided_by = auth.uid(), decided_at = now() where id = rid;
    update league_players set status = 'active', updated_at = now() where id = r.player_id;
  else
    update player_registrations set status = 'rejected', note = nullif(left(trim(coalesce(why, '')), 200), ''), decided_by = auth.uid(), decided_at = now() where id = rid;
    if not exists (select 1 from player_registrations where player_id = r.player_id and status in ('pending','active')) and not exists (select 1 from player_registrations where player_id = r.player_id and status = 'removed') then
      update league_players set status = 'inactive' where id = r.player_id and status = 'pending';
    end if;
  end if;
  perform log_action(l, case when approve then 'player.approve' else 'player.reject' end, jsonb_build_object('player', r.player_id, 'registration', rid, 'team', r.team_id, 'number', num, 'note', left(why, 200)));
end $$;

create or replace function public.remove_registration(l text, rid uuid, why text) returns void
language plpgsql security definer set search_path = public as $$
declare r player_registrations;
begin
  if not is_league_admin(l, 'registration') then raise exception 'Sin permiso'; end if;
  if length(trim(coalesce(why, ''))) < 3 then raise exception 'Escribe el motivo'; end if;
  select * into r from player_registrations where id = rid and league_id = l and status in ('pending','active') for update;
  if r.id is null then raise exception 'Registro no encontrado'; end if;
  update player_registrations set status = 'removed', note = left(trim(why), 200), decided_by = auth.uid(), decided_at = now() where id = rid;
  perform log_action(l, 'player.remove', jsonb_build_object('player', r.player_id, 'registration', rid, 'team', r.team_id, 'reason', left(why, 200)));
end $$;

create or replace function public.update_league_player(l text, pid uuid, p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare cur league_players; nm text; dn text; ph text := nullif(p->>'photo_path', '');
begin
  if not is_league_admin(l, 'registration') then raise exception 'Sin permiso'; end if;
  select * into cur from league_players where id = pid and league_id = l and status <> 'merged' for update;
  if cur.id is null then raise exception 'Jugador no encontrado'; end if;
  nm := case when p ? 'name' then left(trim(p->>'name'), 80) else cur.name end;
  dn := case when p ? 'doc_id' then doc_key(p->>'doc_id') else cur.doc_norm end;
  if ph is not null and ph !~ ('^' || l || '/[0-9a-f-]{36}/[A-Za-z0-9._-]+$') then raise exception 'Datos no válidos'; end if;
  if exists (select 1 from player_match(l, nm, case when p ? 'birth_date' then nullif(p->>'birth_date', '')::date else cur.birth_date end, dn, pid) m where m.level in ('exact','twin') and not exists (select 1 from player_distinct where a = least(pid, m.player_id) and b = greatest(pid, m.player_id)))
    then raise exception 'Ya existe un jugador con esos datos'; end if;
  begin
    update league_players set name = nm, norm = norm_name(nm), birth_date = case when p ? 'birth_date' then nullif(p->>'birth_date', '')::date else birth_date end,
      doc_id = case when p ? 'doc_id' then case when dn is not null then doc_hint(p->>'doc_id') end else doc_id end, doc_norm = dn, doc_dup = case when p ? 'doc_id' then false else doc_dup end, doc_try = case when p ? 'doc_id' then null else doc_try end, photo_path = coalesce(ph, photo_path), updated_at = now() where id = pid;
  exception when unique_violation then raise exception 'Ya existe un jugador con esos datos';
  end;
  perform log_action(l, 'player.update', jsonb_build_object('player', pid, 'before', jsonb_build_object('name', cur.name, 'birth_date', cur.birth_date, 'doc', cur.doc_norm is not null, 'photo', cur.photo_path is not null),
    'after', jsonb_build_object('name', nm, 'birth_date', p->>'birth_date', 'doc', dn is not null, 'photo', coalesce(ph, cur.photo_path) is not null)));
end $$;

grant execute on function public.set_registration_rules(text,jsonb), public.registration_rules(text), public.office_register(text,uuid,jsonb), public.delegate_targets(text,text),
  public.delegate_register(text,text,uuid,jsonb), public.delegate_registrations(text,text), public.create_reg_link(text,uuid,int,int), public.revoke_reg_link(text,text),
  public.decide_registration(text,uuid,boolean,int,text), public.remove_registration(text,uuid,text), public.update_league_player(text,uuid,jsonb) to authenticated;
-- Estas dos las usa quien recibe el enlace, sin cuenta. Solo exponen nombres de liga/equipo y reciben datos con tope por enlace.
grant execute on function public.reg_link_info(text), public.register_by_link(text,jsonb) to anon, authenticated;

-- Marca de la liga (credenciales y página pública): color y logo. El logo vive en el bucket público de imágenes, en la carpeta de quien lo sube.
create or replace function public.set_league_brand(l text, color text, logo text default null) returns void
language plpgsql security definer set search_path = public as $$
declare cur jsonb;
begin
  if not is_league_admin(l, 'settings') then raise exception 'Sin permiso'; end if;
  if color is null or color !~ '^#[0-9a-fA-F]{6}$' then raise exception 'Datos no válidos'; end if;
  -- logo = ruta dentro del almacén público "photos", en la carpeta de quien lo sube, y el archivo debe existir.
  if logo is not null and (logo !~ ('^' || auth.uid()::text || '/league-[a-z0-9-]{1,60}-[0-9]{1,15}\.(png|jpg|jpeg|webp)$')
      or not exists (select 1 from storage.objects o where o.bucket_id = 'photos' and o.name = logo)) then raise exception 'Datos no válidos'; end if;
  select settings->'brand' into cur from leagues where id = l;
  update leagues set settings = jsonb_set(settings, '{brand}', jsonb_build_object('color', lower(color), 'logo_path', coalesce(logo, cur->>'logo_path'))) where id = l;
  perform log_action(l, 'league.brand', jsonb_build_object('color', lower(color), 'logo_changed', logo is not null));
end $$;
create or replace function public.league_brand(l text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_league_admin(l) then raise exception 'Sin permiso'; end if;
  return jsonb_build_object('color', coalesce((select settings->'brand'->>'color' from leagues where id = l), '#c8102e'), 'logo_path', (select settings->'brand'->>'logo_path' from leagues where id = l));
end $$;
grant execute on function public.set_league_brand(text,text,text), public.league_brand(text) to authenticated;

-- ============ Etapa 8 del producto: página pública, acta por foto y chatbot ============
-- Página pública: opcional (apagada por omisión). Las funciones públicas solo devuelven lo que ya es público en cualquier liga:
-- nombres de equipos, calendario, marcadores, tabla y (si la liga lo permite) goleadores. Nunca contactos, documentos, fotos, fechas de nacimiento,
-- finanzas, sanciones ni notas internas. Los nombres de quien recibe tarjetas no salen.
create or replace function public.public_settings(l text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare s jsonb := coalesce((select settings->'public' from leagues where id = l), '{}'); pv jsonb := coalesce((select settings->'privacy' from leagues where id = l), '{}'); r jsonb;
begin
  r := jsonb_build_object('enabled', false, 'names', 'off', 'details', true, 'chat', false, 'chat_daily', 100, 'tz', 'America/Tijuana') || (s - 'scorers');
  if (pv->>'minors')::boolean is true then r := r || jsonb_build_object('names', 'off'); end if;   -- con menores, nunca se publican nombres
  return r || jsonb_build_object('minors', coalesce((pv->>'minors')::boolean, false));
end $$;
revoke all on function public.public_settings(text) from public, anon, authenticated;

drop function if exists public.set_public_page(text,boolean,boolean,boolean,int);
create or replace function public.set_public_page(l text, s jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare cur jsonb := public_settings(l); n jsonb;
begin
  if not is_league_admin(l, 'settings') then raise exception 'Sin permiso'; end if;
  if s is null or jsonb_typeof(s) <> 'object' then raise exception 'Datos no válidos'; end if;
  n := jsonb_build_object('enabled', coalesce(s->'enabled', cur->'enabled'), 'names', coalesce(s->'names', cur->'names'), 'details', coalesce(s->'details', cur->'details'),
    'chat', coalesce(s->'chat', cur->'chat'), 'chat_daily', coalesce(s->'chat_daily', cur->'chat_daily'), 'tz', coalesce(s->'tz', cur->'tz'));
  if jsonb_typeof(n->'enabled') <> 'boolean' or jsonb_typeof(n->'details') <> 'boolean' or jsonb_typeof(n->'chat') <> 'boolean'
     or (n->>'names') not in ('off', 'initials', 'full') or jsonb_typeof(n->'chat_daily') <> 'number' or (n->>'chat_daily') !~ '^[0-9]{1,4}$' or (n->>'chat_daily')::int > 5000
     or not exists (select 1 from pg_timezone_names where name = n->>'tz') then raise exception 'Datos no válidos'; end if;
  if (n->>'names') <> 'off' and (cur->>'minors')::boolean then raise exception 'Con menores de edad no se publican nombres'; end if;
  if (n->>'enabled')::boolean and not league_feature(l, 'public_page') then raise exception 'Tu plan no incluye esa función'; end if;
  update leagues set settings = jsonb_set(settings, '{public}', n) where id = l;
  perform log_action(l, 'public.settings', n);
end $$;
create or replace function public.public_page_state(l text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_league_admin(l) then raise exception 'Sin permiso'; end if;
  return public_settings(l);
end $$;

-- "Pepe Pérez López" -> "Pepe P." (para publicar nombres sin apellido completo).
create or replace function public.short_name(n text) returns text
language sql immutable set search_path = public as $$
  select case when array_length(w, 1) > 1 then w[1] || ' ' || left(w[2], 1) || '.' else w[1] end
  from (select regexp_split_to_array(trim(coalesce(n, '')), '\s+') as w) x $$;
revoke all on function public.short_name(text) from public, anon;

-- Datos y fotos de la página que cambia la liga desde su panel (teléfono, horarios y galería). Todo es público a propósito: lo escribe la liga para que se vea.
-- Las fotos viven en el almacén público "photos", en la carpeta de quien las sube: <usuario>/league-<liga>-foto-<número>.jpg
create or replace function public.league_photo_admin(p text) returns boolean
language sql stable security definer set search_path = public as $$
  select p ~ '^[0-9a-f-]{36}/league-[a-z0-9-]{1,45}-foto-[0-9]{1,15}\.jpg$' and is_league_admin(substring(p from '/league-([a-z0-9-]{1,45})-foto-[0-9]{1,15}\.jpg$'), 'settings') $$;
revoke all on function public.league_photo_admin(text) from public, anon;
grant execute on function public.league_photo_admin(text) to authenticated;

create or replace function public.set_league_page(l text, p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare cur jsonb := coalesce((select settings->'page' from leagues where id = l), '{}'); n jsonb; f jsonb; fs jsonb := '[]'; ph text; k text;
begin
  if not is_league_admin(l, 'settings') then raise exception 'Sin permiso'; end if;
  if p is null or jsonb_typeof(p) <> 'object' or length(p::text) > 8000 or jsonb_typeof(coalesce(p->'photos', '[]')) <> 'array' or jsonb_array_length(coalesce(p->'photos', '[]')) > 8 then raise exception 'Datos no válidos'; end if;
  foreach k in array array['phone', 'office', 'play'] loop
    if jsonb_typeof(coalesce(p->k, 'null')) not in ('string', 'null') or length(p->>k) > 300 or p->>k ~ '[<>]' then raise exception 'Datos no válidos'; end if;
  end loop;
  ph := trim(coalesce(p->>'phone', ''));
  if ph <> '' and (ph !~ '^\+?[0-9 ()-]{7,24}$' or length(regexp_replace(ph, '\D', '', 'g')) not between 7 and 15) then raise exception 'Revisa el teléfono: solo números, con lada'; end if;
  for f in select value from jsonb_array_elements(coalesce(p->'photos', '[]')) loop
    -- foto = una que ya estaba, o una nueva en la carpeta de quien la sube y que exista en el almacén
    if jsonb_typeof(f) <> 'object' or coalesce(f->>'path', '') !~ ('^[0-9a-f-]{36}/league-' || l || '-foto-[0-9]{1,15}\.jpg$') or length(coalesce(f->>'text', '')) > 90 or f->>'text' ~ '[<>]'
       or not (exists (select 1 from jsonb_array_elements(coalesce(cur->'photos', '[]')) c where c.value->>'path' = f->>'path')
         or (split_part(f->>'path', '/', 1) = auth.uid()::text and exists (select 1 from storage.objects o where o.bucket_id = 'photos' and o.name = f->>'path'))) then raise exception 'Datos no válidos'; end if;
    fs := fs || jsonb_build_array(jsonb_build_object('path', f->>'path', 'text', trim(coalesce(f->>'text', ''))));
  end loop;
  n := jsonb_build_object('phone', nullif(ph, ''), 'whatsapp', ph <> '' and coalesce((p->>'whatsapp')::boolean, false), 'office', nullif(trim(coalesce(p->>'office', '')), ''), 'play', nullif(trim(coalesce(p->>'play', '')), ''), 'photos', fs);
  update leagues set settings = jsonb_set(coalesce(settings, '{}'), '{page}', n) where id = l;
  perform log_action(l, 'league.page', jsonb_build_object('phone_changed', (n->>'phone') is distinct from (cur->>'phone'), 'photos', jsonb_array_length(fs)));
end $$;
create or replace function public.league_page(l text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_league_admin(l) then raise exception 'Sin permiso'; end if;
  return coalesce((select settings->'page' from leagues where id = l), '{}');
end $$;
revoke all on function public.set_league_page(text,jsonb), public.league_page(text) from public, anon;
grant execute on function public.set_league_page(text,jsonb), public.league_page(text) to authenticated;

create or replace function public.public_league_now(l text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare ps jsonb; lg leagues;
begin
  ps := public_settings(l);
  select * into lg from leagues where id = l;
  if lg.id is null or not (ps->>'enabled')::boolean or not league_feature(l, 'public_page') then return jsonb_build_object('error', 'not_found'); end if;
  return jsonb_build_object('league', jsonb_build_object('id', lg.id, 'name', lg.name, 'brand', jsonb_build_object('color', coalesce(lg.settings->'brand'->>'color', '#c8102e'), 'logo_path', lg.settings->'brand'->>'logo_path')),
    'signup', signup_public(lg),
    'chat', (ps->>'chat')::boolean, 'page', coalesce(lg.settings->'page', '{}'),
    'rulebook', lg.settings->'rulebook', 'docs', public_docs(l),
    'privacy', case when coalesce(trim(lg.settings->'privacy'->>'notice'), '') = '' then null else jsonb_build_object('notice', lg.settings->'privacy'->>'notice', 'contact', lg.settings->'privacy'->>'contact') end,
    'tournaments', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'season', t.season, 'category', t.category, 'modality', t.modality, 'status', t.status, 'ref', t.ref, 'rules', tournament_has_rules(t)) order by t.created_at desc)
      from tournaments t where t.league_id = l and tournament_public(t)), '[]'));
end $$;

create or replace function public.public_tournament_now(l text, tid uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare ps jsonb; t tournaments; nm text; dt boolean;
begin
  ps := public_settings(l);
  select * into t from tournaments where id = tid and league_id = l;
  if not tournament_public(t) and not is_league_admin(l) then t := null; end if;      -- la liga sí puede ver cómo queda antes de publicarlo
  if t.id is null or not (ps->>'enabled')::boolean or not league_feature(l, 'public_page') then return jsonb_build_object('error', 'not_found'); end if;
  nm := ps->>'names'; dt := (ps->>'details')::boolean;
  return jsonb_build_object(
    'tournament', jsonb_build_object('id', t.id, 'name', t.name, 'season', t.season, 'category', t.category, 'modality', t.modality, 'status', t.status, 'pts_win', t.pts_win, 'pts_draw', t.pts_draw, 'pts_loss', t.pts_loss, 'tiebreakers', t.tiebreakers, 'format', t.format, 'groups', t.groups, 'advance', t.advance, 'conf', public_conf(t), 'rules', t.rules),
    'teams', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'status', x.status, 'group_label', x.group_label, 'base', case when nm = 'full' or x.base->'goleo' is null then x.base when nm = 'initials' then x.base || jsonb_build_object('goleo', (select jsonb_agg(g || jsonb_build_object('player', short_name(g->>'player'))) from jsonb_array_elements(x.base->'goleo') g)) else x.base - 'goleo' end) order by x.name) from tournament_teams x where x.tournament_id = tid), '[]'),
    'matches', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'round', m.round, 'starts_at', case when dt then to_jsonb(m.starts_at) else to_jsonb(to_char((m.starts_at at time zone (ps->>'tz'))::date, 'YYYY-MM-DD')) end, 'venue', case when dt then m.venue end,
        'home_id', m.home_id, 'away_id', m.away_id, 'status', m.status, 'home_goals', m.home_goals, 'away_goals', m.away_goals,
        'stage', m.stage, 'group_label', m.group_label, 'ko_round', m.ko_round, 'ko_slot', m.ko_slot, 'ko_leg', m.ko_leg, 'home_seed', m.home_seed, 'away_seed', m.away_seed, 'home_pens', m.home_pens, 'away_pens', m.away_pens) order by m.starts_at nulls last, m.round)
      from league_matches m where m.tournament_id = tid), '[]'),
    'events', coalesce((select jsonb_agg(jsonb_build_object('match_id', e.match_id, 'team_id', e.team_id, 'kind', e.kind, 'n', e.n, 'pk', case when nm <> 'off' and e.kind = 'goal' then left(md5(e.player_id::text), 10) end,
        'player', case when e.kind = 'goal' and nm = 'full' then e.player when e.kind = 'goal' and nm = 'initials' then short_name(e.player) else '' end))
      from match_events e join league_matches m on m.id = e.match_id where m.tournament_id = tid and e.kind in ('goal','yellow','red')), '[]'),
    'adjust', coalesce((select jsonb_agg(jsonb_build_object('team_id', team_id, 'points', pts)) from (select team_id, sum(points)::int as pts from sanctions where tournament_id = tid and kind = 'puntos' and status <> 'revoked' group by team_id) s), '[]'),
    'sanctioned', case when nm = 'off' or coalesce((t.conf->>'hide_sanctions')::boolean, false) then '[]' else public_sanctions(tid, nm) end,
    -- no se presenta
    'absent', coalesce((select jsonb_object_agg(m.id, m.absent_id) from league_matches m where m.tournament_id = tid and m.absent_id is not null), '{}'),
    'scorers', nm <> 'off', 'names', nm, 'details', dt, 'preview', not tournament_public(t));
end $$;
-- Lo que ve cualquiera se arma una vez y se guarda 5 segundos: cuando llega mucha gente de golpe, a todos se les da lo ya armado en vez de armarlo para cada
-- quien. Al guardar algo de la liga (un resultado, un equipo, un ajuste) lo guardado se tira, así que lo nuevo se ve al momento. Nadie de fuera puede leer
-- ni tocar esta tabla. Lo que solo ve el encargado antes de publicar nunca se guarda aquí.
create unlogged table if not exists public.public_cache (league_id text not null, k text not null, d jsonb not null, at timestamptz not null default clock_timestamp(), primary key (league_id, k));
alter table public.public_cache enable row level security;
revoke all on public.public_cache from public, anon, authenticated;
create index if not exists tt_tournament on public.tournament_teams (tournament_id);

create or replace function public.public_cached(l text, p_k text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public_cache;
begin
  select * into c from public_cache where league_id = l and k = p_k;
  if c.at > clock_timestamp() - interval '5 seconds' then return c.d; end if;
  -- ya pasó su tiempo: uno solo lo vuelve a armar; los demás se llevan lo de hace un momento
  if c.at > clock_timestamp() - interval '30 seconds' and not pg_try_advisory_xact_lock(hashtextextended('pub|' || l || '|' || p_k, 0)) then return c.d; end if;
  return null;
end $$;
create or replace function public.public_store(l text, p_k text, p_d jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if pg_try_advisory_xact_lock(hashtextextended('pub|' || l || '|' || p_k, 0)) then
    insert into public_cache (league_id, k, d, at) values (l, p_k, p_d, clock_timestamp()) on conflict (league_id, k) do update set d = excluded.d, at = excluded.at; end if;
  return p_d;
end $$;
create or replace function public.public_cache_clear() returns trigger
language plpgsql security definer set search_path = public as $$
declare a text := case when tg_op <> 'DELETE' then to_jsonb(new)->>tg_argv[0] end; b text := case when tg_op <> 'INSERT' then to_jsonb(old)->>tg_argv[0] end;
begin delete from public_cache where league_id in (a, b); return null; end $$;
do $$ declare t text; begin
  foreach t in array array['leagues','tournaments','tournament_teams','league_matches','match_events','sanctions'] loop
    execute format('drop trigger if exists public_cache_clear on public.%I', t);
    execute format('create trigger public_cache_clear after insert or update or delete on public.%I for each row execute function public.public_cache_clear(%L)', t, case t when 'leagues' then 'id' else 'league_id' end);
  end loop; end $$;

create or replace function public.public_league(l text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  if not rate_ok_publico('public-ip', client_key(), 3000, 600) then return jsonb_build_object('error', 'rate'); end if;
  r := public_cached(l, 'liga'); if r is not null then return r; end if;
  r := public_league_now(l);
  return case when r ? 'error' then r else public_store(l, 'liga', r) end;
end $$;
create or replace function public.public_tournament(l text, tid uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb; kk text := 'torneo|' || tid;
begin
  if not rate_ok_publico('public-ip', client_key(), 3000, 600) then return jsonb_build_object('error', 'rate'); end if;
  r := public_cached(l, kk); if r is not null then return r; end if;
  r := public_tournament_now(l, tid);
  return case when r ? 'error' or coalesce((r->>'preview')::boolean, true) then r else public_store(l, kk, r) end;
end $$;
revoke all on function public.public_cached(text,text), public.public_store(text,text,jsonb), public.public_cache_clear(), public.public_league_now(text), public.public_tournament_now(text,uuid) from public, anon, authenticated;
grant execute on function public.set_public_page(text,jsonb), public.public_page_state(text) to authenticated;
grant execute on function public.public_league(text), public.public_tournament(text,uuid) to anon, authenticated;


-- =====================================================================================================
-- Etapa 7: actas digitalizadas desde foto.
-- La foto del acta (el original) se guarda en un bucket PRIVADO y no se borra. Un borrador (a mano o leído por OCR)
-- no cambia nada oficial: solo "confirm_acta" registra el resultado, con la misma función que usa la captura manual.
-- =====================================================================================================
do $$ begin
  if not exists (select 1 from public.schema_migrations where id = '2026-10-plan-actas') then
    update public.plans set features = array_append(features, 'actas') where id in ('league-pro', 'league-plus', 'league-enterprise') and not ('actas' = any(features));
    insert into public.schema_migrations (id) values ('2026-10-plan-actas');
  end if;
end $$;

insert into storage.buckets (id, name, public) values ('actas', 'actas', false) on conflict (id) do nothing;
drop policy if exists actas_write on storage.objects;
create policy actas_write on storage.objects for insert with check (bucket_id = 'actas' and is_league_admin((storage.foldername(name))[1], 'results'));
drop policy if exists actas_read on storage.objects;
create policy actas_read on storage.objects for select using (bucket_id = 'actas' and is_league_admin((storage.foldername(name))[1], 'results'));
-- A propósito no hay políticas de update ni delete: el original queda como evidencia.

create table if not exists public.acta_uploads (
  id uuid primary key default gen_random_uuid(),
  league_id text not null references public.leagues(id) on delete cascade,
  match_id uuid not null references public.league_matches(id) on delete cascade,
  path text not null check (path like league_id || '/%' and length(path) <= 300),
  status text not null default 'pending' check (status in ('pending','confirmed','discarded')),
  draft jsonb,
  engine text check (engine in ('manual','browser','server')),
  ocr_text text check (length(ocr_text) <= 8000),
  discard_reason text check (length(discard_reason) <= 200),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  decided_by uuid,
  decided_at timestamptz
);
create index if not exists acta_uploads_match on public.acta_uploads (match_id, created_at desc);
alter table public.acta_uploads enable row level security;
drop policy if exists acta_read on public.acta_uploads;
create policy acta_read on public.acta_uploads for select using (is_league_admin(league_id, 'results'));
grant select on public.acta_uploads to authenticated;

create or replace function public.create_acta(l text, mid uuid, p_path text) returns uuid
language plpgsql security definer set search_path = public as $$
declare m league_matches; nid uuid;
begin
  if not is_league_admin(l, 'results') then raise exception 'Sin permiso'; end if;
  if not league_feature(l, 'actas') then raise exception 'Tu plan no incluye esa función'; end if;
  select * into m from league_matches where id = mid and league_id = l;
  if m.id is null then raise exception 'Partido no encontrado'; end if;
  if (select status from tournaments where id = m.tournament_id) = 'finished' then raise exception 'El torneo ya terminó'; end if;
  if p_path is null or p_path not like l || '/%' or length(p_path) > 300 then raise exception 'Datos no válidos'; end if;
  if (select count(*) from acta_uploads where match_id = mid and status = 'pending') >= 5 then raise exception 'Demasiadas actas pendientes'; end if;
  insert into acta_uploads (league_id, match_id, path) values (l, mid, p_path) returning acta_uploads.id into nid;
  perform log_action(l, 'acta.upload', jsonb_build_object('acta', nid, 'match', mid));
  return nid;
end $$;

-- Guarda lo que se leyó o escribió. Sigue siendo un borrador: no toca el partido.
create or replace function public.save_acta_draft(l text, aid uuid, p_draft jsonb, p_engine text, p_text text default null) returns void
language plpgsql security definer set search_path = public as $$
declare a acta_uploads;
begin
  if not is_league_admin(l, 'results') then raise exception 'Sin permiso'; end if;
  select * into a from acta_uploads where id = aid and league_id = l and status = 'pending' for update;
  if a.id is null then raise exception 'Acta no encontrada'; end if;
  if jsonb_typeof(p_draft) <> 'object' or length(p_draft::text) > 20000 or p_engine not in ('manual','browser','server') then raise exception 'Datos no válidos'; end if;
  if p_draft ? 'events' and (jsonb_typeof(p_draft->'events') <> 'array' or jsonb_array_length(p_draft->'events') > 100) then raise exception 'Datos no válidos'; end if;
  if (p_draft ? 'hg' and jsonb_typeof(p_draft->'hg') <> 'null' and (jsonb_typeof(p_draft->'hg') <> 'number' or (p_draft->>'hg') !~ '^[0-9]{1,2}$'))
     or (p_draft ? 'ag' and jsonb_typeof(p_draft->'ag') <> 'null' and (jsonb_typeof(p_draft->'ag') <> 'number' or (p_draft->>'ag') !~ '^[0-9]{1,2}$'))
     or (p_draft ? 'hp' and jsonb_typeof(p_draft->'hp') <> 'null' and (jsonb_typeof(p_draft->'hp') <> 'number' or (p_draft->>'hp') !~ '^[0-9]{1,2}$'))
     or (p_draft ? 'ap' and jsonb_typeof(p_draft->'ap') <> 'null' and (jsonb_typeof(p_draft->'ap') <> 'number' or (p_draft->>'ap') !~ '^[0-9]{1,2}$')) then raise exception 'Datos no válidos'; end if;
  update acta_uploads set draft = p_draft, engine = p_engine, ocr_text = left(p_text, 8000) where id = aid;
end $$;

-- Confirmación humana: recién aquí el resultado pasa a ser oficial. Usa record_result, así que aplica las mismas reglas.
create or replace function public.confirm_acta(l text, aid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare a acta_uploads; m league_matches; d jsonb;
begin
  if not is_league_admin(l, 'results') then raise exception 'Sin permiso'; end if;
  select * into a from acta_uploads where id = aid and league_id = l and status = 'pending' for update;
  if a.id is null then raise exception 'Acta no encontrada'; end if;
  d := a.draft;
  if d is null or d->>'hg' is null or d->>'ag' is null then raise exception 'Falta el marcador en el borrador'; end if;
  select * into m from league_matches where id = a.match_id for update;
  if m.status = 'played' then raise exception 'Ese partido ya tiene resultado'; end if;
  perform record_result(l, a.match_id, (d->>'hg')::int, (d->>'ag')::int, coalesce(d->'events', '[]'), d->>'note', nullif(d->>'hp', '')::int, nullif(d->>'ap', '')::int);
  if jsonb_typeof(d->'played') = 'object' then perform set_match_players(l, a.match_id, x.key::uuid, x.value) from jsonb_each(d->'played') x; end if;   -- quiénes jugaron, si se marcó
  update acta_uploads set status = 'confirmed', decided_by = auth.uid(), decided_at = now() where id = aid;
  perform log_action(l, 'acta.confirm', jsonb_build_object('acta', aid, 'match', a.match_id, 'engine', a.engine));
end $$;

create or replace function public.discard_acta(l text, aid uuid, p_reason text default null) returns void
language plpgsql security definer set search_path = public as $$
declare a acta_uploads;
begin
  if not is_league_admin(l, 'results') then raise exception 'Sin permiso'; end if;
  select * into a from acta_uploads where id = aid and league_id = l and status = 'pending' for update;
  if a.id is null then raise exception 'Acta no encontrada'; end if;
  update acta_uploads set status = 'discarded', discard_reason = left(trim(coalesce(p_reason, '')), 200), decided_by = auth.uid(), decided_at = now() where id = aid;
  perform log_action(l, 'acta.discard', jsonb_build_object('acta', aid, 'match', a.match_id));
end $$;

revoke all on function public.create_acta(text,uuid,text), public.save_acta_draft(text,uuid,jsonb,text,text), public.confirm_acta(text,uuid), public.discard_acta(text,uuid,text) from public, anon;
grant execute on function public.create_acta(text,uuid,text), public.save_acta_draft(text,uuid,jsonb,text,text), public.confirm_acta(text,uuid), public.discard_acta(text,uuid,text) to authenticated;

-- =====================================================================================================
-- Etapa 7b: control de costo del asistente de la liga.
-- El asistente solo ve los datos públicos (public_tournament). Cada pregunta que cueste dinero (un modelo de lenguaje
-- detrás de un servicio propio) debe pasar antes por chat_take: tope diario por liga que fija la propia liga.
-- La respuesta local por reglas no cuesta y no pasa por aquí.
-- =====================================================================================================
create table if not exists public.chat_usage (
  league_id text not null references public.leagues(id) on delete cascade,
  day date not null default current_date,
  n int not null default 0,
  primary key (league_id, day)
);
alter table public.chat_usage enable row level security;   -- sin políticas: nadie la lee ni escribe directo

create or replace function public.chat_take(l text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare ps jsonb := public_settings(l); lim int; cnt int; dia date;
begin
  if not exists (select 1 from leagues where id = l) or not (ps->>'enabled')::boolean or not (ps->>'chat')::boolean or not league_feature(l, 'public_page') then
    return jsonb_build_object('ok', false, 'error', 'off'); end if;
  if not rate_ok('chat-ip', l || ':' || client_key(), 20, 3600) then return jsonb_build_object('ok', false, 'error', 'rate'); end if;
  lim := (ps->>'chat_daily')::int; dia := (now() at time zone (ps->>'tz'))::date;
  if lim <= 0 then return jsonb_build_object('ok', false, 'error', 'limit', 'limit', lim); end if;
  insert into chat_usage as u (league_id, day, n) values (l, dia, 1)
    on conflict (league_id, day) do update set n = u.n + 1 where u.n < lim returning u.n into cnt;
  if cnt is null then return jsonb_build_object('ok', false, 'error', 'limit', 'limit', lim); end if;
  return jsonb_build_object('ok', true, 'remaining', lim - cnt, 'limit', lim);
end $$;
revoke all on function public.chat_take(text) from public;
grant execute on function public.chat_take(text) to anon, authenticated;

-- Uso de hoy, para que la liga vea cuánto lleva (solo administradores con permiso de ajustes).
create or replace function public.chat_usage_today(l text) returns int
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_league_admin(l, 'settings') then raise exception 'Sin permiso'; end if;
  return coalesce((select n from chat_usage where league_id = l and day = (now() at time zone (public_settings(l)->>'tz'))::date), 0);
end $$;
revoke all on function public.chat_usage_today(text) from public, anon;
grant execute on function public.chat_usage_today(text) to authenticated;

-- =====================================================================================================
-- Etapa 9: almacenes con límites de tamaño y tipo, privacidad por liga y derecho a borrar datos.
-- =====================================================================================================
-- Tamaño máximo y tipos permitidos por almacén (Supabase los aplica al subir). Los privados se fuerzan a privados.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('photos', 'photos', true, 2097152, array['image/jpeg','image/png','image/webp']),
  ('receipts', 'receipts', false, 5242880, array['image/jpeg','image/png','image/webp']),
  ('player-photos', 'player-photos', false, 1048576, array['image/jpeg','image/png','image/webp']),
  ('actas', 'actas', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Quién puede subir qué y dónde (lo usan las políticas de storage). Valida forma de la ruta, permiso, plan y, en actas, que el partido sea de esa liga.
create or replace function public.storage_can_write(b text, p text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare f text[] := string_to_array(coalesce(p, ''), '/');
begin
  if b = 'player-photos' then
    return p ~ '^[a-z0-9-]{1,45}/[0-9a-f-]{36}/[A-Za-z0-9._-]{1,80}\.(jpg|jpeg|png|webp)$' and is_league_admin(f[1], 'registration') and league_feature(f[1], 'registration');
  elsif b = 'actas' then
    return p ~ '^[a-z0-9-]{1,45}/[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|jpeg|png|webp)$' and is_league_admin(f[1], 'results') and league_feature(f[1], 'actas')
      and exists (select 1 from league_matches m where m.id::text = f[2] and m.league_id = f[1]);
  end if;
  return false;
end $$;
revoke all on function public.storage_can_write(text,text) from public, anon;
grant execute on function public.storage_can_write(text,text) to authenticated;

drop policy if exists pphotos_write on storage.objects;
create policy pphotos_write on storage.objects for insert with check (bucket_id = 'player-photos' and storage_can_write(bucket_id, name));
drop policy if exists pphotos_delete on storage.objects;   -- para borrar la foto de quien pide que se eliminen sus datos
create policy pphotos_delete on storage.objects for delete using (bucket_id = 'player-photos' and is_league_admin((storage.foldername(name))[1], 'registration'));
drop policy if exists actas_write on storage.objects;
create policy actas_write on storage.objects for insert with check (bucket_id = 'actas' and storage_can_write(bucket_id, name));
-- El almacén público "photos" se sirve por URL pública; listar su contenido por la API ya no está abierto a todos (solo tu propia carpeta).
drop policy if exists photos_read on storage.objects;
create policy photos_read on storage.objects for select using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
-- Las fotos de la página las puede quitar cualquier administrador con permiso de ajustes, aunque las haya subido otro.
drop policy if exists photos_liga_read on storage.objects;
create policy photos_liga_read on storage.objects for select using (bucket_id = 'photos' and league_photo_admin(name));
drop policy if exists photos_liga_delete on storage.objects;
create policy photos_liga_delete on storage.objects for delete using (bucket_id = 'photos' and league_photo_admin(name));

-- Aviso de privacidad y datos de contacto por liga. La versión sube cada vez que cambia el texto: lo aceptado queda ligado a su versión.
create or replace function public.set_privacy(l text, p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare cur jsonb := coalesce((select settings->'privacy' from leagues where id = l), '{}'); nt text; ct text; mn boolean; v int; rd boolean;
begin
  if not is_league_admin(l, 'settings') then raise exception 'Sin permiso'; end if;
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'Datos no válidos'; end if;
  nt := trim(coalesce(p->>'notice', '')); ct := left(trim(coalesce(p->>'contact', '')), 160); mn := coalesce((p->>'minors')::boolean, false);
  if length(nt) > 8000 or (length(nt) > 0 and length(nt) < 80) then raise exception 'El aviso debe tener entre 80 y 8000 caracteres'; end if;
  if length(nt) > 0 and length(ct) < 5 then raise exception 'Indica un contacto para dudas de privacidad'; end if;
  rd := coalesce((p->>'reader')::boolean, false);   -- la liga deja leer actas con un servicio externo: el aviso tiene que decirlo
  if rd and nt !~* 'servicio externo' then raise exception 'El aviso debe decir que el acta puede leerse con un servicio externo'; end if;
  v := coalesce((cur->>'version')::int, 0) + case when nt is distinct from coalesce(cur->>'notice', '') then 1 else 0 end;
  update leagues set settings = jsonb_set(settings, '{privacy}', jsonb_build_object('notice', nullif(nt, ''), 'contact', nullif(ct, ''), 'minors', mn, 'version', v, 'updated_at', now()) || case when rd then '{"reader": true}'::jsonb else '{}'::jsonb end) where id = l;
  if mn then update leagues set settings = jsonb_set(settings, '{public,names}', '"off"') where id = l and settings ? 'public'; end if;
  perform log_action(l, 'privacy.update', jsonb_build_object('version', v, 'minors', mn));
  return jsonb_build_object('version', v);
end $$;
create or replace function public.privacy_state(l text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_league_admin(l) then raise exception 'Sin permiso'; end if;
  return jsonb_build_object('notice', null, 'contact', null, 'minors', false, 'version', 0) || coalesce((select settings->'privacy' from leagues where id = l), '{}');
end $$;

-- Lectura de actas con un servicio externo (función "leer-acta"). Antes de mandar una foto se pasa por aquí: permiso de resultados, acta pendiente,
-- aviso de privacidad que lo diga y topes (20 por persona cada hora, 80 por liga al día). Devuelve la ruta de la foto y los nombres de los equipos.
create or replace function public.acta_read_take(aid uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a acta_uploads; m league_matches;
begin
  select * into a from acta_uploads where id = aid;
  if a.id is null or not is_league_admin(a.league_id, 'results') then raise exception 'Sin permiso'; end if;
  if not league_feature(a.league_id, 'actas') then raise exception 'Tu plan no incluye esa función'; end if;
  if a.status <> 'pending' then return jsonb_build_object('ok', false, 'error', 'datos'); end if;
  if not coalesce((select (settings->'privacy'->>'reader')::boolean and settings->'privacy'->>'notice' ~* 'servicio externo' from leagues where id = a.league_id), false) then return jsonb_build_object('ok', false, 'error', 'aviso'); end if;
  if not rate_ok('acta-read', auth.uid()::text, 20, 3600) or not rate_ok('acta-read-liga', a.league_id, 80, 86400) then return jsonb_build_object('ok', false, 'error', 'tope'); end if;
  select * into m from league_matches where id = a.match_id;
  return jsonb_build_object('ok', true, 'path', a.path, 'home', (select name from tournament_teams where id = m.home_id), 'away', (select name from tournament_teams where id = m.away_id));
end $$;
revoke all on function public.acta_read_take(uuid) from public, anon;
grant execute on function public.acta_read_take(uuid) to authenticated;

-- Derecho a borrar: se quitan nombre, fecha de nacimiento, documento y foto; queda un registro anónimo para no romper el historial.
-- Devuelve la ruta de la foto para que la app la borre del almacén. Los nombres escritos a mano en actas y goles no se tocan (son resultados).
create or replace function public.forget_player(l text, pid uuid) returns text
language plpgsql security definer set search_path = public as $$
declare pl league_players;
begin
  if not is_league_admin(l, 'registration') then raise exception 'Sin permiso'; end if;
  select * into pl from league_players where id = pid and league_id = l and status <> 'merged' for update;
  if pl.id is null then raise exception 'Jugador no encontrado'; end if;
  update player_registrations set status = 'removed', note = 'Datos eliminados a petición', consent = null where player_id = pid and status in ('pending','active');
  update player_registrations set consent = null where player_id = pid;
  update league_players set name = 'Jugador eliminado', norm = 'eliminado-' || pid::text, birth_date = null, doc_id = null, doc_norm = 'ELIM' || replace(pid::text, '-', ''), doc_dup = false, doc_try = null, photo_path = null, status = 'inactive', id_kind = null, id_checked_at = null, id_checked_by = null, updated_at = now() where id = pid;
  delete from player_merges where pid in (keep_id, gone_id); delete from gate_looks where player_id = pid;
  update league_players set name = 'Jugador eliminado', norm = 'eliminado-' || id::text, birth_date = null, doc_id = null, doc_norm = 'ELIM' || replace(id::text, '-', ''), doc_dup = false, doc_try = null, photo_path = null, photo_new = null where merged_into = pid;
  perform log_action(l, 'player.forget', jsonb_build_object('player', pid));
  return pl.photo_path;
end $$;
grant execute on function public.set_privacy(text,jsonb), public.privacy_state(text), public.forget_player(text,uuid) to authenticated;

-- =====================================================================================================
-- Una sola foto: la que el jugador sube en su perfil del equipo sirve también para su credencial de la liga.
-- Se agrega sin quitar nada: la liga sigue pudiendo tomar o cambiar la foto en oficina.
-- Reglas: si la credencial no tiene foto, la del jugador entra directo. Si ya tiene una y el jugador está activo (o la foto la tomó la liga),
-- la nueva se queda esperando el visto bueno de la liga: nadie cambia la cara de una credencial activa sin que la liga lo vea.
-- =====================================================================================================
alter table public.league_players add column if not exists photo_src text not null default 'league' check (photo_src in ('league','player'));   -- quién puso la foto
alter table public.league_players add column if not exists photo_new text check (photo_new is null or length(photo_new) <= 300);               -- la que mandó el jugador y falta revisar

-- Quién es, en el padrón de la liga, cada jugador del equipo.
create table if not exists public.roster_links (
  league_id text not null references public.leagues(id) on delete cascade,
  player_id uuid not null references public.league_players(id) on delete cascade,
  club_id text not null, team_id text not null, member_player text not null check (length(member_player) between 1 and 60),
  linked_by uuid references auth.users(id) on delete set null, created_at timestamptz not null default now(),
  primary key (league_id, club_id, team_id, member_player),
  unique (league_id, club_id, team_id, player_id)
);
alter table public.roster_links enable row level security;
drop policy if exists rlink_read on public.roster_links;
create policy rlink_read on public.roster_links for select using (is_league_admin(league_id, 'registration'));
revoke all on public.roster_links from anon, authenticated;
grant select on public.roster_links to authenticated;

-- Toda foto que no llegue por share_player_photo es de la liga, y con ella ya no queda nada por revisar.
create or replace function public.league_photo_src() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.photo_path is distinct from old.photo_path and coalesce(current_setting('app.foto_jugador', true), '') <> '1' then new.photo_src := 'league'; new.photo_new := null; end if;
  if new.norm like 'eliminado-%' then new.photo_new := null; delete from roster_links where player_id = new.id; end if;
  return new;
end $$;
revoke all on function public.league_photo_src() from public, anon, authenticated;
drop trigger if exists league_photo_src on public.league_players;
create trigger league_photo_src before update on public.league_players for each row execute function public.league_photo_src();

-- ¿Puede esta cuenta mover la foto de ese jugador del equipo? El propio jugador o el administrador del equipo (igual que en el perfil).
create or replace function public.can_photo(c text, t text, mp text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(mp, '') <> '' and (coalesce(my_player(c, t) = mp, false) or is_admin(c, t)) $$;
revoke all on function public.can_photo(text,text,text) from public, anon, authenticated;

-- Las ligas donde juega el equipo y cómo está ahí la credencial de este jugador.
create or replace function public.photo_rosters(c text, t text, mp text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not can_photo(c, t, mp) then raise exception 'Sin permiso'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('league_id', x.league_id, 'league', lg.name, 'linked', lp.id is not null, 'player_id', lp.id, 'name', lp.name,
      'photo', case when lp.id is null then null when lp.photo_new is not null then 'review' when lp.photo_path is null then 'none' else lp.photo_src end) order by lg.name)
    from (select distinct lt.league_id from league_teams lt join tournament_teams tt on tt.link_id = lt.id and tt.status = 'active' join tournaments tn on tn.id = tt.tournament_id and tn.status <> 'finished'
          where lt.club_id = c and lt.team_id = t and lt.status = 'approved') x
    join leagues lg on lg.id = x.league_id
    left join roster_links rl on rl.league_id = x.league_id and rl.club_id = c and rl.team_id = t and rl.member_player = mp
    left join league_players lp on lp.id = rl.player_id
    where league_feature(x.league_id, 'registration') and reg_rules(x.league_id)->>'photo' <> 'off'), '[]');
end $$;

-- El jugador dice quién es en el padrón con su nombre completo y su fecha de nacimiento, solo dentro de su propio equipo.
create or replace function public.link_roster(c text, t text, mp text, l text, nm text, bd date) returns jsonb
language plpgsql security definer set search_path = public as $$
declare pid uuid;
begin
  if not can_photo(c, t, mp) then raise exception 'Sin permiso'; end if;
  if not rate_ok('roster-link', auth.uid()::text, 10, 3600) then return jsonb_build_object('error', 'rate'); end if;
  select lp.id into pid from league_players lp where lp.league_id = l and lp.norm = norm_name(nm) and lp.birth_date = bd
    and exists (select 1 from player_registrations pr join tournament_teams tt on tt.id = pr.team_id join league_teams lt on lt.id = tt.link_id and lt.club_id = c and lt.team_id = t and lt.status = 'approved'
                where pr.player_id = lp.id and pr.status in ('pending','active'));
  if pid is null then return jsonb_build_object('error', 'not_found'); end if;
  if exists (select 1 from league_players lp join player_registrations pr on pr.player_id = lp.id and pr.status in ('pending','active') join tournament_teams tt on tt.id = pr.team_id join league_teams lt on lt.id = tt.link_id and lt.club_id = c and lt.team_id = t and lt.status = 'approved'
    where lp.league_id = l and lp.norm = norm_name(nm) and lp.birth_date = bd and lp.id <> pid) then return jsonb_build_object('error', 'twins'); end if;   -- dos con el mismo nombre y fecha en el equipo: los une su administrador
  if exists (select 1 from roster_links where league_id = l and club_id = c and team_id = t and player_id = pid and member_player <> mp) then return jsonb_build_object('error', 'taken'); end if;
  insert into roster_links (league_id, player_id, club_id, team_id, member_player, linked_by) values (l, pid, c, t, mp, auth.uid())
    on conflict (league_id, club_id, team_id, member_player) do update set player_id = excluded.player_id, linked_by = excluded.linked_by, created_at = now();
  return jsonb_build_object('ok', true, 'player_id', pid);
end $$;

-- El administrador del equipo lo deja unido al registrar a su jugador, sin que nadie tenga que escribir nada más.
create or replace function public.delegate_link(c text, t text, rid uuid, mp text) returns void
language plpgsql security definer set search_path = public as $$
declare r player_registrations;
begin
  if not is_admin(c, t) or not can_photo(c, t, mp) then raise exception 'Sin permiso'; end if;
  select pr.* into r from player_registrations pr join tournament_teams tt on tt.id = pr.team_id join league_teams lt on lt.id = tt.link_id and lt.club_id = c and lt.team_id = t and lt.status = 'approved'
   where pr.id = rid and pr.status in ('pending','active');
  if r.id is null then raise exception 'Registro no encontrado'; end if;
  delete from roster_links where league_id = r.league_id and club_id = c and team_id = t and (member_player = mp or player_id = r.player_id);
  insert into roster_links (league_id, player_id, club_id, team_id, member_player, linked_by) values (r.league_id, r.player_id, c, t, mp, auth.uid());
end $$;

-- La foto se sube al almacén PRIVADO de la liga, solo a la carpeta del jugador ya unido.
create or replace function public.member_can_photo(p text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare f text[] := string_to_array(coalesce(p, ''), '/');
begin
  return p ~ '^[a-z0-9-]{1,45}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/jugador-[0-9]{1,15}\.jpg$' and league_feature(f[1], 'registration')
    and exists (select 1 from roster_links rl where rl.league_id = f[1] and rl.player_id::text = f[2] and can_photo(rl.club_id, rl.team_id, rl.member_player));
end $$;
revoke all on function public.member_can_photo(text) from public, anon;
grant execute on function public.member_can_photo(text) to authenticated;
drop policy if exists pphotos_jugador on storage.objects;
create policy pphotos_jugador on storage.objects for insert with check (bucket_id = 'player-photos' and member_can_photo(name));

create or replace function public.share_player_photo(c text, t text, mp text, l text, p_path text) returns text
language plpgsql security definer set search_path = public as $$
declare pl league_players; direct boolean;
begin
  if not can_photo(c, t, mp) then raise exception 'Sin permiso'; end if;
  if not rate_ok('roster-photo', auth.uid()::text, 20, 3600) then raise exception 'Demasiados intentos; espera unos minutos'; end if;
  select lp.* into pl from league_players lp join roster_links rl on rl.player_id = lp.id and rl.league_id = l and rl.club_id = c and rl.team_id = t and rl.member_player = mp where lp.league_id = l for update of lp;
  if pl.id is null then raise exception 'Jugador no encontrado'; end if;
  if reg_rules(l)->>'photo' = 'off' or p_path is null or p_path not like l || '/' || pl.id::text || '/jugador-%' or not member_can_photo(p_path)
     or not exists (select 1 from storage.objects o where o.bucket_id = 'player-photos' and o.name = p_path) then raise exception 'Datos no válidos'; end if;
  direct := pl.photo_path is null or (pl.photo_src = 'player' and pl.status <> 'active');
  perform set_config('app.foto_jugador', '1', true);
  if direct then update league_players set photo_path = p_path, photo_src = 'player', photo_new = null, updated_at = now() where id = pl.id;
  else update league_players set photo_new = p_path, updated_at = now() where id = pl.id; end if;
  perform set_config('app.foto_jugador', '', true);
  perform log_action(l, 'player.photo', jsonb_build_object('player', pl.id, 'direct', direct));
  return case when direct then 'player' else 'review' end;
end $$;

-- La liga decide con las dos fotos a la vista: usar la nueva o quedarse con la que está.
create or replace function public.decide_player_photo(l text, pid uuid, use_new boolean) returns void
language plpgsql security definer set search_path = public as $$
declare pl league_players;
begin
  if not is_league_admin(l, 'registration') then raise exception 'Sin permiso'; end if;
  select * into pl from league_players where id = pid and league_id = l and photo_new is not null for update;
  if pl.id is null then raise exception 'No hay foto nueva por revisar'; end if;
  perform set_config('app.foto_jugador', '1', true);
  update league_players set photo_path = case when use_new then pl.photo_new else photo_path end, photo_src = case when use_new then 'player' else photo_src end, photo_new = null, updated_at = now() where id = pid;
  perform set_config('app.foto_jugador', '', true);
  perform log_action(l, 'player.photo_decide', jsonb_build_object('player', pid, 'used', coalesce(use_new, false)));
end $$;
-- Las credenciales del equipo en sus ligas: el administrador ve la del equipo y las de todos; cada jugador, la del equipo y solo la suya.
-- No sale documento, fecha de nacimiento ni la foto del almacén de la liga: solo de quién es la foto que lleva (league_players.photo_src).
create or replace function public.team_credentials(c text, t text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare adm boolean := is_admin(c, t); yo text := my_player(c, t);
begin
  if not coalesce(adm, false) and not coalesce(is_member(c, t), false) then raise exception 'Sin permiso'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', tt.id, 'team', tt.name, 'tournament', tn.name, 'season', tn.season, 'league', lg.name,
      'color', lg.settings->'brand'->>'color', 'logo_path', lg.settings->'brand'->>'logo_path',
      'count', (select count(*) from player_registrations pr where pr.team_id = tt.id and pr.status = 'active'),
      'players', coalesce((select jsonb_agg(jsonb_build_object('id', pr.id, 'name', lp.name, 'number', pr.number, 'member_player', rl.member_player, 'photo', case when lp.photo_new is not null then 'review' when lp.photo_path is null then 'none' else lp.photo_src end) order by pr.number nulls last, lp.norm)
        from player_registrations pr join league_players lp on lp.id = pr.player_id
        left join roster_links rl on rl.league_id = pr.league_id and rl.player_id = lp.id and rl.club_id = c and rl.team_id = t
        where pr.team_id = tt.id and pr.status = 'active' and (coalesce(adm, false) or rl.member_player = yo)), '[]')) order by tn.created_at desc)
    from league_teams lt join tournament_teams tt on tt.link_id = lt.id and tt.status = 'active' join tournaments tn on tn.id = tt.tournament_id and tn.status <> 'finished' join leagues lg on lg.id = lt.league_id
    where lt.club_id = c and lt.team_id = t and lt.status = 'approved' and league_feature(lt.league_id, 'registration')), '[]');
end $$;
revoke all on function public.team_credentials(text,text) from public, anon;
grant execute on function public.team_credentials(text,text) to authenticated;

grant execute on function public.photo_rosters(text,text,text), public.link_roster(text,text,text,text,text,date), public.delegate_link(text,text,uuid,text),
  public.share_player_photo(text,text,text,text,text), public.decide_player_photo(text,uuid,boolean) to authenticated;

-- =====================================================================================================
-- Registro único e historial de cada jugador.
-- Cada persona es un solo registro en la liga, aunque otra se llame igual o haya nacido el mismo día. Ante la duda no se mezcla ni se duplica en
-- silencio: el encargado decide, y su decisión queda guardada para no volver a preguntarle. Nada se borra: la baja, la unión y su reversa se conservan.
-- =====================================================================================================
alter table public.league_players drop constraint if exists league_players_status_check;
alter table public.league_players add constraint league_players_status_check check (status in ('pending','active','inactive','merged'));
alter table public.league_players add column if not exists merged_into uuid references public.league_players(id);      -- se unió a este otro registro
alter table public.league_players add column if not exists doc_dup boolean not null default false;                    -- mandó un documento que ya es de otro jugador
alter table public.league_players add column if not exists id_kind text check (id_kind is null or id_kind in ('ine','pasaporte','licencia','escolar','acta','otra'));
alter table public.league_players add column if not exists id_checked_at timestamptz;                                 -- la liga comparó su identificación con su cara y su foto
alter table public.league_players add column if not exists id_checked_by uuid references auth.users(id) on delete set null;
alter table public.player_registrations add column if not exists token text not null default substr(md5(gen_random_uuid()::text || gen_random_uuid()::text), 1, 20);   -- lo que lleva el código de su credencial
create unique index if not exists pr_token on public.player_registrations (token);
create index if not exists lp_merged on public.league_players (merged_into) where merged_into is not null;
create index if not exists pr_player on public.player_registrations (player_id);
create index if not exists me_player on public.match_events (player_id) where player_id is not null;

-- Quién jugó cada partido.
create table if not exists public.match_players (
  match_id uuid not null references public.league_matches(id) on delete cascade,
  player_id uuid not null references public.league_players(id),
  team_id uuid not null references public.tournament_teams(id),
  league_id text not null references public.leagues(id) on delete cascade,
  primary key (match_id, player_id)
);
create index if not exists mp_player on public.match_players (player_id);
-- «Son dos personas distintas»: la decisión del encargado, para no volver a preguntar.
create table if not exists public.player_distinct (
  a uuid not null references public.league_players(id) on delete cascade, b uuid not null references public.league_players(id) on delete cascade,
  league_id text not null references public.leagues(id) on delete cascade,
  decided_by uuid references auth.users(id) on delete set null, at timestamptz not null default now(),
  primary key (a, b), check (a < b)
);
-- Uniones de registros, con lo necesario para deshacerlas.
create table if not exists public.player_merges (
  id uuid primary key default gen_random_uuid(),
  league_id text not null references public.leagues(id) on delete cascade,
  keep_id uuid not null references public.league_players(id), gone_id uuid not null references public.league_players(id),
  moved jsonb not null, merged_by uuid references auth.users(id) on delete set null, at timestamptz not null default now(),
  undone_by uuid references auth.users(id) on delete set null, undone_at timestamptz
);
-- Quién abrió qué credencial en la cancha. La foto se puede ver durante 10 minutos después de escanear, y solo por esa cuenta.
create table if not exists public.gate_looks (
  user_id uuid not null references auth.users(id) on delete cascade,
  player_id uuid not null references public.league_players(id) on delete cascade,
  league_id text not null references public.leagues(id) on delete cascade, at timestamptz not null default now()
);
create index if not exists gate_user on public.gate_looks (user_id, player_id, at desc);
alter table public.match_players enable row level security; alter table public.player_distinct enable row level security;
alter table public.player_merges enable row level security; alter table public.gate_looks enable row level security;
revoke all on public.match_players, public.player_distinct, public.player_merges, public.gate_looks from anon, authenticated;
drop policy if exists mp_read on public.match_players; create policy mp_read on public.match_players for select using (is_league_admin(league_id));
grant select on public.match_players to authenticated;

-- Documento de identidad (CURP, INE, pasaporte): el número NO se guarda. Queda una huella hecha con el secreto de la base (sirve para reconocer
-- el mismo documento, no para leerlo ni para adivinarlo probando números sin ese secreto) y, para la vista, solo los tres últimos caracteres.
create or replace function public.doc_plain(x text) returns text language sql immutable as $$
  select nullif(upper(regexp_replace(coalesce(x, ''), '[^A-Za-z0-9]', '', 'g')), '') $$;
create or replace function public.doc_key(x text) returns text language sql stable security definer set search_path = public as $$
  select encode(sha256(convert_to((select salt from app_secret where id = 1) || ':documento:' || doc_plain(x), 'UTF8')), 'hex') $$;
create or replace function public.doc_hint(x text) returns text language sql immutable as $$
  select '•••' || case when length(doc_plain(x)) >= 8 then right(doc_plain(x), 3) else '' end $$;
-- Con qué secreto se hicieron las huellas: el respaldo lo lleva para saber si en otra base todavía sirven.
create or replace function public.doc_seal() returns text language sql stable security definer set search_path = public as $$
  select left(encode(sha256(convert_to((select salt from app_secret where id = 1) || ':sello', 'UTF8')), 'hex'), 16) $$;
revoke all on function public.doc_plain(text), public.doc_hint(text), public.doc_seal() from public, anon, authenticated;
alter table public.league_players add column if not exists doc_try text;      -- huella del documento que mandó y que ya es de otro jugador (doc_dup)
update public.league_players set doc_try = case when doc_dup then doc_key(doc_id) end, doc_norm = case when doc_norm is not null then doc_key(doc_id) end, doc_id = doc_hint(doc_id) where doc_id is not null and doc_id not like '•••%';
alter table public.league_players drop constraint if exists lp_doc_oculto;
alter table public.league_players add constraint lp_doc_oculto check (doc_id is null or doc_id ~ '^•••[A-Z0-9]{0,3}$');   -- nunca el número completo, venga de donde venga

-- Qué tan probable es que dos registros sean la misma persona (nombre ya normalizado, nacimiento y documento de cada uno):
--   sure = mismo documento y algo más coincide · doc = mismo documento pero nada más coincide · exact = mismo nombre y nacimiento
--   twin = mismo nombre y nacimiento, documentos distintos · name = mismo nombre, otra fecha · birth = misma fecha y un nombre dentro del otro
create or replace function public.person_level(n1 text, b1 date, d1 text, n2 text, b2 date, d2 text) returns text
language sql immutable as $$
  select case
    when d1 is not null and d1 = d2 then case when n1 = n2 or b1 = b2 or split_part(n1, ' ', 1) = split_part(n2, ' ', 1) then 'sure' else 'doc' end
    when n1 = n2 and b1 = b2 then case when d1 is not null and d2 is not null then 'twin' else 'exact' end
    when n1 = n2 then 'name'
    when b1 = b2 and least(cardinality(string_to_array(n1, ' ')), cardinality(string_to_array(n2, ' '))) >= 2
      and (string_to_array(n1, ' ') <@ string_to_array(n2, ' ') or string_to_array(n2, ' ') <@ string_to_array(n1, ' ')) then 'birth' end $$;
create or replace function public.level_rank(x text) returns int language sql immutable as $$ select array_position(array['sure','doc','exact','twin','birth','name'], x) $$;

-- A quién se parece una persona dentro de la liga. Los registros ya unidos también cuentan (llevan a su registro vigente): un nombre o documento anterior lo sigue identificando.
create or replace function public.player_match(l text, nm text, bd date, dn text, skip uuid default null) returns table (player_id uuid, level text)
language sql stable security definer set search_path = public as $$
  select distinct on (r) r, lv from (
    select coalesce(lp.merged_into, lp.id) as r, person_level(norm_name(nm), bd, dn, lp.norm, lp.birth_date, coalesce(lp.doc_norm, case when lp.doc_dup then lp.doc_try end)) as lv
    from league_players lp where lp.league_id = l and lp.norm not like 'eliminado-%' and (lp.norm = norm_name(nm) or lp.birth_date = bd or lp.doc_norm = dn or lp.doc_dup)) x
  where lv is not null and r is distinct from skip order by r, level_rank(lv) $$;
revoke all on function public.doc_key(text), public.person_level(text,date,text,text,date,text), public.level_rank(text), public.player_match(text,text,date,text,uuid) from public, anon, authenticated;

create or replace function public.mark_distinct(l text, x uuid, y uuid) returns void language sql security definer set search_path = public as $$
  insert into player_distinct (a, b, league_id, decided_by) select least(x, y), greatest(x, y), l, auth.uid() where x <> y on conflict do nothing $$;
-- ¿Este registro espera que el encargado diga si es la misma persona que otro?
create or replace function public.open_doubt(l text, pid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from league_players p, player_match(l, p.name, p.birth_date, coalesce(p.doc_norm, case when p.doc_dup then p.doc_try end), p.id) m
    where p.id = pid and p.league_id = l and m.level in ('sure','doc','exact','twin') and not exists (select 1 from player_distinct where a = least(pid, m.player_id) and b = greatest(pid, m.player_id))) $$;
revoke all on function public.mark_distinct(text,uuid,uuid), public.open_doubt(text,uuid) from public, anon, authenticated;

-- Encuentra o crea al jugador del padrón.
--   En oficina (p_update): con duda se detiene, y quien registra dice quién es con p.same = <registro> o p.same = 'new' (es otra persona).
--   Por delegado o enlace: nadie de fuera se entera de la duda. Se crea aparte y la liga decide antes de aprobarlo.
drop function if exists public.upsert_player(text,jsonb,text,boolean);
create or replace function public.upsert_player(l text, p jsonb, st text, p_update boolean default true, tt uuid default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare r jsonb := reg_rules(l); nm text := left(trim(coalesce(p->>'name', '')), 80); bd date := nullif(p->>'birth_date', '')::date; dn text := doc_key(p->>'doc_id'); pid uuid; same text; cur league_players; m record; taken boolean := false;
begin
  if length(nm) < 2 then raise exception 'Escribe el nombre del jugador'; end if;
  if r->>'doc' = 'required' and dn is null then raise exception 'Esta liga pide documento de identidad'; end if;
  if r->>'doc' = 'off' then dn := null; end if;
  if bd is null then raise exception 'Indica la fecha de nacimiento'; end if;
  perform pg_advisory_xact_lock(hashtext(l || norm_name(nm)));                  -- dos altas del mismo nombre a la vez se revisan una tras otra
  same := case when p_update then nullif(p->>'same', '') end;
  select player_id into pid from player_match(l, nm, bd, dn) where level = 'sure' limit 1;
  if same is not null and same <> 'new' then
    if same !~ '^[0-9a-f-]{36}$' then raise exception 'Jugador no encontrado'; end if;
    if pid is not null and pid <> same::uuid then raise exception 'Ese documento ya es de otro jugador'; end if;
    pid := same::uuid;
  elsif same = 'new' and dn is not null and exists (select 1 from league_players where league_id = l and doc_norm = dn) then raise exception 'Ese documento ya es de otro jugador'; end if;
  if pid is null and same is null then
    if p_update then
      if exists (select 1 from player_match(l, nm, bd, dn) where level in ('doc','exact','twin')) then raise exception 'Posible duplicado: di si es la misma persona'; end if;
    else   -- el mismo equipo que ya lo había mandado: es él, sin preguntar
      select x.player_id into pid from player_match(l, nm, bd, dn) x where x.level = 'exact' and exists (select 1 from player_registrations pr join tournament_teams a on a.id = pr.team_id join tournament_teams b on b.id = tt
        where pr.player_id = x.player_id and (a.id = b.id or a.link_id = b.link_id)) and (select count(*) from player_match(l, nm, bd, dn) where level in ('exact','twin')) = 1;
    end if;
  end if;
  if pid is not null then
    select * into cur from league_players where id = pid and league_id = l and status <> 'merged' and norm not like 'eliminado-%' for update;
    if cur.id is null then raise exception 'Jugador no encontrado'; end if;
    if same is not null and dn is not null and cur.doc_norm is not null and cur.doc_norm <> dn then raise exception 'El documento no coincide con el que tiene ese jugador'; end if;
    if p_update then
      update league_players set doc_id = coalesce(doc_id, case when dn is not null then doc_hint(p->>'doc_id') end), doc_norm = coalesce(doc_norm, dn), birth_date = coalesce(birth_date, bd), updated_at = now() where id = pid;
    end if;
    return pid;
  end if;
  taken := dn is not null and exists (select 1 from league_players where league_id = l and doc_norm = dn);
  insert into league_players (league_id, name, norm, birth_date, doc_id, doc_norm, doc_dup, doc_try, status, created_by)
  values (l, nm, norm_name(nm), bd, case when dn is not null then doc_hint(p->>'doc_id') end, case when not taken then dn end, taken, case when taken then dn end, st, auth.uid()) returning id into pid;
  if same = 'new' then for m in select player_id from player_match(l, nm, bd, dn, pid) loop perform mark_distinct(l, pid, m.player_id); end loop; end if;
  return pid;
end $$;
revoke all on function public.upsert_player(text,jsonb,text,boolean,uuid) from public, anon, authenticated;

-- Antes de registrar en oficina: a quién se parece, con lo que ayuda a reconocerlo.
create or replace function public.player_candidates(l text, p jsonb) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_league_admin(l, 'registration') then raise exception 'Sin permiso'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', lp.id, 'name', lp.name, 'birth_date', lp.birth_date, 'photo_path', lp.photo_path, 'status', lp.status, 'level', m.level,
      'teams', (select jsonb_agg(t order by at desc) from (select tt.name || coalesce(' · ' || tn.season, '') as t, max(pr.created_at) as at from player_registrations pr join tournament_teams tt on tt.id = pr.team_id join tournaments tn on tn.id = pr.tournament_id
        where pr.player_id = lp.id and pr.status in ('active','removed') group by 1 order by 2 desc limit 3) z)) order by level_rank(m.level), lp.created_at)
    from player_match(l, p->>'name', nullif(p->>'birth_date', '')::date, case when reg_rules(l)->>'doc' <> 'off' then doc_key(p->>'doc_id') end) m join league_players lp on lp.id = m.player_id where lp.status <> 'merged'), '[]');
end $$;

-- Todas las dudas abiertas de la liga: parejas de registros que podrían ser la misma persona y nadie ha decidido.
create or replace function public.player_doubts(l text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_league_admin(l, 'registration') then raise exception 'Sin permiso'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('a', x.a, 'b', x.b, 'level', x.lv) order by level_rank(x.lv), x.at desc) from (
    select p.id as a, m.player_id as b, m.level as lv, p.created_at as at from league_players p, player_match(l, p.name, p.birth_date, coalesce(p.doc_norm, case when p.doc_dup then p.doc_try end), p.id) m
    join league_players q on q.id = m.player_id and q.status <> 'merged'
    where p.league_id = l and p.status <> 'merged' and p.norm not like 'eliminado-%' and (p.created_at, p.id) > (q.created_at, q.id)   -- a = el más nuevo
      and not exists (select 1 from player_distinct where player_distinct.a = least(p.id, m.player_id) and player_distinct.b = greatest(p.id, m.player_id))) x), '[]');
end $$;
create or replace function public.players_distinct(l text, x uuid, y uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_league_admin(l, 'registration') then raise exception 'Sin permiso'; end if;
  if x = y or (select count(*) from league_players where league_id = l and id in (x, y)) <> 2 then raise exception 'Jugador no encontrado'; end if;
  perform mark_distinct(l, x, y); perform log_action(l, 'player.distinct', jsonb_build_object('player', x, 'other', y));
end $$;

-- Une dos registros de la misma persona. Todo lo del segundo pasa al primero; el segundo no se borra: queda apuntando al vigente y se puede deshacer.
create or replace function public.merge_players(l text, keep uuid, gone uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare k league_players; g league_players; r player_registrations; o player_registrations; closed jsonb := '[]'; mv jsonb; mid uuid; F text[] := array['birth_date','doc_id','doc_norm','photo_path','photo_src','photo_new','status']; after jsonb;
begin
  if not is_league_admin(l, 'registration') then raise exception 'Sin permiso'; end if;
  if keep = gone then raise exception 'Datos no válidos'; end if;
  perform 1 from league_players where league_id = l and id in (keep, gone) order by id for update;
  select * into k from league_players where id = keep and league_id = l and status <> 'merged' and norm not like 'eliminado-%'; select * into g from league_players where id = gone and league_id = l and status <> 'merged' and norm not like 'eliminado-%';
  if k.id is null or g.id is null then raise exception 'Jugador no encontrado'; end if;
  if exists (select 1 from match_players x join match_players y on y.match_id = x.match_id and y.player_id = gone where x.player_id = keep) then raise exception 'Los dos jugaron el mismo partido: no pueden ser la misma persona'; end if;
  -- Un jugador solo está en un equipo por torneo: lo repetido en el mismo equipo se cierra; en equipos distintos primero se resuelve cuál.
  for r in select * from player_registrations where player_id = gone and status in ('pending','active') loop
    select * into o from player_registrations where player_id = keep and tournament_id = r.tournament_id and status in ('pending','active');
    if o.id is null then continue; end if;
    if o.team_id <> r.team_id then raise exception '%', conflict_msg(r.tournament_id, keep); end if;
    if o.status = 'pending' and r.status = 'active' then select o.* into r; end if;     -- se queda el activo
    closed := closed || jsonb_build_array(jsonb_build_object('id', r.id, 'status', r.status, 'note', r.note));
    update player_registrations set status = 'removed', note = 'Registro repetido: se unió con el otro' where id = r.id;
  end loop;
  mv := jsonb_build_object('closed', closed,
    'regs', (select coalesce(jsonb_agg(id), '[]') from player_registrations where player_id = gone),
    'events', (select coalesce(jsonb_agg(id), '[]') from match_events where player_id = gone),
    'played', (select coalesce(jsonb_agg(match_id), '[]') from match_players where player_id = gone),
    'sanctions', (select coalesce(jsonb_agg(id), '[]') from sanctions where player_id = gone),
    'links', (select coalesce(jsonb_agg(jsonb_build_object('c', club_id, 't', team_id, 'm', member_player)), '[]') from roster_links x where player_id = gone and not exists (select 1 from roster_links y where y.league_id = x.league_id and y.club_id = x.club_id and y.team_id = x.team_id and y.player_id = keep)),
    'children', (select coalesce(jsonb_agg(id), '[]') from league_players where merged_into = gone),
    'training', not exists (select 1 from player_training_profiles where player_id = keep) and exists (select 1 from player_training_profiles where player_id = gone),
    'before', (select jsonb_object_agg(e.key, e.value) from jsonb_each(to_jsonb(k)) e where e.key = any(F)), 'gone', (select jsonb_object_agg(e.key, e.value) from jsonb_each(to_jsonb(g)) e where e.key = any(F)));
  update player_registrations set player_id = keep where player_id = gone;
  update match_events set player_id = keep where player_id = gone; update match_players set player_id = keep where player_id = gone; update sanctions set player_id = keep where player_id = gone;
  update roster_links x set player_id = keep where player_id = gone and not exists (select 1 from roster_links y where y.league_id = x.league_id and y.club_id = x.club_id and y.team_id = x.team_id and y.player_id = keep);
  update league_players set merged_into = keep where merged_into = gone;
  insert into player_distinct (a, b, league_id, decided_by, at) select least(keep, d.otro), greatest(keep, d.otro), l, d.decided_by, d.at from (select case when a = gone then b else a end as otro, decided_by, at from player_distinct where gone in (a, b)) d where d.otro <> keep on conflict do nothing;
  if (mv->>'training')::boolean then update player_training_profiles set player_id = keep where player_id = gone; update player_training_plans set player_id = keep where player_id = gone; end if;
  -- El vigente se completa solo con lo que no tenía.
  update league_players set status = 'merged', merged_into = keep, doc_norm = case when k.doc_norm is null then null else doc_norm end, doc_dup = case when k.doc_norm is null then false else doc_dup end, updated_at = now() where id = gone;
  perform set_config('app.foto_jugador', '1', true);
  update league_players set birth_date = coalesce(birth_date, g.birth_date), doc_id = case when doc_norm is null and g.doc_norm is not null then g.doc_id else doc_id end, doc_norm = coalesce(doc_norm, g.doc_norm),
    photo_src = case when photo_path is null and g.photo_path is not null then g.photo_src else photo_src end, photo_path = coalesce(photo_path, g.photo_path), photo_new = coalesce(photo_new, g.photo_new),
    status = case when 'active' in (k.status, g.status) then 'active' else k.status end, updated_at = now() where id = keep;
  perform set_config('app.foto_jugador', '', true);
  select jsonb_object_agg(e.key, e.value) into after from league_players p, jsonb_each(to_jsonb(p)) e where p.id = keep and e.key = any(F);
  insert into player_merges (league_id, keep_id, gone_id, moved, merged_by) values (l, keep, gone, mv || jsonb_build_object('after', after), auth.uid()) returning id into mid;
  perform log_action(l, 'player.merge', jsonb_build_object('player', keep, 'other', gone, 'merge', mid));
  return mid;
end $$;

create or replace function public.undo_merge(l text, mid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare m player_merges; mv jsonb; b jsonb; a jsonb; g jsonb; c jsonb;
begin
  if not is_league_admin(l, 'registration') then raise exception 'Sin permiso'; end if;
  select * into m from player_merges where id = mid and league_id = l and undone_at is null for update;
  if m.id is null then raise exception 'Esa unión ya se deshizo'; end if;
  if not exists (select 1 from league_players where id = m.gone_id and merged_into = m.keep_id) or (select status from league_players where id = m.keep_id) = 'merged' then raise exception 'Primero deshaz la unión más nueva de ese jugador'; end if;
  mv := m.moved; b := mv->'before'; a := mv->'after'; g := mv->'gone';
  -- Regresa solo lo que vino del otro registro y sigue aquí; lo que se capturó después de unir se queda en el vigente.
  update player_registrations set player_id = m.gone_id where player_id = m.keep_id and id in (select x::uuid from jsonb_array_elements_text(mv->'regs') x);
  for c in select * from jsonb_array_elements(mv->'closed') loop
    begin update player_registrations set status = c->>'status', note = c->>'note' where id = (c->>'id')::uuid and status = 'removed' and note = 'Registro repetido: se unió con el otro';
    exception when unique_violation then update player_registrations set status = c->>'status', note = c->>'note', number = null where id = (c->>'id')::uuid; end;   -- su número ya es de otro
  end loop;
  update match_events set player_id = m.gone_id where player_id = m.keep_id and id in (select x::uuid from jsonb_array_elements_text(mv->'events') x);
  update match_players set player_id = m.gone_id where player_id = m.keep_id and match_id in (select x::uuid from jsonb_array_elements_text(mv->'played') x);
  update sanctions set player_id = m.gone_id where player_id = m.keep_id and id in (select x::uuid from jsonb_array_elements_text(mv->'sanctions') x);
  update roster_links r set player_id = m.gone_id from jsonb_array_elements(mv->'links') x where r.league_id = l and r.player_id = m.keep_id and r.club_id = x->>'c' and r.team_id = x->>'t' and r.member_player = x->>'m';
  update league_players set merged_into = m.gone_id where merged_into = m.keep_id and id in (select x::uuid from jsonb_array_elements_text(mv->'children') x);
  if (mv->>'training')::boolean then update player_training_profiles set player_id = m.gone_id where player_id = m.keep_id; update player_training_plans set player_id = m.gone_id where player_id = m.keep_id; end if;
  perform set_config('app.foto_jugador', '1', true);
  update league_players p set doc_norm = case when p.doc_norm is not distinct from a->>'doc_norm' then b->>'doc_norm' else p.doc_norm end, doc_id = case when p.doc_id is not distinct from a->>'doc_id' then b->>'doc_id' else p.doc_id end,
    birth_date = case when p.birth_date is not distinct from (a->>'birth_date')::date then (b->>'birth_date')::date else p.birth_date end,
    photo_src = case when p.photo_path is not distinct from a->>'photo_path' then b->>'photo_src' else p.photo_src end, photo_path = case when p.photo_path is not distinct from a->>'photo_path' then b->>'photo_path' else p.photo_path end,
    photo_new = case when p.photo_new is not distinct from a->>'photo_new' then b->>'photo_new' else p.photo_new end,
    status = case when exists (select 1 from player_registrations where player_id = p.id and status = 'active') then 'active' else b->>'status' end, updated_at = now() where id = m.keep_id;
  update league_players set merged_into = null, doc_norm = g->>'doc_norm', status = case when exists (select 1 from player_registrations where player_id = m.gone_id and status = 'active') then 'active' else g->>'status' end, updated_at = now() where id = m.gone_id;
  perform set_config('app.foto_jugador', '', true);
  update player_merges set undone_at = now(), undone_by = auth.uid() where id = mid;
  perform log_action(l, 'player.unmerge', jsonb_build_object('player', m.keep_id, 'other', m.gone_id, 'merge', mid));
end $$;

-- ---- Identidad revisada: la liga ve la identificación una vez y anota quién y cuándo. No se guarda ni la imagen ni el número. ----
create or replace function public.set_identity_check(l text, pid uuid, kind text) returns void
language plpgsql security definer set search_path = public as $$
declare pl league_players;
begin
  if not is_league_admin(l, 'registration') then raise exception 'Sin permiso'; end if;
  select * into pl from league_players where id = pid and league_id = l and status <> 'merged' and norm not like 'eliminado-%' for update;
  if pl.id is null then raise exception 'Jugador no encontrado'; end if;
  if kind is not null and pl.photo_path is null then raise exception 'Primero pon su foto'; end if;
  update league_players set id_kind = kind, id_checked_at = case when kind is not null then now() end, id_checked_by = case when kind is not null then auth.uid() end where id = pid;
  perform log_action(l, case when kind is null then 'player.id_clear' else 'player.id_check' end, jsonb_build_object('player', pid, 'kind', kind));
end $$;
-- Si después cambian el nombre, la fecha, el documento o la foto, lo revisado ya no vale: hay que revisarlo otra vez.
create or replace function public.lp_identity() returns trigger language plpgsql as $$
begin
  if old.id_checked_at is not null and new.id_checked_at is not distinct from old.id_checked_at and (new.norm <> old.norm or new.birth_date is distinct from old.birth_date or new.photo_path is distinct from old.photo_path or (old.doc_norm is not null and new.doc_norm is distinct from old.doc_norm)) then
    new.id_kind := null; new.id_checked_at := null; new.id_checked_by := null; end if;
  return new;
end $$;
drop trigger if exists lp_identity on public.league_players;
create trigger lp_identity before update on public.league_players for each row execute function public.lp_identity();

-- ---- Goles, tarjetas, sanciones y partidos jugados, unidos al registro ----
-- Con solo un nombre se une si en ese equipo hay exactamente una persona registrada con ese nombre completo. Si hay dos o ninguna, queda por identificar.
create or replace function public.roster_pick(ttid uuid, nm text) returns uuid language sql stable security definer set search_path = public as $$
  select case when count(distinct lp.id) = 1 then (array_agg(lp.id))[1] end from player_registrations pr join league_players lp on lp.id = pr.player_id where pr.team_id = ttid and pr.status in ('active','removed') and lp.norm = norm_name(nm) and length(norm_name(nm)) > 0 $$;
-- Quién metió el gol, recibió la tarjeta o la sanción: el que se eligió de la lista (si es de ese equipo) o, si solo se escribió, el que coincida sin duda.
create or replace function public.event_player(ttid uuid, pid text, nm text) returns uuid language plpgsql stable security definer set search_path = public as $$
begin
  if nullif(pid, '') is null then return roster_pick(ttid, nm); end if;
  if pid !~ '^[0-9a-f-]{36}$' or not exists (select 1 from player_registrations where team_id = ttid and player_id = pid::uuid and status <> 'rejected') then raise exception 'Ese jugador no es de ese equipo'; end if;
  return pid::uuid;
end $$;
create or replace function public.league_today(l text) returns date language sql stable security definer set search_path = public as $$
  select (now() at time zone coalesce((select settings->'public'->>'tz' from leagues where id = l), 'America/Tijuana'))::date $$;
-- Suspensión o expulsión vigente. done = partidos que su equipo ya jugó desde entonces (la liga la cierra; no se levanta sola).
-- El equipo que no llegó, si el partido no se jugó por eso (parte 8).
alter table public.tournaments add column if not exists conf jsonb not null default '{}';
alter table public.league_matches add column if not exists absent_id uuid references public.tournament_teams(id) on delete set null;
-- Partidos que su equipo ya jugó sin él desde la falta, o desde el día que dijo la liga. Va antes de quien la usa. Igual que cumplidos en app/league/tarjetas.js.
create or replace function public.sanction_served(s sanctions) returns int language sql stable security definer set search_path = public as $$
  select count(*)::int from league_matches m left join league_matches f on f.id = s.match_id
  where m.tournament_id = s.tournament_id and s.team_id in (m.home_id, m.away_id) and m.status = 'played'
    and case when f.id is not null then m.id <> f.id and coalesce(m.starts_at, m.updated_at) > coalesce(f.starts_at, f.updated_at)
             when s.starts_on is not null then (coalesce(m.starts_at, m.updated_at) at time zone coalesce((select settings->'public'->>'tz' from leagues where id = s.league_id), 'America/Tijuana'))::date >= s.starts_on
             else coalesce(m.starts_at, m.updated_at) > s.created_at end
    and (m.absent_id is null or coalesce((select (conf->>'noshow_serve')::boolean from tournaments where id = m.tournament_id), false))      -- si no se jugó, solo descuenta cuando la liga así lo puso
    and not (s.player_id is not null and exists (select 1 from match_players p where p.match_id = m.id and p.player_id = s.player_id)) $$;
revoke all on function public.sanction_served(sanctions) from public, anon, authenticated;
create or replace function public.player_suspension(l text, pid uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', s.id, 'kind', s.kind, 'matches', s.matches, 'ends_on', s.ends_on, 'done', sanction_served(s))
  from sanctions s where s.league_id = l and s.player_id = pid and s.status = 'active' and s.kind in ('suspension','expulsion') and (s.ends_on is null or s.ends_on >= league_today(l)) and (s.starts_on is null or s.starts_on <= league_today(l))
  order by (s.kind = 'expulsion') desc, s.ends_on desc nulls first, s.created_at desc limit 1 $$;
revoke all on function public.roster_pick(uuid,text), public.event_player(uuid,text,text), public.league_today(text), public.player_suspension(text,uuid) from public, anon, authenticated;

-- Las últimas uniones que siguen puestas, para poder deshacerlas.
create or replace function public.recent_merges(l text) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not is_league_admin(l, 'registration') then raise exception 'Sin permiso'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'keep_id', m.keep_id, 'keep', k.name, 'gone', g.name, 'at', m.at) order by m.at desc)
    from (select * from player_merges where league_id = l and undone_at is null order by at desc limit 20) m join league_players k on k.id = m.keep_id join league_players g on g.id = m.gone_id), '[]');
end $$;
-- Los jugadores de un equipo, para elegir a quién se sanciona en lugar de escribirlo. Solo nombre y número.
create or replace function public.team_players(l text, ttid uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not (is_league_admin(l, 'sanctions') or is_league_admin(l, 'registration')) then raise exception 'Sin permiso'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('player_id', x.player_id, 'name', p.name, 'number', x.number, 'gone', x.status <> 'active') order by (x.status = 'active') desc, x.number nulls last, p.norm)
    from (select distinct on (player_id) * from player_registrations where league_id = l and team_id = ttid and status in ('active','removed') order by player_id, (status = 'active') desc, created_at desc) x join league_players p on p.id = x.player_id), '[]');
end $$;

-- La lista de los dos equipos para capturar un partido: quién jugó, y a quién elegir en goles y tarjetas. Sin fechas de nacimiento ni documentos.
create or replace function public.match_roster(l text, mid uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare m league_matches;
begin
  if not is_league_admin(l, 'results') then raise exception 'Sin permiso'; end if;
  select * into m from league_matches where id = mid and league_id = l; if m.id is null then raise exception 'Partido no encontrado'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('team_id', x.team_id, 'player_id', x.player_id, 'name', lp.name, 'number', x.number, 'gone', x.status <> 'active', 'susp', player_suspension(l, x.player_id),
      'played', exists (select 1 from match_players p where p.match_id = mid and p.player_id = x.player_id),
      'last', exists (select 1 from match_players p where p.player_id = x.player_id and p.match_id = (select z.id from league_matches z where z.tournament_id = m.tournament_id and z.id <> mid and z.status = 'played' and x.team_id in (z.home_id, z.away_id)
        and exists (select 1 from match_players w where w.match_id = z.id and w.team_id = x.team_id) order by z.starts_at desc nulls last limit 1))) order by x.number nulls last, lp.norm)
    from (select distinct on (pr.team_id, pr.player_id) pr.* from player_registrations pr where pr.team_id in (m.home_id, m.away_id) and pr.status in ('active','removed') order by pr.team_id, pr.player_id, (pr.status = 'active') desc, pr.created_at desc) x
    join league_players lp on lp.id = x.player_id
    where x.status = 'active' or exists (select 1 from match_players p where p.match_id = mid and p.player_id = x.player_id) or exists (select 1 from match_events e where e.match_id = mid and e.player_id = x.player_id)), '[]');
end $$;
create or replace function public.set_match_players(l text, mid uuid, ttid uuid, ids jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare m league_matches; n int; was int; want int;
begin
  if not is_league_admin(l, 'results') then raise exception 'Sin permiso'; end if;
  select * into m from league_matches where id = mid and league_id = l for update; if m.id is null then raise exception 'Partido no encontrado'; end if;
  if m.status <> 'played' then raise exception 'Primero captura el resultado'; end if;
  if (select status from tournaments where id = m.tournament_id) = 'finished' then raise exception 'El torneo ya terminó'; end if;
  if ttid not in (m.home_id, m.away_id) or jsonb_typeof(ids) <> 'array' or jsonb_array_length(ids) > 60 or exists (select 1 from jsonb_array_elements_text(ids) x where x !~ '^[0-9a-f-]{36}$') then raise exception 'Datos no válidos'; end if;
  select count(*) into was from match_players where match_id = mid and team_id = ttid; select count(distinct x) into want from jsonb_array_elements_text(ids) x;
  delete from match_players where match_id = mid and team_id = ttid;
  insert into match_players (match_id, player_id, team_id, league_id) select distinct mid, pr.player_id, ttid, l from player_registrations pr where pr.team_id = ttid and pr.status in ('active','removed') and pr.player_id in (select x::uuid from jsonb_array_elements_text(ids) x);
  get diagnostics n = row_count; if n <> want then raise exception 'Ese jugador no es de ese equipo'; end if;
  perform log_action(l, 'match.players', jsonb_build_object('match', mid, 'team', ttid, 'before', was, 'after', n));
  perform sync_suspensions(m.tournament_id);
  return n;
end $$;

-- Lo que se capturó con solo un nombre (actas viejas) y todavía no se sabe de quién es, junto por equipo y nombre.
create or replace function public.unlinked_records(l text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_league_admin(l, 'registration') then raise exception 'Sin permiso'; end if;
  return coalesce((select jsonb_agg(to_jsonb(z) order by z.last desc nulls last, z.name) from (
    select x.team_id, min(tt.name) as team, min(tn.name) as tournament, min(tn.season) as season, min(x.name) as name, count(*) as n, max(x.at) as last,
      sum(x.n) filter (where x.k = 'goal') as goals, sum(x.n) filter (where x.k = 'yellow') as yellow, sum(x.n) filter (where x.k = 'red') as red, count(*) filter (where x.src = 's') as sanctions,
      coalesce(jsonb_agg(x.id) filter (where x.src = 'e'), '[]') as events, coalesce(jsonb_agg(x.id) filter (where x.src = 's'), '[]') as sids
    from (select 'e' as src, e.id, e.team_id, e.player as name, e.kind as k, e.n, m.starts_at as at from match_events e join league_matches m on m.id = e.match_id where e.league_id = l and e.player_id is null
      union all select 's', s.id, s.team_id, s.player, s.kind, 1, s.created_at from sanctions s where s.league_id = l and s.player_id is null and s.player is not null) x
    left join tournament_teams tt on tt.id = x.team_id left join tournaments tn on tn.id = tt.tournament_id
    group by x.team_id, norm_name(x.name) limit 200) z), '[]');
end $$;
-- Une (pid) o separa (pid = null) goles, tarjetas y sanciones. El nombre que se escribió en el acta no se cambia.
create or replace function public.link_records(l text, eids jsonb, sids jsonb, pid uuid) returns int
language plpgsql security definer set search_path = public as $$
declare a int; b int; prev jsonb;
begin
  if not is_league_admin(l, 'registration') then raise exception 'Sin permiso'; end if;
  if pid is not null and not exists (select 1 from league_players where id = pid and league_id = l and status <> 'merged' and norm not like 'eliminado-%') then raise exception 'Jugador no encontrado'; end if;
  if jsonb_typeof(coalesce(eids, '[]')) <> 'array' or jsonb_typeof(coalesce(sids, '[]')) <> 'array' or exists (select 1 from jsonb_array_elements_text(coalesce(eids, '[]') || coalesce(sids, '[]')) x where x !~ '^[0-9a-f-]{36}$') then raise exception 'Datos no válidos'; end if;
  select jsonb_object_agg(id, player_id) into prev from match_events where league_id = l and id in (select x::uuid from jsonb_array_elements_text(coalesce(eids, '[]')) x);
  update match_events set player_id = pid where league_id = l and id in (select x::uuid from jsonb_array_elements_text(coalesce(eids, '[]')) x); get diagnostics a = row_count;
  update sanctions set player_id = pid, updated_at = now() where league_id = l and id in (select x::uuid from jsonb_array_elements_text(coalesce(sids, '[]')) x); get diagnostics b = row_count;
  perform log_action(l, 'player.link', jsonb_build_object('player', pid, 'events', a, 'sanctions', b, 'previous', prev));
  return a + b;
end $$;

-- ---- Historial ----
-- p_all: lo que solo ve la liga (motivos de baja, quién revisó su identidad, uniones). Nunca lleva documento ni fecha de nacimiento.
create or replace function public.history_json(l text, pid uuid, p_all boolean) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare pl league_players; rw jsonb; mt jsonb; sn jsonb;
begin
  select * into pl from league_players where id = pid and league_id = l; if pl.id is null then raise exception 'Jugador no encontrado'; end if;
  with ev as (select e.* from match_events e join league_matches m on m.id = e.match_id and m.status = 'played' where e.player_id = pid),
  pj as (select p.match_id, p.team_id from match_players p join league_matches m on m.id = p.match_id and m.status = 'played' where p.player_id = pid union select match_id, team_id from ev),
  rg as (select pr.team_id, min(pr.created_at) as f, max(case when pr.status = 'removed' then pr.decided_at else 'infinity' end) as t, (array_agg(pr.number order by (pr.number is null), pr.created_at desc))[1] as num,
      case when bool_or(pr.status = 'active') then 'active' when bool_or(pr.status = 'pending') then 'pending' else 'removed' end as st, (array_agg(pr.note order by pr.decided_at desc nulls last) filter (where pr.status = 'removed'))[1] as note
    from player_registrations pr where pr.player_id = pid and pr.status <> 'rejected' and coalesce(pr.note, '') <> 'Registro repetido: se unió con el otro' group by pr.team_id),
  ts as (select team_id from rg union select team_id from pj)
  select coalesce(jsonb_agg(jsonb_build_object('tournament_id', tn.id, 'tournament', tn.name, 'season', tn.season, 'category', tn.category, 'team_id', tt.id, 'team', tt.name, 'number', rg.num, 'status', coalesce(rg.st, 'acta'), 'from', rg.f,
      'to', case when rg.st = 'removed' then nullif(rg.t, 'infinity') end, 'note', case when p_all then rg.note end, 'open', tn.status <> 'finished',
      'pj', (select count(distinct match_id) from pj where pj.team_id = tt.id),
      'sin_lista', (select count(*) from league_matches m where m.status = 'played' and tt.id in (m.home_id, m.away_id) and rg.team_id is not null and (m.starts_at is null or (m.starts_at >= rg.f - interval '1 day' and m.starts_at <= rg.t))
          and m.absent_id is null
          and not exists (select 1 from match_players w where w.match_id = m.id and w.team_id = tt.id) and not exists (select 1 from pj where pj.match_id = m.id)),
      'goals', (select coalesce(sum(n), 0) from ev where ev.team_id = tt.id and kind = 'goal'), 'own', (select coalesce(sum(n), 0) from ev where ev.team_id = tt.id and kind = 'own_goal'),
      'yellow', (select coalesce(sum(n), 0) from ev where ev.team_id = tt.id and kind = 'yellow'), 'red', (select coalesce(sum(n), 0) from ev where ev.team_id = tt.id and kind = 'red')) order by tn.created_at desc, rg.f desc nulls last), '[]') into rw
    from ts join tournament_teams tt on tt.id = ts.team_id join tournaments tn on tn.id = tt.tournament_id left join rg on rg.team_id = ts.team_id;
  with ev as (select e.* from match_events e where e.player_id = pid), pj as (select match_id, team_id from match_players where player_id = pid union select match_id, team_id from ev)
  select coalesce(jsonb_agg(to_jsonb(z) order by z.at desc nulls last), '[]') into mt from (
    select m.id, m.starts_at as at, m.round, m.tournament_id, pj.team_id, case when m.home_id = pj.team_id then h.name else a.name end as team, case when m.home_id = pj.team_id then a.name else h.name end as rival, m.home_id = pj.team_id as home,
      case when m.home_id = pj.team_id then m.home_goals else m.away_goals end as gf, case when m.home_id = pj.team_id then m.away_goals else m.home_goals end as gc,
      (select coalesce(sum(n), 0) from ev where ev.match_id = m.id and kind = 'goal') as goals, (select coalesce(sum(n), 0) from ev where ev.match_id = m.id and kind = 'yellow') as yellow, (select coalesce(sum(n), 0) from ev where ev.match_id = m.id and kind = 'red') as red,
      case when p_all then (select coalesce(jsonb_agg(id), '[]') from ev where ev.match_id = m.id) end as events
    from pj join league_matches m on m.id = pj.match_id and m.status = 'played' join tournament_teams h on h.id = m.home_id join tournament_teams a on a.id = m.away_id order by m.starts_at desc nulls last limit 300) z;
  select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'kind', s.kind, 'reason', s.reason, 'status', s.status, 'matches', s.matches, 'points', s.points, 'starts_on', s.starts_on, 'ends_on', s.ends_on, 'at', s.created_at, 'team', tt.name) order by s.created_at desc), '[]') into sn
    from sanctions s left join tournament_teams tt on tt.id = s.team_id where s.league_id = l and s.player_id = pid and (p_all or s.status <> 'revoked');
  return jsonb_build_object('player', jsonb_build_object('id', pl.id, 'name', pl.name, 'photo_path', case when p_all then pl.photo_path end, 'status', pl.status, 'since', least(pl.created_at, (select min(created_at) from league_players where merged_into = pid)),
      'checked_at', pl.id_checked_at, 'checked_kind', case when p_all then pl.id_kind end, 'checked_by', case when p_all then (select email from auth.users where id = pl.id_checked_by) end),
    'susp', player_suspension(l, pid), 'rows', rw, 'matches', mt, 'sanctions', sn,
    'merges', case when p_all then (select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'name', x.name, 'at', g.at, 'by', (select email from auth.users where id = g.merged_by)) order by g.at desc), '[]') from player_merges g join league_players x on x.id = g.gone_id where g.keep_id = pid and g.undone_at is null) end);
end $$;
revoke all on function public.history_json(text,uuid,boolean) from public, anon, authenticated;
create or replace function public.player_history(l text, pid uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_league_admin(l, 'registration') then raise exception 'Sin permiso'; end if;
  return history_json(l, coalesce((select merged_into from league_players where id = pid and league_id = l), pid), true);
end $$;
-- El jugador ve el suyo (solo él: ni su administrador ni sus compañeros), en cada liga donde su registro esté unido a su cuenta.
create or replace function public.my_history(c text, t text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare mp text := my_player(c, t);
begin
  if coalesce(mp, '') = '' then return '[]'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('league_id', lg.id, 'league', lg.name, 'history', history_json(lg.id, rl.player_id, false))) from roster_links rl join leagues lg on lg.id = rl.league_id where rl.club_id = c and rl.team_id = t and rl.member_player = mp), '[]');
end $$;

-- ---- La credencial en la cancha ----
-- El código de la credencial no dice nada por sí solo: la foto, el nombre y si puede jugar salen de aquí, y solo para la liga y sus árbitros (permiso «gate»).
create or replace function public.check_card(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_registrations; pl league_players; tt tournament_teams; tn tournaments; tk text := lower(regexp_replace(left(coalesce(p_token, ''), 60), '[^A-Za-z0-9]', '', 'g'));
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  if not rate_ok('gate', auth.uid()::text, 200, 600) then return jsonb_build_object('error', 'rate'); end if;
  select * into r from player_registrations where token = tk;
  if r.id is null then return jsonb_build_object('error', case when exists (select 1 from league_admins where user_id = auth.uid() and status = 'active' and (role = 'owner' or perms && array['*','gate','registration'])) then 'invalid' else 'perm' end); end if;
  if not (is_league_admin(r.league_id, 'gate') or is_league_admin(r.league_id, 'registration')) then return jsonb_build_object('error', 'perm'); end if;
  select * into pl from league_players where id = r.player_id; select * into tt from tournament_teams where id = r.team_id; select * into tn from tournaments where id = r.tournament_id;
  insert into gate_looks (user_id, player_id, league_id) values (auth.uid(), pl.id, r.league_id);
  if random() < 0.02 then delete from gate_looks where at < now() - interval '90 days'; end if;
  return jsonb_build_object('league_id', r.league_id, 'league', (select name from leagues where id = r.league_id), 'name', pl.name, 'photo_path', pl.photo_path, 'number', r.number, 'team', tt.name, 'tournament', tn.name, 'season', tn.season,
    'checked', pl.id_checked_at is not null) || player_status(r, next_match(r.team_id));
end $$;
-- Credencial perdida o copiada: el código cambia y el anterior deja de servir.
create or replace function public.renew_card(l text, rid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_league_admin(l, 'registration') then raise exception 'Sin permiso'; end if;
  update player_registrations set token = substr(md5(gen_random_uuid()::text || gen_random_uuid()::text), 1, 20) where id = rid and league_id = l and status = 'active';
  if not found then raise exception 'Registro no encontrado'; end if;
  perform log_action(l, 'card.renew', jsonb_build_object('registration', rid));
end $$;
drop policy if exists pphotos_cancha on storage.objects;
create or replace function public.gate_can_see(p text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from gate_looks g join league_players lp on lp.id = g.player_id where g.user_id = auth.uid() and g.at > now() - interval '10 minutes' and lp.photo_path = p and is_league_admin(g.league_id, 'gate')) $$;
create policy pphotos_cancha on storage.objects for select using (bucket_id = 'player-photos' and gate_can_see(name));

-- ---- Respaldo: todo lo de la liga en un archivo que guarda el encargado. Las fotos no van dentro (viven en el almacén de imágenes). ----
create or replace function public.export_league(l text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o jsonb := '{}'; t text; x jsonb;
begin
  if not exists (select 1 from league_admins where league_id = l and user_id = auth.uid() and role = 'owner' and status = 'active') or not public.mfa_ok() then raise exception 'Sin permiso'; end if;
  foreach t in array array['league_teams','tournaments','tournament_teams','league_matches','league_players','player_registrations','match_events','match_players','sanctions','disputes','league_charges','league_movements','player_distinct','player_merges','roster_links','player_training_profiles','player_training_plans','acta_uploads','league_docs','team_requests','result_checks'] loop
    continue when to_regclass('public.' || t) is null;
    execute format('select coalesce(jsonb_agg(to_jsonb(r)), ''[]'') from public.%I r where league_id = $1', t) into x using l; o := o || jsonb_build_object(t, x);
  end loop;
  update leagues set settings = jsonb_set(settings, '{backup_at}', to_jsonb(now())) where id = l;
  perform log_action(l, 'backup.export', jsonb_build_object('players', jsonb_array_length(o->'league_players'), 'matches', jsonb_array_length(o->'league_matches')));
  return jsonb_build_object('formato', 'mi-liga/1', 'sello', doc_seal(), 'at', now(), 'league', (select to_jsonb(g) from leagues g where id = l), 'tables', o);
end $$;
-- Regresa un respaldo a la base. Solo la corre quien administra la base (SQL Editor): select restore_league('<archivo>'::jsonb, '<cuenta del encargado>').
-- No pisa nada: lo que ya existe se queda como está y solo se agrega lo que falta. Las cuentas que ya no existan se dejan en blanco.
create or replace function public.restore_league(d jsonb, p_owner uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare l text := d->'league'->>'id'; t text; r jsonb; n int; c int; o jsonb := '{}'; k text;
begin
  if d->>'formato' is distinct from 'mi-liga/1' or l is null then raise exception 'Datos no válidos'; end if;
  insert into leagues select (jsonb_populate_record(null::leagues, d->'league' || jsonb_build_object('owner', p_owner))).* on conflict (id) do nothing;
  insert into league_admins (league_id, user_id, role, perms, status) values (l, p_owner, 'owner', array['*'], 'active') on conflict (league_id, user_id) do nothing;
  alter table league_matches disable trigger lm_guard;                          -- los torneos terminados también regresan
  foreach t in array array['league_teams','tournaments','tournament_teams','league_matches','league_players','player_registrations','match_events','match_players','sanctions','disputes','league_charges','league_movements','player_distinct','player_merges','roster_links','player_training_profiles','player_training_plans','acta_uploads','league_docs','team_requests','result_checks'] loop
    continue when to_regclass('public.' || t) is null;
    n := 0;
    for r in select x from jsonb_array_elements(coalesce(d->'tables'->t, '[]')) x order by (x->>'merged_into') is not null, x->>'created_at' loop
      if r->>'league_id' is distinct from l then raise exception 'Datos no válidos'; end if;
      if t = 'league_players' and d->>'sello' is distinct from doc_seal() and coalesce(r->>'doc_norm', '') not like 'ELIM%' then r := r || '{"doc_id":null,"doc_norm":null,"doc_dup":false,"doc_try":null}'; end if;   -- otra base, otro secreto: ese documento se vuelve a capturar
      foreach k in array array['created_by','requested_by','decided_by','updated_by','resolved_by','linked_by','merged_by','undone_by','id_checked_by'] loop
        if r->>k is not null and not exists (select 1 from auth.users where id = (r->>k)::uuid) then r := r || jsonb_build_object(k, null); end if;
      end loop;
      execute format('insert into public.%1$I select (jsonb_populate_record(null::public.%1$I, $1)).* on conflict do nothing', t) using r; get diagnostics c = row_count; n := n + c;
    end loop;
    o := o || jsonb_build_object(t, n);
  end loop;
  alter table league_matches enable trigger lm_guard;
  return o;
end $$;
revoke all on function public.restore_league(jsonb,uuid) from public, anon, authenticated;

revoke all on function public.player_candidates(text,jsonb), public.player_doubts(text), public.players_distinct(text,uuid,uuid), public.merge_players(text,uuid,uuid), public.undo_merge(text,uuid), public.recent_merges(text), public.team_players(text,uuid), public.set_identity_check(text,uuid,text), public.match_roster(text,uuid),
  public.set_match_players(text,uuid,uuid,jsonb), public.unlinked_records(text), public.link_records(text,jsonb,jsonb,uuid), public.player_history(text,uuid), public.my_history(text,text), public.check_card(text), public.renew_card(text,uuid), public.gate_can_see(text), public.export_league(text) from public, anon;
grant execute on function public.player_candidates(text,jsonb), public.player_doubts(text), public.players_distinct(text,uuid,uuid), public.merge_players(text,uuid,uuid), public.undo_merge(text,uuid), public.recent_merges(text), public.team_players(text,uuid), public.set_identity_check(text,uuid,text), public.match_roster(text,uuid),
  public.set_match_players(text,uuid,uuid,jsonb), public.unlinked_records(text), public.link_records(text,jsonb,jsonb,uuid), public.player_history(text,uuid), public.my_history(text,text), public.check_card(text), public.renew_card(text,uuid), public.gate_can_see(text), public.export_league(text) to authenticated;

-- Finanzas de los equipos creados en la app: privadas por omisión (solo miembros aprobados). El administrador puede abrirlas a quien tenga el enlace.
-- Los equipos de archivo (Diablos y el ejemplo) siguen como siempre: su dueño publica sus propios archivos.
create or replace function public.finance_public(c text, t text) returns boolean
language sql stable security definer set search_path = public as $$
  select case when not exists (select 1 from team_docs where club_id = c and team_id = t) then true
              else coalesce((select (data->>'finance_public')::boolean from team_docs where club_id = c and team_id = t), false) end $$;
revoke all on function public.finance_public(text,text) from public, anon, authenticated;

create or replace function public.team_doc(c text, t text) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when finance_public(c, t) or is_member(c, t) or is_admin(c, t) then data else data - 'finance' end
  from team_docs where club_id = c and team_id = t $$;
revoke all on function public.team_doc(text,text) from public;
grant execute on function public.team_doc(text,text) to anon, authenticated;

create or replace function public.team_paid(c text, t text)
returns table (kind text, item text, player_id text, amount numeric, detail text, decided_at timestamptz)
language sql stable security definer set search_path = public as $$
  select kind, item, player_id, amount, detail, decided_at from payments
  where club_id = c and team_id = t and status = 'approved' and (finance_public(c, t) or is_member(c, t) or is_admin(c, t)) order by decided_at $$;

create or replace function public.set_finance_public(c text, t text, p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin(c, t) then raise exception 'Sin permiso'; end if;
  if not exists (select 1 from team_docs where club_id = c and team_id = t) then raise exception 'Este equipo se administra desde archivos'; end if;
  update team_docs set data = data || jsonb_build_object('finance_public', coalesce(p_on, false)) where club_id = c and team_id = t;
end $$;
grant execute on function public.set_finance_public(text,text,boolean) to authenticated;

-- =====================================================================================================
-- Etapa 10: formatos de torneo (liga, grupos, eliminación directa, grupos + eliminación).
-- Columnas nuevas con valores por omisión: los torneos que ya existen siguen siendo "liga" sin cambiar nada.
-- =====================================================================================================
alter table public.tournaments add column if not exists format text not null default 'league';
alter table public.tournaments add column if not exists groups smallint not null default 0;
alter table public.tournaments add column if not exists advance smallint not null default 2;
alter table public.tournaments add column if not exists conf jsonb not null default '{}';          -- reglas que ajusta la liga (ver «Lo agregado por funciones»)
alter table public.tournament_teams add column if not exists group_label text;
alter table public.league_matches add column if not exists stage text not null default 'league';
alter table public.league_matches add column if not exists group_label text;
alter table public.league_matches add column if not exists ko_round smallint;
alter table public.league_matches add column if not exists ko_slot smallint;
alter table public.league_matches add column if not exists home_pens smallint;
alter table public.league_matches add column if not exists away_pens smallint;
do $$ begin
  alter table public.tournaments add constraint tournaments_format_chk check (format in ('league','groups','knockout','groups_knockout') and groups between 0 and 8 and advance between 1 and 4);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.tournament_teams add constraint tt_group_chk check (group_label is null or group_label ~ '^[A-H]$');
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.league_matches add constraint lm_stage_chk check (stage in ('league','group','knockout')
    and (group_label is null or group_label ~ '^[A-H]$') and (ko_round is null or ko_round between 1 and 6) and (ko_slot is null or ko_slot between 1 and 32)
    and ((home_pens is null) = (away_pens is null)) and (home_pens is null or (home_pens between 0 and 99 and away_pens between 0 and 99 and stage = 'knockout')));
exception when duplicate_object then null; end $$;
create unique index if not exists lm_ko_slot on public.league_matches (tournament_id, ko_round, ko_slot) where stage = 'knockout' and status <> 'canceled';

-- Ganador de una llave ya jugada (goles; si empatan, penales).
create or replace function public.ko_winner(tid uuid, r int, s int) returns uuid
language sql stable security definer set search_path = public as $$
  select case when home_goals > away_goals then home_id when away_goals > home_goals then away_id
              when home_pens > away_pens then home_id when away_pens > home_pens then away_id end
  from league_matches where tournament_id = tid and stage = 'knockout' and ko_round = r and ko_slot = s and status = 'played' $$;
revoke all on function public.ko_winner(uuid,int,int) from public, anon, authenticated;

-- Valida a qué fase pertenece un partido nuevo según el formato del torneo. Devuelve {stage, group, ko_round, ko_slot}.
create or replace function public.match_stage(t tournaments, m jsonb, home uuid, away uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare st text := coalesce(nullif(m->>'stage', ''), case t.format when 'league' then 'league' when 'knockout' then 'knockout' else 'group' end);
        r int := nullif(m->>'ko_round', '')::int; sl int := nullif(m->>'ko_slot', '')::int; hg text; ag text; w1 uuid; w2 uuid;
begin
  if t.format = 'league' and st <> 'group' then      -- la jornada dice si es de liguilla: ese partido no cuenta para la tabla
    if ko_phase(m->>'round') is not null then return ko_shape(m); elsif st <> 'league' then raise exception 'Datos no válidos'; end if;
  end if;
  if st = 'league' then
    if t.format <> 'league' then raise exception 'Datos no válidos'; end if;
    return jsonb_build_object('stage', 'league');
  elsif st = 'group' then
    if t.format not in ('groups', 'groups_knockout') then raise exception 'Datos no válidos'; end if;
    select group_label into hg from tournament_teams where id = home; select group_label into ag from tournament_teams where id = away;
    if hg is null or hg is distinct from ag or (nullif(m->>'group', '') is not null and m->>'group' <> hg) then raise exception 'Los dos equipos deben ser del mismo grupo'; end if;
    return jsonb_build_object('stage', 'group', 'group', hg);
  elsif st = 'knockout' then
    if t.format not in ('knockout', 'groups_knockout') then raise exception 'Datos no válidos'; end if;
    if r is null or sl is null or r not between 1 and 6 or sl not between 1 and 32 then raise exception 'Datos no válidos'; end if;
    if r = 1 and t.format = 'groups_knockout' and (not exists (select 1 from league_matches where tournament_id = t.id and stage = 'group')
        or exists (select 1 from league_matches where tournament_id = t.id and stage = 'group' and status not in ('played', 'canceled'))) then
      raise exception 'Primero terminen los partidos de grupos'; end if;
    if r > 1 then
      w1 := ko_winner(t.id, r - 1, 2 * sl - 1); w2 := ko_winner(t.id, r - 1, 2 * sl);
      if w1 is null or w2 is null or not ((home = w1 and away = w2) or (home = w2 and away = w1)) then raise exception 'La siguiente ronda debe ser entre los ganadores de la ronda anterior'; end if;
    end if;
    return jsonb_build_object('stage', 'knockout', 'ko_round', r, 'ko_slot', sl);
  end if;
  raise exception 'Datos no válidos';
end $$;
revoke all on function public.match_stage(tournaments,jsonb,uuid,uuid) from public, anon, authenticated;

-- Asignar (o quitar) el grupo de un equipo. Solo antes de crear los partidos de grupos.
create or replace function public.set_team_group(l text, ttid uuid, g text) returns void
language plpgsql security definer set search_path = public as $$
declare tt tournament_teams; t tournaments;
begin
  if not is_league_admin(l, 'tournaments') then raise exception 'Sin permiso'; end if;
  select * into tt from tournament_teams where id = ttid and league_id = l and status = 'active';
  if tt.id is null then raise exception 'Equipo no encontrado'; end if;
  select * into t from tournaments where id = tt.tournament_id;
  if t.status = 'finished' then raise exception 'El torneo ya terminó'; end if;
  if t.format not in ('groups', 'groups_knockout') then raise exception 'Datos no válidos'; end if;
  g := nullif(upper(trim(coalesce(g, ''))), '');
  if g is not null and (g !~ '^[A-H]$' or ascii(g) - 64 > t.groups) then raise exception 'Datos no válidos'; end if;
  if exists (select 1 from league_matches where tournament_id = t.id and stage = 'group') then raise exception 'Ya hay partidos de grupos: bórralos para cambiar los grupos'; end if;
  update tournament_teams set group_label = g where id = ttid;
  perform log_action(l, 'tournament.group', jsonb_build_object('tournament', t.id, 'team', tt.name, 'group', g));
end $$;
grant execute on function public.set_team_group(text,uuid,text) to authenticated;

-- =====================================================================================================
-- Puesta en marcha de una liga: se cargan sus datos una vez y quien la dirige la toma con un código de un solo uso.
-- =====================================================================================================
alter table public.leagues alter column owner drop not null;                 -- recién cargada, todavía sin encargado
alter table public.tournaments add column if not exists ref text;            -- el mismo nombre corto que usa la página (ej. "primera")
create unique index if not exists tournaments_ref on public.tournaments (league_id, ref) where ref is not null;
alter table public.tournament_teams add column if not exists base jsonb;     -- lo que ya llevaba en la tabla antes de usar la app
create table if not exists public.league_claims (
  league_id text primary key references public.leagues(id) on delete cascade,
  code_hash text not null, created_at timestamptz not null default now(),    -- solo la huella del código: ni leyendo la tabla se puede usar
  used_by uuid references auth.users(id) on delete set null, used_at timestamptz
);
create table if not exists public.file_teams (club_id text not null, team_id text not null, primary key (club_id, team_id));   -- equipos que viven en archivos del sitio
alter table public.league_claims enable row level security;
alter table public.file_teams enable row level security;
revoke all on public.league_claims, public.file_teams from anon, authenticated;

create or replace function public.code_key(p text) returns text language sql immutable as $$
  select encode(sha256(convert_to(upper(regexp_replace(coalesce(p, ''), '[^A-Za-z0-9]', '', 'g')), 'UTF8')), 'hex') $$;
revoke all on function public.code_key(text) from public, anon, authenticated;

-- Carga una liga desde el mismo archivo que usa la página (ligas/<liga>/liga.json). Solo la puede correr quien administra la base.
-- Se puede repetir: lo que la liga ya capturó en su panel no se toca. Devuelve el código del encargado mientras nadie lo haya usado.
create or replace function public.install_league(d jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare l text := d->>'id'; t jsonb; e jsonb; m jsonb; b jsonb; tid uuid; h uuid; a uuid; ko boolean; raw text; nm text; n int := 0;
begin
  if l is null or l !~ '^[a-z0-9][a-z0-9-]{1,59}$' or length(trim(coalesce(d->>'nombre', ''))) < 2 then raise exception 'Datos no válidos'; end if;
  insert into leagues (id, name, settings) values (l, left(trim(d->>'nombre'), 80), jsonb_build_object(
    'public', jsonb_build_object('enabled', true, 'names', 'full', 'details', true, 'chat', true, 'chat_daily', 100, 'tz', coalesce(d->>'zona', 'America/Tijuana')),
    'brand', jsonb_build_object('color', lower(coalesce(d->>'color', '#c8102e'))))) on conflict (id) do nothing;
  if not exists (select 1 from subscriptions where subject_type = 'league' and subject_id = l and status = 'active') then
    insert into subscriptions (subject_type, subject_id, plan_id, source) values ('league', l, 'league-plus', 'manual'); end if;
  insert into league_contracts (league_id, pro_slots) values (l, 500) on conflict (league_id) do nothing;   -- todos los equipos aprobados tienen todas las funciones
  -- El último creado sale primero: se cargan al revés para conservar el orden de la página.
  for t in select x from jsonb_array_elements(coalesce(d->'torneos', '[]')) with ordinality as z(x, o) order by o desc loop
    if exists (select 1 from tournaments where league_id = l and ref = t->>'id') then continue; end if;
    n := n + 1;
    insert into tournaments (league_id, ref, name, season, modality, status, format, created_at)
      values (l, t->>'id', left(t->>'nombre', 80), left(coalesce(t->>'temporada', d->>'temporada'), 40), coalesce((t->>'modalidad')::int, 11), 'published', coalesce(t->>'formato', 'league'), clock_timestamp()) returning id into tid;
    for e in select x from jsonb_array_elements(coalesce(t->'equipos', '[]')) x loop
      nm := case when jsonb_typeof(e) = 'string' then e #>> '{}' else e->>'nombre' end;
      select x into b from jsonb_array_elements(coalesce(t->'tabla'->'filas', '[]')) x where x->>'equipo' = nm and x->>'pj' is not null limit 1;
      insert into tournament_teams (tournament_id, league_id, name, base) values (tid, l, left(nm, 60),
        nullif(case when b is null then '{}' else jsonb_build_object('pj', b->'pj', 'g', b->'g', 'e', b->'e', 'p', b->'p', 'gf', b->'gf', 'gc', b->'gc', 'pts', b->'pts') end
          -- los goles que la liga ya había publicado: lo que se capture se suma encima, igual que en la tabla
          || coalesce((select jsonb_build_object('goleo', jsonb_agg(jsonb_build_object('player', left(z->>'jugador', 80), 'goals', (z->>'goles')::int))) from jsonb_array_elements(coalesce(t->'goleo', '[]')) z where z->>'equipo' = nm having count(*) > 0), '{}'), '{}'));
    end loop;
    for m in select x from jsonb_array_elements(coalesce(t->'partidos', '[]')) x where coalesce((x->>'aparte')::boolean, false) = false loop
      select id into h from tournament_teams where tournament_id = tid and name = m->>'local'; select id into a from tournament_teams where tournament_id = tid and name = m->>'visita';
      if h is null or a is null then raise exception 'El partido % - % tiene un equipo que no está en la lista de "%"', m->>'local', m->>'visita', t->>'nombre'; end if;
      ko := coalesce(t->>'formato', 'league') = 'knockout' or m->>'ronda' is not null;
      insert into league_matches (tournament_id, league_id, round, starts_at, venue, home_id, away_id, status, home_goals, away_goals, home_pens, away_pens, notes, stage, ko_round, ko_slot)
        values (tid, l, left(m->>'jornada', 20), (m->>'fecha')::timestamptz, left(m->>'sede', 40), h, a, case when m->>'gl' is not null then 'played' else coalesce(m->>'estado', 'scheduled') end,
          (m->>'gl')::int, (m->>'gv')::int, (m->>'pl')::int, (m->>'pv')::int,
          nullif(concat_ws(' · ', case when m->>'fecha' is null then m->>'cuando' end, 'Global de la ida: ' || (m->>'global')), ''),
          case when ko then 'knockout' else 'league' end, case when ko then coalesce((m->>'ronda')::int, 1) end, case when ko then (m->>'llave')::int end);
    end loop;
  end loop;
  if exists (select 1 from league_admins where league_id = l and role = 'owner' and status = 'active') then return 'La liga ya tiene encargado (torneos nuevos: ' || n || ')'; end if;
  raw := upper(substr(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 1, 12)); raw := substr(raw, 1, 4) || '-' || substr(raw, 5, 4) || '-' || substr(raw, 9, 4);
  insert into league_claims (league_id, code_hash) values (l, code_key(raw)) on conflict (league_id) do update set code_hash = excluded.code_hash, created_at = now(), used_by = null, used_at = null;
  return raw;
end $$;
revoke all on function public.install_league(jsonb) from public, anon, authenticated;

-- El mismo campo «Código de administrador» sirve para los dos códigos: el del encargado (una sola vez) y las invitaciones que él crea.
create or replace function public.accept_admin_invite(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare inv admin_invites; cl league_claims; cid text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')); lim int; n int; cur league_admins;
begin
  if auth.uid() is null then raise exception 'Inicia sesión primero'; end if;
  if (select count(*) from invite_attempts where user_id = auth.uid() and at > now() - interval '1 hour') >= 8 then return jsonb_build_object('error', 'throttled'); end if;
  select * into cl from league_claims where code_hash = code_key(cid) and used_at is null for update;
  if cl.league_id is not null and not exists (select 1 from league_admins where league_id = cl.league_id and role = 'owner' and status = 'active') then
    insert into league_admins (league_id, user_id, role, perms, status) values (cl.league_id, auth.uid(), 'owner', array['*'], 'active')
      on conflict (league_id, user_id) do update set role = 'owner', perms = array['*'], status = 'active';
    update leagues set owner = auth.uid() where id = cl.league_id;
    update league_claims set used_by = auth.uid(), used_at = now() where league_id = cl.league_id;
    perform log_action(cl.league_id, 'league.claim', jsonb_build_object('user', auth.uid()));
    return jsonb_build_object('ok', true, 'league', (select name from leagues where id = cl.league_id), 'league_id', cl.league_id);
  end if;
  select * into inv from admin_invites i where i.code = substr(cid, 1, 4) || '-' || substr(cid, 5, 4) || '-' || substr(cid, 9, 4) and i.active and i.used_by is null and i.expires_at > now() for update;
  if inv.code is null then insert into invite_attempts (user_id) values (auth.uid()); return jsonb_build_object('error', 'invalid'); end if;
  select * into cur from league_admins where league_id = inv.league_id and user_id = auth.uid();
  if cur.user_id is not null and cur.status = 'active' then return jsonb_build_object('error', 'already'); end if;
  lim := (entitlement('league', inv.league_id)->'limits'->>'admins')::int;
  select count(*) into n from league_admins where league_id = inv.league_id and status = 'active';
  if lim is not null and n >= lim then return jsonb_build_object('error', 'limit'); end if;
  insert into league_admins (league_id, user_id, role, perms, status) values (inv.league_id, auth.uid(), 'admin', inv.perms, 'active')
    on conflict (league_id, user_id) do update set status = 'active', perms = excluded.perms, role = 'admin';
  update admin_invites set used_by = auth.uid(), used_at = now(), active = false where code = inv.code;
  perform log_action(inv.league_id, 'admin.join', jsonb_build_object('user', auth.uid(), 'perms', inv.perms));
  return jsonb_build_object('ok', true, 'league', (select name from leagues where id = inv.league_id), 'league_id', inv.league_id);
end $$;

-- En una base que ya trae su liga cargada, nadie abre ligas por su cuenta.
create or replace function public.solo_su_liga() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and exists (select 1 from league_claims) then raise exception 'Sin permiso'; end if;
  return new;
end $$;
drop trigger if exists solo_su_liga on public.leagues;
create trigger solo_su_liga before insert on public.leagues for each row execute function public.solo_su_liga();

-- Entrar a un equipo. El equipo tiene que existir (antes se podía apartar el nombre de uno que aún no se creaba y quedar como su administrador).
-- En los equipos creados en la app el administrador es quien lo creó: los demás siempre esperan su aprobación.
create or replace function public.join_team(c text, t text, pid text, nm text) returns text
language plpgsql security definer set search_path = public as $$
declare de_app boolean; primero boolean; s text;
begin
  if auth.uid() is null then raise exception 'Inicia sesión primero'; end if;
  if nm is null or length(trim(nm)) < 2 then raise exception 'Escribe tu nombre'; end if;
  de_app := exists (select 1 from team_docs where club_id = c and team_id = t);
  if not de_app and not exists (select 1 from file_teams where club_id = c and team_id = t) then raise exception 'Equipo no encontrado'; end if;
  if de_app and nullif(pid, '') is not null and not exists (select 1 from team_docs d, jsonb_array_elements(d.data->'roster') e where d.club_id = c and d.team_id = t and e->>'player' = pid and e->>'status' is distinct from 'congelado')
    then raise exception 'Jugador no encontrado'; end if;
  primero := not de_app and not exists (select 1 from members where club_id = c and team_id = t and role = 'admin' and status = 'approved');
  insert into members (club_id, team_id, user_id, player_id, display_name, role, status)
  values (c, t, auth.uid(), nullif(pid, ''), left(trim(nm), 60), case when primero then 'admin' else 'player' end, case when primero then 'approved' else 'pending' end)
  on conflict (club_id, team_id, user_id) do update
    set player_id = excluded.player_id, display_name = excluded.display_name
    where members.status = 'pending';
  select status into s from members where club_id = c and team_id = t and user_id = auth.uid();
  return s;
end $$;

-- Alineación: la arma el administrador del equipo y la ven sus jugadores aprobados (los rivales no).
create or replace function public.set_lineup(c text, t text, lu jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin(c, t) then raise exception 'Sin permiso'; end if;
  if lu is null or jsonb_typeof(lu) <> 'object' or length(lu::text) > 3000 or coalesce(lu->>'form', '') !~ '^[0-9](-[0-9]){1,4}$'
     or jsonb_typeof(lu->'slots') is distinct from 'array' or jsonb_array_length(lu->'slots') > 11 or jsonb_typeof(lu->'pos') is distinct from 'array' or jsonb_array_length(lu->'pos') > 11 then raise exception 'Datos no válidos'; end if;
  if exists (select 1 from jsonb_array_elements(lu->'slots') x where jsonb_typeof(x) not in ('string', 'null') or length(x #>> '{}') > 20)
     or exists (select 1 from jsonb_array_elements(lu->'pos') x where jsonb_typeof(x) <> 'null' and (jsonb_typeof(x->'x') is distinct from 'number' or jsonb_typeof(x->'y') is distinct from 'number')) then raise exception 'Datos no válidos'; end if;
  update team_docs set data = jsonb_set(data, '{lineup}', jsonb_build_object('form', lu->'form', 'slots', lu->'slots', 'pos', lu->'pos', 'updated', now())) where club_id = c and team_id = t;
  if not found then raise exception 'Equipo no encontrado'; end if;
end $$;
create or replace function public.team_doc(c text, t text) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when is_member(c, t) or is_admin(c, t) then data when finance_public(c, t) then data - 'lineup' else data - 'finance' - 'lineup' end
  from team_docs where club_id = c and team_id = t $$;

-- Altas de cuentas desde la app (función "alta"): tope por conexión para que nadie cree cuentas en masa.
create or replace function public.signup_take(ip text) returns boolean
language sql security definer set search_path = public as $$
  select rate_ok('alta', encode(sha256(convert_to((select salt from app_secret where id = 1) || coalesce(nullif(ip, ''), 'sin-ip'), 'UTF8')), 'hex'), 100, 3600) $$;   -- la IP tampoco se guarda aquí, solo su huella
revoke all on function public.signup_take(text) from public, anon, authenticated;
do $$ begin if exists (select 1 from pg_roles where rolname = 'service_role') then grant execute on function public.signup_take(text) to service_role; end if; end $$;

-- «Olvidé mi contraseña» (función "recupera"): un código de 6 números por cuenta, guardado como huella. Dura 15 minutos, sirve una vez y se quema a los 5 intentos.
-- Topes: por correo 3 cada 15 minutos y 8 al día; por conexión 20 por hora; entre todos 400 al día (Gmail gratis deja unos 500). Solo lo usa el servidor.
create table if not exists public.recover_codes (user_id uuid primary key, hash text not null, expires timestamptz not null, tries int not null default 0, used_at timestamptz);
alter table public.recover_codes enable row level security;
revoke all on public.recover_codes from public, anon, authenticated;
create or replace function public.recover_key(t text) returns text
language sql stable security definer set search_path = public as $$ select encode(sha256(convert_to((select salt from app_secret where id = 1) || coalesce(nullif(t, ''), '-'), 'UTF8')), 'hex') $$;
create or replace function public.recover_start(ip text, mail text, l text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m text := lower(trim(mail)); u uuid; c text; b bytea := uuid_send(gen_random_uuid());
begin
  if not rate_ok('recupera-ip', recover_key(ip), 20, 3600) or not rate_ok('recupera-15', recover_key(m), 3, 900) or not rate_ok('recupera-dia', recover_key(m), 8, 86400) then return '{"limit": true}'; end if;
  select id into u from auth.users where lower(email) = m limit 1;
  if u is null then return '{}'; end if;
  if not rate_ok('recupera-todos', '-', 400, 86400) then return '{"limit": true}'; end if;
  -- 40 bits al azar (los que gen_random_uuid no fija) repartidos entre un millón
  c := lpad(((get_byte(b, 0)::bigint * 4294967296 + get_byte(b, 1)::bigint * 16777216 + get_byte(b, 2) * 65536 + get_byte(b, 3) * 256 + get_byte(b, 4)) % 1000000)::text, 6, '0');
  insert into recover_codes as r (user_id, hash, expires) values (u, recover_key(u || c), now() + interval '15 minutes')
    on conflict (user_id) do update set hash = excluded.hash, expires = excluded.expires, tries = 0, used_at = null;
  return jsonb_build_object('code', c, 'league', (select name from leagues where id = l));
end $$;
create or replace function public.recover_finish(ip text, mail text, code text) returns text
language plpgsql security definer set search_path = public as $$
declare u uuid; r recover_codes;
begin
  if not rate_ok('recupera-usa', recover_key(ip), 40, 3600) then return 'limit'; end if;
  select id into u from auth.users where lower(email) = lower(trim(mail)) limit 1;
  if u is null then return null; end if;
  update recover_codes set tries = tries + 1 where user_id = u and used_at is null and expires > now() and tries < 5 returning * into r;
  if r.user_id is null or r.hash is distinct from recover_key(u || code) then return null; end if;
  update recover_codes set used_at = now() where user_id = u;
  return u::text;
end $$;
revoke all on function public.recover_key(text), public.recover_start(text, text, text), public.recover_finish(text, text, text) from public, anon, authenticated;
do $$ begin if exists (select 1 from pg_roles where rolname = 'service_role') then grant execute on function public.recover_start(text, text, text), public.recover_finish(text, text, text) to service_role; end if; end $$;

-- =====================================================================================================
-- Lo agregado por funciones (app/funciones). Cada parte se puede quitar sola.
-- =====================================================================================================
-- ---- Reglas que ajusta la liga en cada torneo ----
-- Ninguna viene puesta: lo que no está en conf no se aplica y no sale en la página. Mismas reglas de validez que app/league/conf.js.
create or replace function public.clean_conf(c jsonb) returns jsonb
language plpgsql immutable set search_path = public as $$
declare o jsonb := '{}'; k text; v text; x jsonb; ks jsonb := '[]'; n int;
begin
  if c is null or jsonb_typeof(c) <> 'object' or length(c::text) > 4000 then raise exception 'Datos no válidos'; end if;
  foreach k in array array['yellow_every','yellow_games','red_games','min_games','ko_teams','ko_legs','ko_final_legs'] loop
    v := nullif(c->>k, ''); continue when v is null;
    if v !~ '^[0-9]{1,3}$' then raise exception 'Datos no válidos'; end if; n := v::int;
    if n < 1 or n > (case when k = 'min_games' then 60 else 20 end) or (k = 'ko_teams' and n not in (2,4,8,16)) or (k in ('ko_legs','ko_final_legs') and n not in (1,2)) then raise exception 'Datos no válidos'; end if;
    o := o || jsonb_build_object(k, n);
  end loop;
  foreach k in array array['double_yellow','yellow_reset','manual_serve','ko_reseed','show_tb','show_costs','hide_sanctions','private'] loop
    continue when coalesce(c->k, 'null') = 'null';
    if jsonb_typeof(c->k) <> 'boolean' then raise exception 'Datos no válidos'; end if;
    if (c->>k)::boolean then o := o || jsonb_build_object(k, true); end if;
  end loop;
  if nullif(c->>'ko_tie', '') is not null then if c->>'ko_tie' not in ('pens','seed') then raise exception 'Datos no válidos'; end if; o := o || jsonb_build_object('ko_tie', c->>'ko_tie'); end if;
  if nullif(c->>'reg_close', '') is not null then
    begin o := o || jsonb_build_object('reg_close', to_char((c->>'reg_close')::date, 'YYYY-MM-DD')); exception when others then raise exception 'Datos no válidos'; end;
  end if;
  if coalesce(c->'costs', 'null') <> 'null' then
    if jsonb_typeof(c->'costs') <> 'array' or jsonb_array_length(c->'costs') > 8 then raise exception 'Datos no válidos'; end if;
    for x in select value from jsonb_array_elements(c->'costs') loop
      if jsonb_typeof(x) <> 'object' or length(trim(coalesce(x->>'c', ''))) not between 2 and 60 or x->>'c' ~ '[<>]' or jsonb_typeof(x->'a') is distinct from 'number' or (x->>'a')::numeric <= 0 or (x->>'a')::numeric > 100000 then raise exception 'Datos no válidos'; end if;
      ks := ks || jsonb_build_array(jsonb_build_object('c', trim(x->>'c'), 'a', round((x->>'a')::numeric, 2)));
    end loop;
    if jsonb_array_length(ks) > 0 then o := o || jsonb_build_object('costs', ks); end if;
  end if;
  -- 7. protestas
  v := nullif(c->>'protest_days', ''); if v is not null then if v !~ '^[0-9]{1,2}$' or v::int not between 1 and 30 then raise exception 'Datos no válidos'; end if; o := o || jsonb_build_object('protest_days', v::int); end if;
  -- 8. equipo que no se presenta
  v := nullif(c->>'noshow_goals', ''); if v is not null then if v !~ '^[0-9]{1,2}$' or v::int not between 1 and 20 then raise exception 'Datos no válidos'; end if; o := o || jsonb_build_object('noshow_goals', v::int); end if;
  if coalesce(c->'noshow_serve', 'null') <> 'null' then if jsonb_typeof(c->'noshow_serve') <> 'boolean' then raise exception 'Datos no válidos'; end if; if (c->>'noshow_serve')::boolean then o := o || '{"noshow_serve":true}'; end if; end if;
  if (o ? 'yellow_every') <> (o ? 'yellow_games') then raise exception 'Faltan datos de las amarillas'; end if;
  return o;
end $$;
-- Lo que puede ver cualquiera: sin lo que es del panel, y los costos solo si la liga quiso enseñarlos.
create or replace function public.public_conf(t tournaments) returns jsonb
language sql immutable set search_path = public as $$
  select (t.conf - array['manual_serve','hide_sanctions','private','show_costs','costs']) || case when coalesce((t.conf->>'show_costs')::boolean, false) and (coalesce(t.fee, 0) > 0 or t.conf ? 'costs') then jsonb_build_object('costs',
    (case when coalesce(t.fee, 0) > 0 then jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('c', 'Inscripción', 'a', t.fee, 'n', t.fee_note))) else '[]' end) || coalesce(t.conf->'costs', '[]')) else '{}' end $$;
create or replace function public.set_tournament_rules(l text, tid uuid, c jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare cur tournaments; n jsonb;
begin
  if not is_league_admin(l, 'tournaments') then raise exception 'Sin permiso'; end if;
  select * into cur from tournaments where id = tid and league_id = l for update;
  if cur.id is null then raise exception 'Torneo no encontrado'; end if;
  if cur.status = 'finished' then raise exception 'El torneo ya terminó'; end if;
  n := clean_conf(c);
  update tournaments set conf = n, updated_at = now() where id = tid;
  perform log_action(l, 'tournament.rules', jsonb_build_object('tournament', tid, 'before', cur.conf, 'after', n));
  perform sync_suspensions(tid);
end $$;
revoke all on function public.clean_conf(jsonb), public.public_conf(tournaments) from public, anon, authenticated;
grant execute on function public.set_tournament_rules(text,uuid,jsonb) to authenticated;
-- Un torneo privado solo lo ven sus equipos y la liga.
create or replace function public.tournament_public(t tournaments) returns boolean
language sql immutable as $$ select t.status in ('published','paused','finished') and not coalesce((t.conf->>'private')::boolean, false) $$;
revoke all on function public.tournament_public(tournaments) from public, anon, authenticated;

-- ---- 1. Sancionados ----
-- Qué tarjetas suspenden, según las reglas del torneo (igual que disparos en app/league/tarjetas.js).
create or replace function public.card_triggers(tid uuid) returns table (match_id uuid, team_id uuid, player_id uuid, player text, origin text, games int, total int)
language sql stable security definer set search_path = public as $$
  with c as (select (conf->>'yellow_every')::int as ye, (conf->>'yellow_games')::int as yg, (conf->>'red_games')::int as rg, coalesce((conf->>'double_yellow')::boolean, false) as dy, coalesce((conf->>'yellow_reset')::boolean, false) as yr from tournaments where id = tid),
  ev as (select e.match_id, e.team_id, e.player_id, min(e.player) as player, coalesce(e.player_id::text, e.team_id::text || '|' || norm_name(e.player)) as k, coalesce(m.starts_at, m.updated_at) as at, m.stage,
      coalesce(sum(e.n) filter (where e.kind = 'yellow'), 0)::int as y, coalesce(sum(e.n) filter (where e.kind = 'red'), 0)::int as r
    from match_events e join league_matches m on m.id = e.match_id where m.tournament_id = tid and m.status = 'played' and e.kind in ('yellow','red') group by 1, 2, 3, 5, 6, 7),
  s as (select ev.*, c.*, (dy and y >= 2) as doble, case when dy and y >= 2 then 0 else y end as suma from ev, c),
  a as (select s.*, sum(suma) over (partition by k, (yr and stage = 'knockout') order by at, match_id)::int as tot from s)
  select match_id, team_id, player_id, player, 'red', rg, 0 from a where rg is not null and (r > 0 or doble)
  union all select match_id, team_id, player_id, player, 'yellow', (tot / ye - (tot - suma) / ye) * yg, tot from a where ye is not null and yg is not null and tot / ye > (tot - suma) / ye $$;
-- Pone al día las suspensiones de un torneo: agrega las que tocan por tarjetas, quita las que ya no tienen tarjeta y cierra las cumplidas.
-- Lo que una persona decidió a mano (revocar, dar por cumplida o cambiar los partidos) se respeta.
create or replace function public.sync_suspensions(tid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare t tournaments; x record; s sanctions; ya boolean;
begin
  select * into t from tournaments where id = tid for update;
  if t.id is null or t.status = 'finished' then return; end if;
  for s in select * from sanctions where tournament_id = tid and origin is not null loop
    ya := exists (select 1 from card_triggers(tid) d where d.origin = s.origin and d.match_id = s.match_id and d.team_id = s.team_id and (d.player_id = s.player_id or norm_name(d.player) = norm_name(s.player)));
    if not ya and s.status = 'active' then update sanctions set status = 'revoked', auto_closed = true, updated_at = now() where id = s.id;
      perform log_action(t.league_id, 'sanction.status', jsonb_build_object('sanction', s.id, 'from', 'active', 'to', 'revoked', 'note', 'Ya no tiene esas tarjetas'));
    elsif ya and s.status = 'revoked' and s.auto_closed then update sanctions set status = 'active', auto_closed = false, updated_at = now() where id = s.id; end if;
  end loop;
  for x in select d.*, m.round from card_triggers(tid) d join league_matches m on m.id = d.match_id
      where not exists (select 1 from sanctions z where z.tournament_id = tid and z.origin = d.origin and z.match_id = d.match_id and z.team_id = d.team_id and (z.player_id = d.player_id or norm_name(z.player) = norm_name(d.player))) loop
    insert into sanctions (league_id, tournament_id, team_id, player_id, player, kind, reason, matches, origin, match_id, created_by) values (t.league_id, tid, x.team_id, x.player_id, x.player, 'suspension',
      case when x.origin = 'red' then 'Tarjeta roja' else 'Acumuló ' || x.total || case when x.total = 1 then ' amarilla' else ' amarillas' end end || coalesce(', ' || x.round, ''), least(99, x.games), x.origin, x.match_id, auth.uid()) returning * into s;
    if sanction_served(s) >= s.matches then delete from sanctions where id = s.id;                 -- ya la habría cumplido: no se llena la lista de historia vieja
    else perform log_action(t.league_id, 'sanction.auto', jsonb_build_object('sanction', s.id, 'player', s.player, 'reason', s.reason)); end if;
  end loop;
  if coalesce((t.conf->>'manual_serve')::boolean, false) then return; end if;
  for s in select * from sanctions where tournament_id = tid and matches is not null and kind in ('suspension','expulsion') and (status = 'active' or (status = 'served' and auto_closed)) loop
    ya := sanction_served(s) >= s.matches;
    if s.status = 'active' and ya then update sanctions set status = 'served', auto_closed = true, updated_at = now() where id = s.id;
      perform log_action(t.league_id, 'sanction.status', jsonb_build_object('sanction', s.id, 'from', 'active', 'to', 'served', 'note', 'Cumplió sus partidos'));
    elsif s.status = 'served' and not ya then update sanctions set status = 'active', auto_closed = false, updated_at = now() where id = s.id; end if;
  end loop;
end $$;
-- Lo público de los suspendidos: nombre, equipo y lo que falta. Nunca el motivo, la evidencia ni notas. nm: 'full' o 'initials'.
create or replace function public.public_sanctions(tid uuid, nm text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('player', case when nm = 'full' then s.player else nullif(short_name(s.player), '') end, 'team_id', s.team_id, 'until', s.ends_on, 'out', s.kind = 'expulsion',
      'left', case when s.matches is null then null when coalesce((t.conf->>'manual_serve')::boolean, false) then s.matches else greatest(0, s.matches - sanction_served(s)) end) order by tt.name, s.player), '[]')
  from sanctions s join tournaments t on t.id = s.tournament_id left join tournament_teams tt on tt.id = s.team_id
  where s.tournament_id = tid and s.status = 'active' and s.kind in ('suspension','expulsion') and (s.ends_on is null or s.ends_on >= league_today(s.league_id)) $$;
-- Partidos cumplidos de cada suspensión, para el panel.
create or replace function public.sanctions_served(l text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_league_admin(l, 'sanctions') then raise exception 'Sin permiso'; end if;
  return coalesce((select jsonb_object_agg(s.id, sanction_served(s)) from sanctions s where s.league_id = l and s.matches is not null and s.kind in ('suspension','expulsion')), '{}');
end $$;
revoke all on function public.card_triggers(uuid), public.sync_suspensions(uuid), public.public_sanctions(uuid,text) from public, anon, authenticated;
grant execute on function public.sanctions_served(text) to authenticated;

-- ---- 2. Reglamento y documentos ----
-- El texto vive en settings->'rulebook' y los archivos en un almacén público: es lo que la liga decide enseñar a todos.
create table if not exists public.league_docs (
  id uuid primary key default gen_random_uuid(),
  league_id text not null references public.leagues(id) on delete cascade,
  tournament_id uuid references public.tournaments(id) on delete cascade,
  title text not null check (length(title) between 2 and 80 and title !~ '[<>]'),
  path text not null unique check (path like league_id || '/%' and length(path) <= 200),
  mime text not null check (mime in ('application/pdf','image/jpeg','image/png','image/webp')),
  size int not null check (size between 1 and 10485760),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now());
drop trigger if exists public_cache_clear on public.league_docs;
create trigger public_cache_clear after insert or update or delete on public.league_docs for each row execute function public.public_cache_clear('league_id');
create index if not exists ldocs_liga on public.league_docs(league_id, created_at);
alter table public.league_docs enable row level security;                     -- sin políticas: todo pasa por las funciones de abajo
revoke all on public.league_docs from anon, authenticated;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('league-docs', 'league-docs', true, 10485760, array['application/pdf','image/jpeg','image/png','image/webp']) on conflict (id) do nothing;
create or replace function public.league_doc_can_write(p text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(p, '') ~ '^[a-z0-9-]{1,45}/[0-9a-f-]{36}[.](pdf|jpg|png|webp)$' and is_league_admin(split_part(p, '/', 1), 'settings') and league_feature(split_part(p, '/', 1), 'public_page') $$;
revoke all on function public.league_doc_can_write(text) from public, anon;
grant execute on function public.league_doc_can_write(text) to authenticated;
drop policy if exists ldocs_write on storage.objects;
create policy ldocs_write on storage.objects for insert with check (bucket_id = 'league-docs' and league_doc_can_write(name));
drop policy if exists ldocs_read on storage.objects;                          -- abrir uno es público por su dirección; hacer la lista, solo la liga
create policy ldocs_read on storage.objects for select using (bucket_id = 'league-docs' and league_doc_can_write(name));
drop policy if exists ldocs_delete on storage.objects;
create policy ldocs_delete on storage.objects for delete using (bucket_id = 'league-docs' and league_doc_can_write(name));
create or replace function public.doc_json(x league_docs) returns jsonb language sql immutable as $$
  select jsonb_build_object('id', x.id, 'title', x.title, 'path', x.path, 'mime', x.mime, 'size', x.size, 'tournament_id', x.tournament_id, 'created_at', x.created_at) $$;
create or replace function public.public_docs(l text) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(doc_json(x) order by x.created_at), '[]') from league_docs x left join tournaments t on t.id = x.tournament_id where x.league_id = l and (x.tournament_id is null or tournament_public(t)) $$;
create or replace function public.tournament_has_rules(t tournaments) returns boolean language sql stable security definer set search_path = public as $$
  select t.rules is not null or public_conf(t) <> '{}' or exists (select 1 from league_docs where tournament_id = t.id) $$;
revoke all on function public.doc_json(league_docs), public.public_docs(text), public.tournament_has_rules(tournaments) from public, anon, authenticated;
create or replace function public.league_rulebook(l text) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not is_league_admin(l, 'settings') then raise exception 'Sin permiso'; end if;
  return jsonb_build_object('text', coalesce((select settings->'rulebook'->>'text' from leagues where id = l), ''), 'at', (select settings->'rulebook'->>'at' from leagues where id = l),
    'docs', coalesce((select jsonb_agg(doc_json(x) order by x.created_at) from league_docs x where x.league_id = l), '[]'));
end $$;
create or replace function public.set_league_rulebook(l text, t text) returns void language plpgsql security definer set search_path = public as $$
declare x text := trim(coalesce(t, ''));
begin
  if not is_league_admin(l, 'settings') then raise exception 'Sin permiso'; end if;
  if length(x) > 40000 then raise exception 'El reglamento es demasiado largo'; end if;
  update leagues set settings = case when x = '' then coalesce(settings, '{}') - 'rulebook' else jsonb_set(coalesce(settings, '{}'), '{rulebook}', jsonb_build_object('text', x, 'at', now())) end where id = l;
  perform log_action(l, 'rulebook.save', jsonb_build_object('chars', length(x)));
end $$;
create or replace function public.add_league_doc(l text, d jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare i uuid; n text := trim(coalesce(d->>'title', '')); tt uuid := nullif(d->>'tournament', '')::uuid;
begin
  if not is_league_admin(l, 'settings') then raise exception 'Sin permiso'; end if;
  if not league_doc_can_write(d->>'path') or split_part(d->>'path', '/', 1) <> l then raise exception 'Datos no válidos'; end if;
  if length(n) not between 2 and 80 or n ~ '[<>]' then raise exception 'Ponle un nombre al documento'; end if;
  perform 1 from leagues where id = l for update;
  if (select count(*) from league_docs where league_id = l) >= 30 then raise exception 'Ya están los 30 documentos que caben'; end if;
  if tt is not null and not exists (select 1 from tournaments where id = tt and league_id = l) then raise exception 'Torneo no encontrado'; end if;
  insert into league_docs (league_id, tournament_id, title, path, mime, size, created_by) values (l, tt, n, d->>'path', d->>'mime', (d->>'size')::int, auth.uid()) returning id into i;
  perform log_action(l, 'doc.add', jsonb_build_object('doc', i, 'title', n)); return i;
end $$;
create or replace function public.remove_league_doc(l text, doc uuid) returns text language plpgsql security definer set search_path = public as $$
declare x league_docs;
begin
  if not is_league_admin(l, 'settings') then raise exception 'Sin permiso'; end if;
  delete from league_docs where id = doc and league_id = l returning * into x;
  if x.id is null then raise exception 'Documento no encontrado'; end if;
  perform log_action(l, 'doc.remove', jsonb_build_object('doc', doc, 'title', x.title)); return x.path;
end $$;
grant execute on function public.league_rulebook(text), public.set_league_rulebook(text,text), public.add_league_doc(text,jsonb), public.remove_league_doc(text,uuid) to authenticated;

-- ---- 3. Liguilla ----
-- Torneo de liga con liguilla: fase, ida o vuelta y lugar en la tabla de cada equipo. Mismas reglas que app/league/liguilla.js.
alter table public.league_matches add column if not exists ko_leg smallint check (ko_leg in (1, 2));
alter table public.league_matches add column if not exists home_seed smallint check (home_seed between 1 and 64);
alter table public.league_matches add column if not exists away_seed smallint check (away_seed between 1 and 64);
do $$ begin      -- la ida y la vuelta comparten llave
  if not exists (select 1 from pg_indexes where indexname = 'lm_ko_slot' and indexdef like '%ko_leg%') then
    drop index if exists public.lm_ko_slot; create unique index lm_ko_slot on public.league_matches (tournament_id, ko_round, ko_slot, coalesce(ko_leg, 0)) where stage = 'knockout' and status <> 'canceled';
  end if;
end $$;
-- 1 dieciseisavos, 2 octavos, 3 cuartos, 4 semifinal, 5 tercer lugar, 6 final, 0 consolación; null: jornada normal.
create or replace function public.ko_phase(r text) returns int language sql immutable as $$
  select case when x ~ 'consolaci' then 0 when x ~ 'dieciseisavos|16avos' then 1 when x ~ 'octavos|8vos' then 2 when x ~ 'cuartos|4tos' then 3 when x ~ 'semi' then 4
              when x ~ 'tercer|3er|bronce' then 5 when x ~ 'final' then 6 when x ~ 'liguilla' then 0 end from (select lower(coalesce(r, '')) as x) y $$;
create or replace function public.ko_shape(m jsonb) returns jsonb language plpgsql immutable as $$
declare f int := ko_phase(m->>'round'); sl int := nullif(m->>'ko_slot', '')::int; lg int := nullif(m->>'ko_leg', '')::int; hs int := nullif(m->>'home_seed', '')::int; sa int := nullif(m->>'away_seed', '')::int;
begin
  if sl not between 1 and 32 or lg not in (1, 2) or hs not between 1 and 64 or sa not between 1 and 64 then raise exception 'Datos no válidos'; end if;
  return jsonb_build_object('stage', 'knockout', 'ko_round', nullif(f, 0), 'ko_slot', case when f > 0 then sl end,
    'ko_leg', case when f > 0 then coalesce(lg, case when m->>'round' ~* '\mida\M' then 1 when m->>'round' ~* 'vuelta' then 2 end) end, 'home_seed', hs, 'away_seed', sa);
end $$;
-- Quién pasa en el cruce de este partido: global, luego penales y, si la liga así lo puso, el mejor de la tabla. null si todavía no se sabe.
create or replace function public.ko_tie_winner(c league_matches) returns uuid language plpgsql stable security definer set search_path = public as $$
declare a uuid := c.home_id; b uuid := c.away_id; ga int; gb int; pend int; n int; solo_ida boolean; pa int; pb int; sa int; sb int;
begin
  if c.ko_round is null then return null; end if;
  select sum(case when home_id = a then home_goals else away_goals end), sum(case when home_id = a then away_goals else home_goals end), count(*) filter (where status <> 'played'), count(*), bool_and(ko_leg is not distinct from 1),
      max(case when home_id = a then home_seed else away_seed end), max(case when home_id = a then away_seed else home_seed end) into ga, gb, pend, n, solo_ida, sa, sb
    from league_matches x where x.tournament_id = c.tournament_id and x.stage = 'knockout' and x.ko_round = c.ko_round and x.status <> 'canceled' and ((x.home_id = a and x.away_id = b) or (x.home_id = b and x.away_id = a));
  if n = 0 or pend > 0 or (n = 1 and solo_ida) then return null; end if;
  if ga <> gb then return case when ga > gb then a else b end; end if;
  select case when home_id = a then home_pens else away_pens end, case when home_id = a then away_pens else home_pens end into pa, pb
    from league_matches x where x.tournament_id = c.tournament_id and x.stage = 'knockout' and x.ko_round = c.ko_round and x.status = 'played' and x.home_pens <> x.away_pens and ((x.home_id = a and x.away_id = b) or (x.home_id = b and x.away_id = a))
    order by x.ko_leg desc nulls last, x.starts_at desc nulls last limit 1;
  if pa is not null then return case when pa > pb then a else b end; end if;
  if (select conf->>'ko_tie' from tournaments where id = c.tournament_id) = 'seed' and sa is not null and sb is not null then return case when sa < sb then a else b end; end if;
  return null;
end $$;
-- Con este marcador, ¿van penales? 'no', 'si' (hacen falta) u 'opcional' (no se sabe si falta la vuelta).
create or replace function public.ko_decide(c league_matches, hg int, ag int) returns text language plpgsql stable security definer set search_path = public as $$
declare g int; pend int; n int; luego boolean; sh int; sa int;
begin
  if c.ko_round is null then return case when hg = ag then 'opcional' else 'no' end; end if;
  select coalesce(sum(case when home_id = c.home_id then home_goals - away_goals else away_goals - home_goals end), 0) + hg - ag, count(*) filter (where status <> 'played'), count(*), coalesce(bool_or(x.starts_at > c.starts_at), false),
      max(case when home_id = c.home_id then home_seed else away_seed end), max(case when home_id = c.home_id then away_seed else home_seed end) into g, pend, n, luego, sh, sa
    from league_matches x where x.id <> c.id and x.tournament_id = c.tournament_id and x.stage = 'knockout' and x.ko_round = c.ko_round and x.status <> 'canceled' and ((x.home_id = c.home_id and x.away_id = c.away_id) or (x.home_id = c.away_id and x.away_id = c.home_id));
  if pend > 0 or c.ko_leg = 1 or (c.ko_leg is null and luego) or g <> 0 then return 'no'; end if;
  if (select conf->>'ko_tie' from tournaments where id = c.tournament_id) = 'seed' and coalesce(c.home_seed, sh) is not null and coalesce(c.away_seed, sa) is not null then return 'no'; end if;
  return case when n > 0 or c.ko_leg = 2 then 'si' else 'opcional' end;
end $$;
create or replace function public.ko_later(c league_matches) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from league_matches x where x.tournament_id = c.tournament_id and x.stage = 'knockout' and x.ko_round > c.ko_round and x.status <> 'canceled' and (x.home_id in (c.home_id, c.away_id) or x.away_id in (c.home_id, c.away_id))) $$;
-- Partidos que lleva cada jugador en la fase regular, para saber quién junta el mínimo de la liguilla.
create or replace function public.tournament_games(l text, tid uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not (is_league_admin(l, 'results') or is_league_admin(l, 'tournaments')) then raise exception 'Sin permiso'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('team_id', r.team_id, 'player_id', r.player_id, 'name', p.name, 'n', (select count(*) from match_players mp join league_matches m on m.id = mp.match_id where mp.player_id = r.player_id and m.tournament_id = tid and m.stage <> 'knockout')) order by p.name)
    from player_registrations r join league_players p on p.id = r.player_id where r.league_id = l and r.tournament_id = tid and r.status = 'active'), '[]');
end $$;
revoke all on function public.ko_tie_winner(league_matches), public.ko_decide(league_matches,int,int), public.ko_later(league_matches), public.ko_shape(jsonb), public.ko_phase(text) from public, anon, authenticated;
grant execute on function public.tournament_games(text,uuid) to authenticated;
-- Los partidos que entran sin pasar por el panel (al cargar una liga) traen su propio número de ronda: aquí se acomoda la fase y si es ida o vuelta, para que el global los junte.
create or replace function public.lm_ko_fase() returns trigger language plpgsql as $$
begin
  if new.stage = 'knockout' and new.ko_leg is null and ko_phase(new.round) is not null and (select format from tournaments where id = new.tournament_id) = 'league' then
    new.ko_round := nullif(ko_phase(new.round), 0); new.ko_leg := case when new.ko_round is null then null when new.round ~* '\mida\M' then 1 when new.round ~* 'vuelta' then 2 end;
  end if;
  return new;
end $$;
revoke all on function public.lm_ko_fase() from public, anon, authenticated;
drop trigger if exists lm_ko_fase on public.league_matches;
create trigger lm_ko_fase before insert on public.league_matches for each row execute function public.lm_ko_fase();
do $$ begin      -- partidos de liguilla que ya estuvieran capturados como jornada normal
  if not exists (select 1 from public.schema_migrations where id = '2026-12-liguilla') then
    update public.league_matches m set stage = 'knockout', ko_round = nullif(ko_phase(m.round), 0), ko_leg = case when ko_phase(m.round) > 0 then case when m.round ~* '\mida\M' then 1 when m.round ~* 'vuelta' then 2 end end
      from public.tournaments t where t.id = m.tournament_id and t.format = 'league' and t.status <> 'finished' and (m.stage = 'league' or m.ko_leg is null) and ko_phase(m.round) is not null;
    insert into public.schema_migrations (id) values ('2026-12-liguilla');
  end if;
end $$;

-- ---- 4. Lo oficial en el panel del equipo ----
-- El equipo vinculado ve sus partidos y sus suspendidos (sin el motivo escrito ni la evidencia); lo que debe a la liga, solo quien lo administra. Nunca lo de otro equipo.
create or replace function public.team_official(c text, t text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare ad boolean := is_admin(c, t);
begin
  if not is_member(c, t) then raise exception 'Sin permiso'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'tournament', jsonb_build_object('id', tn.id, 'name', tn.name, 'season', tn.season, 'status', tn.status, 'conf', public_conf(tn), 'rules', tn.rules, 'open', tournament_public(tn) and (public_settings(tn.league_id)->>'enabled')::boolean, 'created_at', tn.created_at),
      'league', jsonb_build_object('id', lg.id, 'name', lg.name), 'team', jsonb_build_object('id', tt.id, 'name', tt.name, 'status', tt.status),
      'matches', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'round', m.round, 'starts_at', m.starts_at, 'venue', m.venue, 'status', m.status, 'stage', m.stage, 'home', m.home_id = tt.id, 'rival', rv.name,
            'gf', case when m.home_id = tt.id then m.home_goals else m.away_goals end, 'gc', case when m.home_id = tt.id then m.away_goals else m.home_goals end,
            'pf', case when m.home_id = tt.id then m.home_pens else m.away_pens end, 'pc', case when m.home_id = tt.id then m.away_pens else m.home_pens end) order by m.starts_at nulls last)
          from league_matches m join tournament_teams rv on rv.id = case when m.home_id = tt.id then m.away_id else m.home_id end where m.tournament_id = tn.id and tt.id in (m.home_id, m.away_id)), '[]'),
      'sanctions', coalesce((select jsonb_agg(jsonb_build_object('player', s.player, 'kind', s.kind, 'origin', s.origin, 'until', s.ends_on, 'points', s.points,
            'left', case when s.matches is null then null when coalesce((tn.conf->>'manual_serve')::boolean, false) then s.matches else greatest(0, s.matches - sanction_served(s)) end) order by s.player)
          from sanctions s where s.team_id = tt.id and s.status = 'active' and s.kind in ('suspension','expulsion','puntos') and (s.ends_on is null or s.ends_on >= league_today(s.league_id))), '[]'),
      'charges', case when ad then coalesce((select jsonb_agg(jsonb_build_object('concept', x.concept, 'amount', x.amount, 'due_on', x.due_on, 'created_at', x.created_at) order by x.created_at) from league_charges x where x.team_id = tt.id and x.status = 'active'), '[]') end,
      'payments', case when ad then coalesce((select jsonb_agg(jsonb_build_object('concept', x.concept, 'amount', x.amount, 'paid_on', x.paid_on) order by x.paid_on) from league_movements x where x.team_id = tt.id and x.kind = 'payment' and x.status = 'active'), '[]') end,
      'balance', case when ad then coalesce((select sum(amount) from league_charges where team_id = tt.id and status = 'active'), 0) - coalesce((select sum(amount) from league_movements where team_id = tt.id and kind = 'payment' and status = 'active'), 0) end)
      order by tn.status = 'finished', tn.created_at desc)
    from tournament_teams tt join league_teams lt on lt.id = tt.link_id and lt.club_id = c and lt.team_id = t and lt.status = 'approved'
    join tournaments tn on tn.id = tt.tournament_id and tn.status <> 'draft' join leagues lg on lg.id = tt.league_id), '[]');
end $$;
grant execute on function public.team_official(text,text) to authenticated;

-- ---- 5. Solicitudes de inscripción ----
-- Un equipo pide inscribirse desde la página, sin cuenta. Solo lo indispensable: equipo, quién llama y a qué teléfono. Solo lo ve la liga.
create table if not exists public.team_requests (
  id uuid primary key default gen_random_uuid(),
  league_id text not null references public.leagues(id) on delete cascade,
  team_name text not null check (length(team_name) between 2 and 60),
  wants text check (wants is null or length(wants) <= 80),
  contact_name text not null check (length(contact_name) between 3 and 80),
  phone text not null check (phone ~ '^[0-9]{10,15}$'),
  note text check (note is null or length(note) <= 300),
  status text not null default 'new' check (status in ('new','accepted','rejected')),
  team_id uuid references public.tournament_teams(id) on delete set null,
  consent jsonb,
  decided_by uuid references auth.users(id) on delete set null, decided_at timestamptz,
  created_at timestamptz not null default now());
create index if not exists treq_liga on public.team_requests (league_id, status, created_at desc);
alter table public.team_requests enable row level security;                  -- sin políticas: todo pasa por las funciones de abajo
revoke all on public.team_requests from anon, authenticated;
-- Lo que ve la página: null si no están abiertas, si ya pasó la fecha o si la liga no ha publicado su aviso de privacidad.
create or replace function public.signup_public(lg leagues) returns jsonb language sql stable security definer set search_path = public as $$
  select case when coalesce((lg.settings->'signup'->>'open')::boolean, false) and coalesce(trim(lg.settings->'privacy'->>'notice'), '') <> '' and coalesce((lg.settings->'signup'->>'until')::date >= league_today(lg.id), true)
    then jsonb_build_object('note', lg.settings->'signup'->>'note', 'until', lg.settings->'signup'->>'until', 'privacy', jsonb_build_object('notice', lg.settings->'privacy'->>'notice', 'contact', lg.settings->'privacy'->>'contact', 'version', (lg.settings->'privacy'->>'version')::int)) end $$;
revoke all on function public.signup_public(leagues) from public, anon, authenticated;
create or replace function public.request_team(l text, d jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare lg leagues; s jsonb; tn text := regexp_replace(trim(coalesce(d->>'team', '')), '\s+', ' ', 'g'); cn text := regexp_replace(trim(coalesce(d->>'name', '')), '\s+', ' ', 'g');
        ph text := regexp_replace(coalesce(d->>'phone', ''), '\D', '', 'g'); w text := nullif(left(regexp_replace(trim(coalesce(d->>'wants', '')), '\s+', ' ', 'g'), 80), ''); nt text := nullif(trim(coalesce(d->>'note', '')), ''); ya uuid;
begin
  if not rate_ok('team-request-try', client_key(), 30, 3600) then return jsonb_build_object('error', 'rate', 'message', 'Recibimos muchas solicitudes. Vuelve a intentar en una hora.'); end if;
  select * into lg from leagues where id = l; s := case when lg.id is not null and (public_settings(l)->>'enabled')::boolean and league_feature(l, 'public_page') then signup_public(lg) end;
  if s is null then return jsonb_build_object('error', 'cerrada', 'message', 'La liga no está recibiendo solicitudes en este momento.'); end if;
  if trim(coalesce(d->>'sitio', '')) <> '' then return jsonb_build_object('ok', true); end if;      -- campo escondido: solo lo llena un robot; se le contesta igual y no se guarda
  if not coalesce(d->>'secs', '') ~ '^[0-9]{1,7}$' or (d->>'secs')::int < 3 then return jsonb_build_object('error', 'datos', 'message', 'Revisa tus datos y vuelve a enviar.'); end if;
  if length(tn) not between 2 and 60 then return jsonb_build_object('error', 'datos', 'message', 'Escribe el nombre de tu equipo.'); end if;
  if length(cn) not between 3 and 80 then return jsonb_build_object('error', 'datos', 'message', 'Escribe tu nombre completo.'); end if;
  if ph !~ '^[0-9]{10,15}$' then return jsonb_build_object('error', 'datos', 'message', 'Escribe tu teléfono con lada, 10 dígitos.'); end if;
  if concat_ws(' ', tn, cn, w, nt) ~* '[<>]|https?:|www[.]' then return jsonb_build_object('error', 'datos', 'message', 'Escribe sin enlaces ni símbolos raros.'); end if;
  if length(nt) > 300 then return jsonb_build_object('error', 'datos', 'message', 'El mensaje es demasiado largo.'); end if;
  if coalesce(d->>'accept', '') <> 'true' then return jsonb_build_object('error', 'datos', 'message', 'Falta aceptar el aviso de privacidad.'); end if;
  if d->>'version' is distinct from s->'privacy'->>'version' then return jsonb_build_object('error', 'datos', 'message', 'El aviso de privacidad cambió. Vuelve a abrir la página y léelo de nuevo.'); end if;
  if not rate_ok('team-request', client_key(), 5, 3600) or not rate_ok('team-request-league', l, 60, 86400) then return jsonb_build_object('error', 'rate', 'message', 'Recibimos muchas solicitudes. Vuelve a intentar en una hora.'); end if;
  perform 1 from leagues where id = l for update;      -- dos toques seguidos no hacen dos solicitudes
  select id into ya from team_requests where league_id = l and status = 'new' and phone = ph and norm_name(team_name) = norm_name(tn) limit 1;
  if ya is not null then update team_requests set team_name = tn, wants = w, contact_name = cn, note = nt where id = ya;
  else insert into team_requests (league_id, team_name, wants, contact_name, phone, note, consent) values (l, tn, w, cn, ph, nt, jsonb_build_object('version', s->'privacy'->'version', 'at', now())); end if;
  return jsonb_build_object('ok', true);
end $$;
create or replace function public.team_requests_list(l text) returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not is_league_admin(l, 'teams') then raise exception 'Sin permiso'; end if;
  delete from team_requests where league_id = l and status = 'rejected' and decided_at < now() - interval '90 days';      -- no se guardan datos de quien no entró
  return (select jsonb_build_object('signup', jsonb_build_object('open', coalesce((settings->'signup'->>'open')::boolean, false), 'until', settings->'signup'->>'until', 'note', settings->'signup'->>'note'), 'notice', coalesce(trim(settings->'privacy'->>'notice'), '') <> '',
    'list', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'team_name', r.team_name, 'wants', r.wants, 'contact_name', r.contact_name, 'phone', r.phone, 'note', r.note, 'status', r.status, 'team_id', r.team_id, 'decided_at', r.decided_at, 'created_at', r.created_at) order by r.status <> 'new', r.created_at desc) from team_requests r where r.league_id = l), '[]')) from leagues where id = l);
end $$;
create or replace function public.set_signup(l text, s jsonb) returns void language plpgsql security definer set search_path = public as $$
declare o boolean := coalesce((s->>'open')::boolean, false); u date := nullif(s->>'until', '')::date; n text := nullif(trim(coalesce(s->>'note', '')), '');
begin
  if not is_league_admin(l, 'teams') then raise exception 'Sin permiso'; end if;
  if o and coalesce(trim((select settings->'privacy'->>'notice' from leagues where id = l)), '') = '' then raise exception 'Primero publica el aviso de privacidad'; end if;
  if length(n) > 400 or n ~ '[<>]' then raise exception 'Datos no válidos'; end if;
  update leagues set settings = jsonb_set(coalesce(settings, '{}'), '{signup}', jsonb_build_object('open', o, 'until', u, 'note', n)) where id = l;
  perform log_action(l, 'signup.save', jsonb_build_object('open', o, 'until', u));
end $$;
create or replace function public.decide_team_request(l text, rid uuid, yes boolean, tid uuid default null, charge boolean default false) returns uuid language plpgsql security definer set search_path = public as $$
declare r team_requests; tt uuid; f numeric;
begin
  if not is_league_admin(l, 'teams') then raise exception 'Sin permiso'; end if;
  select * into r from team_requests where id = rid and league_id = l for update;
  if r.id is null then raise exception 'Solicitud no encontrada'; end if;
  if r.status <> 'new' then raise exception 'Esa solicitud ya se contestó'; end if;
  if yes and tid is not null then
    tt := add_tournament_team(l, tid, r.team_name, null, left(r.contact_name || ', ' || r.phone, 120));      -- pide permiso de torneos y avisa si ya está inscrito
    if coalesce(charge, false) then select fee into f from tournaments where id = tid; perform create_charges(l, tid, 'Inscripción', f, null, tt); end if;
  end if;
  update team_requests set status = case when yes then 'accepted' else 'rejected' end, team_id = tt, decided_by = auth.uid(), decided_at = now() where id = rid;
  perform log_action(l, case when yes then 'signup.accept' else 'signup.reject' end, jsonb_build_object('team', r.team_name)); return tt;
end $$;
create or replace function public.delete_team_request(l text, rid uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_league_admin(l, 'teams') then raise exception 'Sin permiso'; end if;
  delete from team_requests where id = rid and league_id = l; if not found then raise exception 'Solicitud no encontrada'; end if;
  perform log_action(l, 'signup.delete', '{}');
end $$;
grant execute on function public.request_team(text,jsonb), public.team_requests_list(text), public.set_signup(text,jsonb), public.decide_team_request(text,uuid,boolean,uuid,boolean), public.delete_team_request(text,uuid) to authenticated;

-- ---- 6. Semáforo antes del partido ----
create or replace function public.next_match(tt uuid) returns league_matches language sql stable security definer set search_path = public as $$
  select * from league_matches where tt in (home_id, away_id) and status = 'scheduled' and (starts_at is null or starts_at > now() - interval '4 hours') order by starts_at nulls last limit 1 $$;
-- Si puede jugar y por qué. Una sola regla para la credencial (check_card) y para el semáforo. Igual que app/league/puede.js.
create or replace function public.player_status(r player_registrations, m league_matches) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare pl league_players; tt tournament_teams; tn tournaments; s jsonb; why jsonb := '[]'; ok text := 'yes'; mn int; n int; hay boolean;
begin
  select * into pl from league_players where id = r.player_id; select * into tt from tournament_teams where id = r.team_id; select * into tn from tournaments where id = r.tournament_id;
  s := player_suspension(r.league_id, pl.id);
  if r.status in ('removed','rejected') then ok := 'no'; why := why || '["baja"]'::jsonb; elsif r.status = 'pending' then ok := 'no'; why := why || '["pendiente"]'::jsonb; end if;
  if s is not null then ok := 'no'; why := why || '["suspendido"]'::jsonb; end if;
  if tt.status <> 'active' then ok := 'no'; why := why || '["retirado"]'::jsonb; end if;
  if tn.status = 'finished' then ok := 'no'; why := why || '["terminado"]'::jsonb; end if;
  -- Liguilla con mínimo de partidos: solo si la liga lo puso. Si en su equipo nadie marcó quién jugó, no se adivina.
  if m.stage = 'knockout' and tn.format = 'league' and tn.conf ? 'min_games' then
    mn := (tn.conf->>'min_games')::int;
    select count(*) filter (where p.player_id = pl.id), coalesce(bool_or(p.team_id = tt.id), false) into n, hay from match_players p join league_matches x on x.id = p.match_id where x.tournament_id = tn.id and x.stage <> 'knockout';
    if not hay then if ok = 'yes' then ok := 'check'; end if; why := why || '["sin_cuenta"]'::jsonb; elsif n < mn then ok := 'no'; why := why || '["minimo"]'::jsonb; end if;
  end if;
  if pl.photo_path is null then if ok = 'yes' then ok := 'check'; end if; why := why || '["sin_foto"]'::jsonb; end if;
  -- Una suspensión escrita con su nombre que nadie ha unido a un registro: mejor avisar.
  if s is null and exists (select 1 from sanctions x where x.league_id = r.league_id and x.player_id is null and x.status = 'active' and x.kind in ('suspension','expulsion') and (x.ends_on is null or x.ends_on >= league_today(r.league_id)) and norm_name(x.player) = pl.norm and (x.team_id is null or x.team_id = r.team_id)) then
    if ok = 'yes' then ok := 'check'; end if; why := why || '["por_unir"]'::jsonb; end if;
  return jsonb_build_object('can', ok, 'why', why, 'susp', s, 'games', n, 'min', mn);
end $$;
create or replace function public.team_status(tt uuid, m league_matches) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('name', p.name, 'number', r.number) || player_status(r, m) order by r.number nulls last, p.name), '[]') from player_registrations r join league_players p on p.id = r.player_id where r.team_id = tt and r.status in ('active','pending') $$;
-- Quien administra el equipo ve a los suyos, para su próximo partido. Nunca al rival.
create or replace function public.team_ready(c text, t text) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin(c, t) then raise exception 'Sin permiso'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('tournament_id', tn.id, 'match_id', m.id, 'players', team_status(tt.id, m)))
    from tournament_teams tt join league_teams lt on lt.id = tt.link_id and lt.club_id = c and lt.team_id = t and lt.status = 'approved' join tournaments tn on tn.id = tt.tournament_id and tn.status not in ('draft','finished')
    join lateral next_match(tt.id) m on m.id is not null), '[]');
end $$;
create or replace function public.match_ready(l text, mid uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare m league_matches;
begin
  if not (is_league_admin(l, 'gate') or is_league_admin(l, 'registration') or is_league_admin(l, 'results')) then raise exception 'Sin permiso'; end if;
  select * into m from league_matches where id = mid and league_id = l; if m.id is null then raise exception 'Partido no encontrado'; end if;
  return jsonb_build_array(jsonb_build_object('team_id', m.home_id, 'players', team_status(m.home_id, m)), jsonb_build_object('team_id', m.away_id, 'players', team_status(m.away_id, m)));
end $$;
revoke all on function public.next_match(uuid), public.player_status(player_registrations,league_matches), public.team_status(uuid,league_matches) from public, anon, authenticated;
grant execute on function public.team_ready(text,text), public.match_ready(text,uuid) to authenticated;

-- ---- 7. Resultado confirmado por los equipos ----
-- Quien administra el equipo confirma el marcador que capturó la liga o abre una protesta (disputes). Nada de esto cambia el marcador ni detiene la tabla.
alter table public.disputes add column if not exists by_team boolean not null default false;       -- la mandó el equipo desde su panel: él ve el estado y la resolución
alter table public.disputes add column if not exists reason text check (reason is null or reason in ('marcador','goles','jugador','otro'));
create table if not exists public.result_checks (
  match_id uuid not null references public.league_matches(id) on delete cascade, team_id uuid not null references public.tournament_teams(id) on delete cascade,
  league_id text not null references public.leagues(id) on delete cascade, home int not null, away int not null, home_pens int, away_pens int,      -- el marcador que confirmó: si la liga lo corrige, ya no vale
  created_by uuid references auth.users(id) on delete set null, created_at timestamptz not null default now(), primary key (match_id, team_id)
);
alter table public.result_checks enable row level security;                  -- sin políticas: todo pasa por las funciones de abajo
revoke all on public.result_checks from anon, authenticated;
create or replace function public.check_is_current(r result_checks, m league_matches) returns boolean language sql immutable as $$
  select r.home = m.home_goals and r.away = m.away_goals and r.home_pens is not distinct from m.home_pens and r.away_pens is not distinct from m.away_pens $$;
-- El equipo de este club en ese partido. Sin vínculo aprobado, o si no lo administra, no hay nada.
create or replace function public.my_side(c text, t text, mid uuid) returns tournament_teams language plpgsql stable security definer set search_path = public as $$
declare tt tournament_teams;
begin
  if not is_admin(c, t) then raise exception 'Sin permiso'; end if;
  select x.* into tt from league_matches m join tournament_teams x on x.id in (m.home_id, m.away_id) join league_teams lt on lt.id = x.link_id and lt.club_id = c and lt.team_id = t and lt.status = 'approved' where m.id = mid limit 1;
  if tt.id is null then raise exception 'Sin permiso'; end if; return tt;
end $$;
create or replace function public.team_dispute(m uuid, tt uuid) returns disputes language sql stable security definer set search_path = public as $$
  select * from disputes where match_id = m and team_id = tt and by_team and status <> 'withdrawn' order by created_at desc limit 1 $$;
create or replace function public.protest_open(m league_matches) returns boolean language sql stable security definer set search_path = public as $$
  select t.status <> 'finished' and (not t.conf ? 'protest_days' or now() < m.updated_at + make_interval(days => (t.conf->>'protest_days')::int)) from tournaments t where t.id = m.tournament_id $$;
create or replace function public.team_checks(c text, t text) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin(c, t) then raise exception 'Sin permiso'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('match_id', m.id, 'open', tn.status <> 'finished', 'state', case when r.match_id is not null then case when check_is_current(r, m) then 'ok' else 'old' end end,
      'can_protest', protest_open(m) and not (p.id is not null and (p.status in ('open','in_review') or p.resolved_at >= m.updated_at)),
      'protest', case when p.id is not null then jsonb_build_object('id', p.id, 'status', p.status, 'reason', p.reason, 'detail', p.detail, 'resolution', p.resolution, 'at', p.created_at) end))
    from tournament_teams tt join league_teams lt on lt.id = tt.link_id and lt.club_id = c and lt.team_id = t and lt.status = 'approved' join tournaments tn on tn.id = tt.tournament_id and tn.status <> 'draft'
    join league_matches m on m.tournament_id = tn.id and tt.id in (m.home_id, m.away_id) and m.status = 'played'
    left join result_checks r on r.match_id = m.id and r.team_id = tt.id left join lateral team_dispute(m.id, tt.id) p on true), '[]');
end $$;
create or replace function public.confirm_result(c text, t text, mid uuid, h int, a int) returns void language plpgsql security definer set search_path = public as $$
declare tt tournament_teams := my_side(c, t, mid); m league_matches;
begin
  select * into m from league_matches where id = mid for update;
  if m.status <> 'played' then raise exception 'Ese partido todavía no tiene resultado'; end if;
  if (select status from tournaments where id = m.tournament_id) = 'finished' then raise exception 'El torneo ya terminó'; end if;
  if h is distinct from m.home_goals or a is distinct from m.away_goals then raise exception 'La liga cambió el marcador'; end if;
  if (team_dispute(mid, tt.id)).status in ('open','in_review') then raise exception 'Primero retira tu protesta'; end if;
  insert into result_checks (match_id, team_id, league_id, home, away, home_pens, away_pens, created_by) values (mid, tt.id, m.league_id, h, a, m.home_pens, m.away_pens, auth.uid())
    on conflict (match_id, team_id) do update set home = excluded.home, away = excluded.away, home_pens = excluded.home_pens, away_pens = excluded.away_pens, created_by = excluded.created_by, created_at = now();
  perform log_action(m.league_id, 'result.confirm', jsonb_build_object('match', mid, 'team', tt.id));
end $$;
create or replace function public.protest_result(c text, t text, mid uuid, why text, detail text default null) returns void language plpgsql security definer set search_path = public as $$
declare tt tournament_teams := my_side(c, t, mid); m league_matches; p disputes; d uuid; x text := nullif(left(trim(coalesce(detail, '')), 1000), '');
begin
  select * into m from league_matches where id = mid for update;
  if m.status <> 'played' then raise exception 'Ese partido todavía no tiene resultado'; end if;
  if (select status from tournaments where id = m.tournament_id) = 'finished' then raise exception 'El torneo ya terminó'; end if;
  if not league_feature(m.league_id, 'sanctions') then raise exception 'Tu plan no incluye esa función'; end if;
  if why is null or why not in ('marcador','goles','jugador','otro') then raise exception 'Datos no válidos'; end if;
  if why = 'otro' and length(coalesce(x, '')) < 5 then raise exception 'Cuéntale a la liga qué pasó'; end if;
  p := team_dispute(mid, tt.id);
  if p.status in ('open','in_review') then raise exception 'Ya tienes una protesta abierta'; end if;
  if not protest_open(m) then raise exception 'Ya pasó el plazo para protestar'; end if;
  if p.id is not null and p.resolved_at >= m.updated_at then raise exception 'La liga ya resolvió tu protesta'; end if;
  insert into disputes (league_id, tournament_id, match_id, team_id, kind, by_team, reason, subject, detail, created_by) values (m.league_id, m.tournament_id, mid, tt.id, 'protest', true, why,
    left(coalesce(m.round || ', ', '') || (select name from tournament_teams where id = m.home_id) || ' ' || m.home_goals || ' - ' || m.away_goals || ' ' || (select name from tournament_teams where id = m.away_id) || '. '
      || case why when 'marcador' then 'El marcador no es ese' when 'goles' then 'Falta o sobra un gol o una tarjeta' when 'jugador' then 'Jugó alguien que no debía' else 'Otro motivo' end, 120), x, auth.uid()) returning id into d;
  delete from result_checks where match_id = mid and team_id = tt.id;
  perform log_action(m.league_id, 'dispute.file', jsonb_build_object('dispute', d, 'kind', 'protest', 'match', mid, 'team', tt.id));
end $$;
create or replace function public.withdraw_protest(c text, t text, did uuid) returns void language plpgsql security definer set search_path = public as $$
declare p disputes; tt tournament_teams;
begin
  select * into p from disputes where id = did and by_team for update; if p.id is null then raise exception 'Sin permiso'; end if;
  tt := my_side(c, t, p.match_id); if tt.id is distinct from p.team_id then raise exception 'Sin permiso'; end if;
  if p.status not in ('open','in_review') then raise exception 'La liga ya resolvió tu protesta'; end if;
  update disputes set status = 'withdrawn', resolved_by = auth.uid(), resolved_at = now(), updated_at = now() where id = did;
  perform log_action(p.league_id, 'dispute.resolve', jsonb_build_object('dispute', did, 'before', jsonb_build_object('status', p.status), 'after', jsonb_build_object('status', 'withdrawn')));
end $$;
-- Para el calendario del encargado: qué equipos confirmaron el marcador de hoy y qué partidos están en protesta.
create or replace function public.result_checks_of(l text, tid uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not is_league_admin(l) then raise exception 'Sin permiso'; end if;
  return coalesce((select jsonb_object_agg(m.id, jsonb_build_object('ok', x.ok, 'protest', x.n)) from league_matches m
    cross join lateral (select coalesce((select jsonb_agg(r.team_id) from result_checks r where r.match_id = m.id and check_is_current(r, m)), '[]') as ok, (select count(*) from disputes d where d.match_id = m.id and d.status in ('open','in_review')) as n) x
    where m.league_id = l and m.tournament_id = tid and m.status = 'played' and (x.n > 0 or x.ok <> '[]')), '{}');
end $$;
revoke all on function public.check_is_current(result_checks,league_matches), public.my_side(text,text,uuid), public.team_dispute(uuid,uuid), public.protest_open(league_matches) from public, anon, authenticated;
grant execute on function public.team_checks(text,text), public.confirm_result(text,text,uuid,int,int), public.protest_result(text,text,uuid,text,text), public.withdraw_protest(text,text,uuid), public.result_checks_of(text,uuid) to authenticated;

-- ---- 8. Equipo que no se presenta ----
-- La marca vive y muere con el resultado: al corregirlo como partido jugado, o al borrarlo, se quita sola. record_noshow la pone en el mismo movimiento.
create or replace function public.lm_absent() returns trigger language plpgsql as $$
begin
  if new.status <> 'played' then new.absent_id := null;
  elsif new.updated_at is distinct from old.updated_at or old.status <> 'played' then new.absent_id := nullif(current_setting('app.noshow', true), '')::uuid; end if;
  return new;
end $$;
drop trigger if exists lm_absent on public.league_matches;
create trigger lm_absent before update on public.league_matches for each row execute function public.lm_absent();
create or replace function public.mp_absent() returns trigger language plpgsql as $$
begin
  if exists (select 1 from league_matches where id = new.match_id and absent_id is not null) then raise exception 'Ese partido no se jugó'; end if; return new;
end $$;
drop trigger if exists mp_absent on public.match_players;
create trigger mp_absent before insert on public.match_players for each row execute function public.mp_absent();
create or replace function public.record_noshow(l text, mid uuid, absent uuid, hg int, ag int, note text default null, hp int default null, ap int default null) returns void language plpgsql security definer set search_path = public as $$
declare m league_matches;
begin
  if not is_league_admin(l, 'results') then raise exception 'Sin permiso'; end if;
  select * into m from league_matches where id = mid and league_id = l for update; if m.id is null then raise exception 'Partido no encontrado'; end if;
  if absent is null or absent not in (m.home_id, m.away_id) or hg is null or ag is null then raise exception 'Datos no válidos'; end if;
  if (absent = m.home_id and ag <= hg) or (absent = m.away_id and hg <= ag) then raise exception 'Gana el equipo que sí llegó'; end if;
  delete from match_players where match_id = mid;
  perform set_config('app.noshow', absent::text, true);
  perform record_result(l, mid, hg, ag, '[]', note, hp, ap);      -- mismas reglas de siempre: tabla, global, penales y bitácora
  perform set_config('app.noshow', '', true);
  perform log_action(l, 'result.noshow', jsonb_build_object('match', mid, 'team', absent));
end $$;
create or replace function public.team_absent(c text, t text) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not is_member(c, t) then raise exception 'Sin permiso'; end if;
  return coalesce((select jsonb_object_agg(m.id, m.absent_id = tt.id) from tournament_teams tt join league_teams lt on lt.id = tt.link_id and lt.club_id = c and lt.team_id = t and lt.status = 'approved'
    join league_matches m on tt.id in (m.home_id, m.away_id) and m.absent_id is not null), '{}');
end $$;
revoke all on function public.lm_absent(), public.mp_absent() from public, anon, authenticated;
grant execute on function public.record_noshow(text,uuid,uuid,int,int,text,int,int), public.team_absent(text,text) to authenticated;

-- ---- 9. Credenciales: folio de por vida y versión de cada credencial ----
-- Cada jugador del padrón tiene un folio de la liga para siempre (se escribe con el prefijo de la liga: LR-00012). Es del jugador, no del equipo:
-- si cambia de equipo o regresa otra temporada, conserva su folio y su historial. Cada credencial impresa lleva su versión: al reponerla sube
-- y la anterior deja de servir (su código cambia). El prefijo lo ajusta la liga (settings.card.prefix); si no, salen las iniciales de su nombre.
alter table public.league_players add column if not exists folio int;
alter table public.player_registrations add column if not exists card_v int not null default 1;
create or replace function public.lp_folio() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.folio is null then
    perform pg_advisory_xact_lock(hashtext('folio:' || new.league_id));
    select coalesce(max(folio), 0) + 1 into new.folio from league_players where league_id = new.league_id;
  end if;
  return new;
end $$;
drop trigger if exists lp_folio on public.league_players;
create trigger lp_folio before insert on public.league_players for each row execute function public.lp_folio();
-- Los que ya estaban: en el orden en que entraron a la liga.
update league_players lp set folio = n.f from (select id, coalesce((select max(z.folio) from league_players z where z.league_id = x.league_id), 0) + row_number() over (partition by league_id order by created_at, id) as f from league_players x where folio is null) n where n.id = lp.id;
create unique index if not exists lp_folio_unico on public.league_players (league_id, folio);
create or replace function public.lp_folio_fijo() returns trigger language plpgsql as $$ begin new.folio := old.folio; return new; end $$;
drop trigger if exists lp_folio_fijo on public.league_players;
create trigger lp_folio_fijo before update of folio on public.league_players for each row when (old.folio is not null) execute function public.lp_folio_fijo();
revoke all on function public.lp_folio(), public.lp_folio_fijo() from public, anon, authenticated;

create or replace function public.card_prefix(l text) returns text language sql stable security definer set search_path = public as $$
  select nullif(upper(regexp_replace(coalesce(settings->'card'->>'prefix', ''), '[^A-Za-z0-9]', '', 'g')), '') from leagues where id = l $$;
create or replace function public.set_card_prefix(l text, p text) returns void
language plpgsql security definer set search_path = public as $$
declare x text := upper(regexp_replace(coalesce(p, ''), '[^A-Za-z0-9]', '', 'g'));
begin
  if not is_league_admin(l, 'settings') then raise exception 'Sin permiso'; end if;
  if length(x) > 4 then raise exception 'El prefijo lleva de 1 a 4 letras o números'; end if;
  update leagues set settings = jsonb_set(coalesce(settings, '{}'), '{card}', coalesce(settings->'card', '{}') || jsonb_build_object('prefix', nullif(x, ''))) where id = l;
  perform log_action(l, 'card.prefix', jsonb_build_object('prefix', nullif(x, '')));
end $$;

-- Reponer la credencial: código nuevo y una versión más.
create or replace function public.renew_card(l text, rid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_league_admin(l, 'registration') then raise exception 'Sin permiso'; end if;
  update player_registrations set token = substr(md5(gen_random_uuid()::text || gen_random_uuid()::text), 1, 20), card_v = card_v + 1 where id = rid and league_id = l and status = 'active';
  if not found then raise exception 'Registro no encontrado'; end if;
  perform log_action(l, 'card.renew', jsonb_build_object('registration', rid));
end $$;

-- Lo mismo de antes en la cancha, ahora con su folio y la versión de la credencial.
create or replace function public.check_card(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_registrations; pl league_players; tt tournament_teams; tn tournaments; tk text := lower(regexp_replace(left(coalesce(p_token, ''), 60), '[^A-Za-z0-9]', '', 'g'));
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  if not rate_ok('gate', auth.uid()::text, 200, 600) then return jsonb_build_object('error', 'rate'); end if;
  select * into r from player_registrations where token = tk;
  if r.id is null then return jsonb_build_object('error', case when exists (select 1 from league_admins where user_id = auth.uid() and status = 'active' and (role = 'owner' or perms && array['*','gate','registration'])) then 'invalid' else 'perm' end); end if;
  if not (is_league_admin(r.league_id, 'gate') or is_league_admin(r.league_id, 'registration')) then return jsonb_build_object('error', 'perm'); end if;
  select * into pl from league_players where id = r.player_id; select * into tt from tournament_teams where id = r.team_id; select * into tn from tournaments where id = r.tournament_id;
  insert into gate_looks (user_id, player_id, league_id) values (auth.uid(), pl.id, r.league_id);
  if random() < 0.02 then delete from gate_looks where at < now() - interval '90 days'; end if;
  return jsonb_build_object('league_id', r.league_id, 'league', (select name from leagues where id = r.league_id), 'name', pl.name, 'photo_path', pl.photo_path, 'number', r.number, 'team', tt.name, 'tournament', tn.name, 'season', tn.season,
    'checked', pl.id_checked_at is not null, 'folio', pl.folio, 'card_v', r.card_v, 'prefix', card_prefix(r.league_id), 'role', r.role) || player_status(r, next_match(r.team_id));
end $$;

-- Las credenciales que ve el equipo, con su folio y su versión.
create or replace function public.team_credentials(c text, t text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare adm boolean := is_admin(c, t); yo text := my_player(c, t);
begin
  if not coalesce(adm, false) and not coalesce(is_member(c, t), false) then raise exception 'Sin permiso'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', tt.id, 'team', tt.name, 'tournament', tn.name, 'season', tn.season, 'league', lg.name, 'prefix', card_prefix(lg.id),
      'color', lg.settings->'brand'->>'color', 'logo_path', lg.settings->'brand'->>'logo_path',
      'count', (select count(*) from player_registrations pr where pr.team_id = tt.id and pr.status = 'active'),
      'players', coalesce((select jsonb_agg(jsonb_build_object('id', pr.id, 'name', lp.name, 'number', pr.number, 'role', pr.role, 'member_player', rl.member_player, 'folio', lp.folio, 'card_v', pr.card_v,
          'photo', case when lp.photo_new is not null then 'review' when lp.photo_path is null then 'none' else lp.photo_src end) order by pr.number nulls last, lp.norm)
        from player_registrations pr join league_players lp on lp.id = pr.player_id
        left join roster_links rl on rl.league_id = pr.league_id and rl.player_id = lp.id and rl.club_id = c and rl.team_id = t
        where pr.team_id = tt.id and pr.status = 'active' and (coalesce(adm, false) or rl.member_player = yo)), '[]')) order by tn.created_at desc)
    from league_teams lt join tournament_teams tt on tt.link_id = lt.id and tt.status = 'active' join tournaments tn on tn.id = tt.tournament_id and tn.status <> 'finished' join leagues lg on lg.id = lt.league_id
    where lt.club_id = c and lt.team_id = t and lt.status = 'approved' and league_feature(lt.league_id, 'registration')), '[]');
end $$;
revoke all on function public.card_prefix(text) from public, anon, authenticated;
grant execute on function public.set_card_prefix(text,text) to authenticated;
grant execute on function public.card_prefix(text) to authenticated;

-- =====================================================================================================
-- ---- 10. Foto original junto a la de fondo quitado ----
-- La cámara quita el fondo en el celular; la foto tal como se tomó se sube junto, en la misma carpeta y con «-original» en el nombre.
-- Se guarda solo mientras siga siendo la de la credencial: si la foto cambia, se olvida.
alter table league_players add column if not exists photo_orig text check (photo_orig is null or length(photo_orig) <= 300);
create or replace function public.lp_foto_orig() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.photo_path is distinct from old.photo_path and new.photo_orig is not distinct from old.photo_orig then new.photo_orig := null; end if;
  return new;
end $$;
revoke all on function public.lp_foto_orig() from public, anon, authenticated;
drop trigger if exists lp_foto_orig on league_players;
create trigger lp_foto_orig before update on league_players for each row execute function lp_foto_orig();

create or replace function public.member_can_photo(p text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare f text[] := string_to_array(coalesce(p, ''), '/');
begin
  return p ~ '^[a-z0-9-]{1,45}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/jugador-[0-9]{1,15}(-original)?\.jpg$' and league_feature(f[1], 'registration')
    and exists (select 1 from roster_links rl where rl.league_id = f[1] and rl.player_id::text = f[2] and can_photo(rl.club_id, rl.team_id, rl.member_player));
end $$;
revoke all on function public.member_can_photo(text) from public, anon;
grant execute on function public.member_can_photo(text) to authenticated;

create or replace function public.keep_photo_orig(l text, p_path text) returns boolean
language plpgsql security definer set search_path = public as $$
declare pl league_players; o text := regexp_replace(coalesce(p_path, ''), '\.jpg$', '-original.jpg');
begin
  if p_path is null or p_path !~ ('^' || l || '/[0-9a-f-]{36}/[A-Za-z0-9._-]{1,80}\.jpg$') or p_path like '%-original.jpg' then raise exception 'Datos no válidos'; end if;
  select * into pl from league_players where league_id = l and photo_path = p_path and status <> 'merged' for update;
  if pl.id is null then return false; end if;
  if not (is_league_admin(l, 'registration') or exists (select 1 from roster_links rl where rl.league_id = l and rl.player_id = pl.id and can_photo(rl.club_id, rl.team_id, rl.member_player))) then raise exception 'Sin permiso'; end if;
  if not exists (select 1 from storage.objects s where s.bucket_id = 'player-photos' and s.name = o) then return false; end if;
  update league_players set photo_orig = o where id = pl.id;
  return true;
end $$;
revoke all on function public.keep_photo_orig(text,text) from public, anon;
grant execute on function public.keep_photo_orig(text,text) to authenticated;

-- ---- 11. Mesa del día de partido: el encargado escanea cada credencial y la asistencia queda sola ----
-- Los árbitros no escanean: lo hace el encargado de la liga (o quien tenga el permiso «Cancha») en la mesa. Cada credencial válida que
-- escanea para ese partido queda como presente; al capturar el resultado, los presentes salen ya marcados en «¿Quién jugó?».
create table if not exists public.match_checkins (
  match_id uuid not null references public.league_matches(id) on delete cascade,
  player_id uuid not null references public.league_players(id),
  team_id uuid not null references public.tournament_teams(id),
  league_id text not null references public.leagues(id) on delete cascade,
  card_v int, can text check (can in ('yes','check')), by_user uuid default auth.uid(), at timestamptz not null default now(),
  primary key (match_id, player_id)
);
create index if not exists mc_league on public.match_checkins (league_id, at desc);
alter table public.match_checkins enable row level security;
revoke all on public.match_checkins from anon, authenticated;

-- Los partidos de hoy (y de ayer y mañana, por si la hora cambió) para elegir en la mesa. Si no hay, los próximos por jugar (soon).
create or replace function public.gate_matches(l text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare hoy jsonb;
begin
  if not (is_league_admin(l, 'gate') or is_league_admin(l, 'results')) then raise exception 'Sin permiso'; end if;
  select coalesce(jsonb_agg(x order by x->>'starts_at'), '[]') into hoy from (select jsonb_build_object('id', m.id, 'starts_at', m.starts_at, 'venue', m.venue, 'round', m.round, 'status', m.status, 'tournament', tn.name,
      'home_id', m.home_id, 'home', h.name, 'away_id', m.away_id, 'away', a.name, 'checked', (select count(*) from match_checkins c where c.match_id = m.id)) x
    from league_matches m join tournaments tn on tn.id = m.tournament_id join tournament_teams h on h.id = m.home_id join tournament_teams a on a.id = m.away_id
    where m.league_id = l and tn.status <> 'finished' and m.starts_at between now() - interval '36 hours' and now() + interval '36 hours') q;
  if jsonb_array_length(hoy) > 0 then return hoy; end if;
  return coalesce((select jsonb_agg(x) from (select jsonb_build_object('id', m.id, 'starts_at', m.starts_at, 'venue', m.venue, 'round', m.round, 'status', m.status, 'tournament', tn.name, 'soon', true,
      'home_id', m.home_id, 'home', h.name, 'away_id', m.away_id, 'away', a.name, 'checked', (select count(*) from match_checkins c where c.match_id = m.id)) x
    from league_matches m join tournaments tn on tn.id = m.tournament_id join tournament_teams h on h.id = m.home_id join tournament_teams a on a.id = m.away_id
    where m.league_id = l and tn.status <> 'finished' and m.status = 'scheduled' and (m.starts_at is null or m.starts_at > now()) order by m.starts_at nulls last limit 6) q), '[]');
end $$;

-- Escanear en la mesa: dice si puede jugar ESE partido y, si puede (o es por revisar), lo deja presente. Rojo nunca queda presente.
create or replace function public.gate_checkin(l text, mid uuid, p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m league_matches; r player_registrations; pl league_players; v jsonb; tk text := lower(regexp_replace(left(coalesce(p_token, ''), 60), '[^A-Za-z0-9]', '', 'g')); ya boolean;
begin
  if not is_league_admin(l, 'gate') then raise exception 'Sin permiso'; end if;
  if not rate_ok('gate', auth.uid()::text, 200, 600) then return jsonb_build_object('error', 'rate'); end if;
  select * into m from league_matches where id = mid and league_id = l; if m.id is null then raise exception 'Partido no encontrado'; end if;
  select * into r from player_registrations where token = tk and league_id = l;
  if r.id is null then return jsonb_build_object('error', 'invalid'); end if;
  select * into pl from league_players where id = r.player_id;
  insert into gate_looks (user_id, player_id, league_id) values (auth.uid(), pl.id, l);
  v := jsonb_build_object('name', pl.name, 'photo_path', pl.photo_path, 'number', r.number, 'team', (select name from tournament_teams where id = r.team_id), 'team_id', r.team_id,
    'player_id', pl.id, 'checked', pl.id_checked_at is not null, 'folio', pl.folio, 'card_v', r.card_v, 'prefix', card_prefix(l), 'league', (select name from leagues where id = l));
  if r.team_id not in (m.home_id, m.away_id) then   -- su folio es de por vida: si trae la credencial de otro torneo, se busca su registro en este partido
    select * into r from player_registrations x where x.player_id = pl.id and x.league_id = l and x.status in ('active','pending') and x.team_id in (m.home_id, m.away_id) order by (x.status = 'active') desc, x.created_at desc limit 1;
    if r.id is null then return v || jsonb_build_object('can', 'no', 'why', '["otro_partido"]'::jsonb, 'present', false); end if;
    v := v || jsonb_build_object('number', r.number, 'team', (select name from tournament_teams where id = r.team_id), 'team_id', r.team_id, 'card_v', r.card_v, 'otra_credencial', true);
  end if;
  v := v || player_status(r, m);
  if v->>'can' in ('yes','check') then
    select exists (select 1 from match_checkins where match_id = mid and player_id = pl.id) into ya;
    insert into match_checkins (match_id, player_id, team_id, league_id, card_v, can) values (mid, pl.id, r.team_id, l, r.card_v, v->>'can')
      on conflict (match_id, player_id) do update set can = excluded.can, at = now(), by_user = auth.uid();
    if not ya then perform log_action(l, 'match.checkin', jsonb_build_object('match', mid, 'player', pl.id, 'team', r.team_id)); end if;
    return v || jsonb_build_object('present', true, 'again', ya, 'count', (select count(*) from match_checkins where match_id = mid and team_id = r.team_id));
  end if;
  return v || jsonb_build_object('present', false);
end $$;

-- Quién está presente en el partido, para la mesa y para marcar «¿Quién jugó?».
create or replace function public.match_checkins_list(l text, mid uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not (is_league_admin(l, 'gate') or is_league_admin(l, 'results')) then raise exception 'Sin permiso'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('player_id', c.player_id, 'team_id', c.team_id, 'name', lp.name, 'can', c.can, 'at', c.at) order by c.at)
    from match_checkins c join league_players lp on lp.id = c.player_id where c.match_id = mid and c.league_id = l), '[]');
end $$;
create or replace function public.gate_undo(l text, mid uuid, pid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_league_admin(l, 'gate') then raise exception 'Sin permiso'; end if;
  delete from match_checkins where match_id = mid and player_id = pid and league_id = l;
  if found then perform log_action(l, 'match.checkin_undo', jsonb_build_object('match', mid, 'player', pid)); end if;
end $$;
-- Si dos registros resultan ser la misma persona, su asistencia pasa al que se queda.
create or replace function public.mc_unir() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.merged_into is not null and new.merged_into is distinct from old.merged_into then
    update match_checkins c set player_id = new.merged_into where c.player_id = new.id and not exists (select 1 from match_checkins d where d.match_id = c.match_id and d.player_id = new.merged_into);
    delete from match_checkins where player_id = new.id;
  end if;
  return new;
end $$;
revoke all on function public.mc_unir() from public, anon, authenticated;
drop trigger if exists mc_unir on league_players;
create trigger mc_unir after update of merged_into on league_players for each row execute function mc_unir();
revoke all on function public.gate_matches(text), public.gate_checkin(text,uuid,text), public.match_checkins_list(text,uuid), public.gate_undo(text,uuid,uuid) from public, anon;
grant execute on function public.gate_matches(text), public.gate_checkin(text,uuid,text), public.match_checkins_list(text,uuid), public.gate_undo(text,uuid,uuid) to authenticated;

-- ---- 12. Credenciales impresas ----
-- Qué versión de cada credencial ya se imprimió y cuándo. Por imprimir: nunca impresa, o se repuso después (su versión subió).
alter table player_registrations add column if not exists printed_v int, add column if not exists printed_at timestamptz;
create or replace function public.mark_printed(l text, ids jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not is_league_admin(l, 'registration') then raise exception 'Sin permiso'; end if;
  if jsonb_typeof(ids) <> 'array' or jsonb_array_length(ids) > 500 or exists (select 1 from jsonb_array_elements_text(ids) x where x !~ '^[0-9a-f-]{36}$') then raise exception 'Datos no válidos'; end if;
  update player_registrations set printed_v = coalesce(card_v, 1), printed_at = now() where league_id = l and status = 'active' and id in (select x::uuid from jsonb_array_elements_text(ids) x);
  get diagnostics n = row_count;
  perform log_action(l, 'card.print', jsonb_build_object('count', n));
  return n;
end $$;
revoke all on function public.mark_printed(text,jsonb) from public, anon;
grant execute on function public.mark_printed(text,jsonb) to authenticated;

-- ---- 13. Cargo en el equipo: la franja de arriba de la credencial dice Jugador, Capitán o DT ----
alter table public.player_registrations add column if not exists role text not null default 'player' check (role in ('player','captain','coach'));
create or replace function public.reg_role(x text) returns text language sql immutable as $$ select case when x in ('player','captain','coach') then x else 'player' end $$;
create or replace function public.set_registration_role(l text, rid uuid, p_role text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_league_admin(l, 'registration') then raise exception 'Sin permiso'; end if;
  update player_registrations set role = reg_role(p_role) where id = rid and league_id = l and status in ('pending','active');
  if not found then raise exception 'Registro no encontrado'; end if;
  perform log_action(l, 'player.role', jsonb_build_object('registration', rid, 'role', reg_role(p_role)));
end $$;
revoke all on function public.set_registration_role(text,uuid,text) from public, anon;
grant execute on function public.set_registration_role(text,uuid,text) to authenticated;

-- ---- 14. Fecha límite de credenciales: antes de esa fecha se juega con INE ----
-- La fecha es la que el encargado pone por torneo en sus reglas (conf.reg_close, «Último día para dar de alta»). Hasta ese día los equipos
-- registran jugadores nuevos, y en la mesa el que todavía no trae credencial juega enseñando su identificación oficial (amarillo, «Juega con INE»):
-- el encargado confirma que la vio y queda presente. Desde el día siguiente, sin credencial no juega (rojo). Sin fecha puesta, se juega con INE.
-- Lo que de veras impide jugar (suspensión, baja, equipo retirado, torneo terminado, mínimo de liguilla) sigue igual con o sin INE.
alter table public.match_checkins drop constraint if exists match_checkins_can_check;
alter table public.match_checkins add constraint match_checkins_can_check check (can in ('yes','check','ine'));
-- Un jugador nuevo que todavía no está registrado: antes de la fecha también juega con su INE. Queda su nombre para que el equipo lo registre.
create table if not exists public.match_guests (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.league_matches(id) on delete cascade,
  team_id uuid not null references public.tournament_teams(id),
  league_id text not null references public.leagues(id) on delete cascade,
  name text not null check (length(name) between 2 and 80),
  by_user uuid default auth.uid(), at timestamptz not null default now()
);
create index if not exists mg_match on public.match_guests (match_id);
alter table public.match_guests enable row level security;
revoke all on public.match_guests from anon, authenticated;
create or replace function public.ine_ok(tn tournaments, l text) returns boolean language sql stable security definer set search_path = public as $$
  select nullif(tn.conf->>'reg_close', '') is null or league_today(l) <= (tn.conf->>'reg_close')::date $$;
revoke all on function public.ine_ok(tournaments,text) from public, anon, authenticated;
-- Los dos equipos del partido con su gente, para buscar a quien llega sin credencial.
create or replace function public.gate_roster(l text, mid uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare m league_matches; tn tournaments;
begin
  if not is_league_admin(l, 'gate') then raise exception 'Sin permiso'; end if;
  select * into m from league_matches where id = mid and league_id = l; if m.id is null then raise exception 'Partido no encontrado'; end if;
  select * into tn from tournaments where id = m.tournament_id;
  return jsonb_build_object('deadline', nullif(tn.conf->>'reg_close', ''), 'ine', ine_ok(tn, l),
    'teams', (select coalesce(jsonb_agg(jsonb_build_object('team_id', tt.id, 'team', tt.name, 'players', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'player_id', lp.id, 'name', lp.name, 'number', r.number, 'role', r.role,
          'status', r.status, 'present', exists (select 1 from match_checkins c where c.match_id = mid and c.player_id = lp.id)) order by r.number nulls last, lp.norm)
        from player_registrations r join league_players lp on lp.id = r.player_id where r.team_id = tt.id and r.status in ('active','pending')), '[]')) order by tt.id = m.away_id), '[]')
      from tournament_teams tt where tt.id in (m.home_id, m.away_id)),
    'guests', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'team_id', g.team_id, 'name', g.name, 'at', g.at) order by g.at) from match_guests g where g.match_id = mid), '[]'));
end $$;
-- Llega sin credencial: con confirm = false solo dice si puede jugar con INE; con confirm = true (el encargado vio la INE) queda presente.
create or replace function public.gate_ine(l text, mid uuid, rid uuid, confirm boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m league_matches; tn tournaments; r player_registrations; pl league_players; v jsonb; st jsonb; duro jsonb := '["baja","suspendido","retirado","terminado","minimo"]'; ya boolean;
begin
  if not is_league_admin(l, 'gate') then raise exception 'Sin permiso'; end if;
  if not rate_ok('gate', auth.uid()::text, 200, 600) then return jsonb_build_object('error', 'rate'); end if;
  select * into m from league_matches where id = mid and league_id = l; if m.id is null then raise exception 'Partido no encontrado'; end if;
  select * into tn from tournaments where id = m.tournament_id;
  select * into r from player_registrations where id = rid and league_id = l and status in ('active','pending') and team_id in (m.home_id, m.away_id);
  if r.id is null then raise exception 'Jugador no encontrado'; end if;
  select * into pl from league_players where id = r.player_id;
  insert into gate_looks (user_id, player_id, league_id) values (auth.uid(), pl.id, l);
  st := player_status(r, m);
  v := jsonb_build_object('name', pl.name, 'photo_path', pl.photo_path, 'number', r.number, 'role', r.role, 'team', (select name from tournament_teams where id = r.team_id), 'team_id', r.team_id,
    'player_id', pl.id, 'folio', pl.folio, 'prefix', card_prefix(l), 'league', (select name from leagues where id = l), 'deadline', nullif(tn.conf->>'reg_close', ''), 'sin_credencial', true, 'susp', st->'susp');
  if exists (select 1 from jsonb_array_elements_text(st->'why') w where w in (select jsonb_array_elements_text(duro))) then
    return v || jsonb_build_object('can', 'no', 'why', (select coalesce(jsonb_agg(w), '[]') from jsonb_array_elements_text(st->'why') w where w in (select jsonb_array_elements_text(duro))), 'present', false);
  end if;
  if not ine_ok(tn, l) then return v || jsonb_build_object('can', 'no', 'why', '["sin_credencial"]'::jsonb, 'present', false); end if;
  v := v || jsonb_build_object('can', 'ine', 'why', case when r.status = 'pending' then '["ine","pendiente_ine"]'::jsonb else '["ine"]'::jsonb end);
  if not confirm then return v || jsonb_build_object('present', false); end if;
  select exists (select 1 from match_checkins where match_id = mid and player_id = pl.id) into ya;
  insert into match_checkins (match_id, player_id, team_id, league_id, card_v, can) values (mid, pl.id, r.team_id, l, null, 'ine')
    on conflict (match_id, player_id) do update set can = excluded.can, at = now(), by_user = auth.uid();
  if not ya then perform log_action(l, 'match.checkin', jsonb_build_object('match', mid, 'player', pl.id, 'team', r.team_id, 'ine', true)); end if;
  return v || jsonb_build_object('present', true, 'again', ya, 'count', (select count(*) from match_checkins where match_id = mid and team_id = r.team_id));
end $$;
-- Jugador nuevo, todavía sin registro: antes de la fecha juega con su INE y queda su nombre.
create or replace function public.gate_guest(l text, mid uuid, tid uuid, p_name text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m league_matches; tn tournaments; n text := left(trim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), 80); gid uuid;
begin
  if not is_league_admin(l, 'gate') then raise exception 'Sin permiso'; end if;
  if not rate_ok('gate', auth.uid()::text, 200, 600) then return jsonb_build_object('error', 'rate'); end if;
  select * into m from league_matches where id = mid and league_id = l; if m.id is null then raise exception 'Partido no encontrado'; end if;
  if tid not in (m.home_id, m.away_id) then raise exception 'Ese equipo no juega este partido'; end if;
  select * into tn from tournaments where id = m.tournament_id;
  if not ine_ok(tn, l) then return jsonb_build_object('can', 'no', 'why', '["sin_credencial"]'::jsonb, 'deadline', tn.conf->>'reg_close'); end if;
  if length(n) < 2 then raise exception 'Escribe su nombre'; end if;
  insert into match_guests (match_id, team_id, league_id, name) values (mid, tid, l, n) returning id into gid;
  perform log_action(l, 'match.guest', jsonb_build_object('match', mid, 'team', tid));
  return jsonb_build_object('can', 'ine', 'id', gid, 'name', n);
end $$;
create or replace function public.gate_guest_undo(l text, gid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_league_admin(l, 'gate') then raise exception 'Sin permiso'; end if;
  delete from match_guests where id = gid and league_id = l;
end $$;
revoke all on function public.gate_roster(text,uuid), public.gate_ine(text,uuid,uuid,boolean), public.gate_guest(text,uuid,uuid,text), public.gate_guest_undo(text,uuid) from public, anon;
grant execute on function public.gate_roster(text,uuid), public.gate_ine(text,uuid,uuid,boolean), public.gate_guest(text,uuid,uuid,text), public.gate_guest_undo(text,uuid) to authenticated;

-- Endurecimiento: los visitantes sin cuenta (anon) solo pueden ejecutar las funciones públicas de abajo.
-- (En Postgres toda función nueva es ejecutable por PUBLIC y Supabase además la abre a anon; cada función ya valida
-- permisos por dentro, esto cierra la puerta antes de llegar.) Quien ya podía ejecutarlas con sesión (authenticated) sigue pudiendo;
-- las funciones internas que ya estaban cerradas para todos siguen cerradas. Se vuelve a aplicar en cada corrida del archivo.
-- =====================================================================================================
do $$
declare f record; keep oid[] := '{}';
begin
  for f in select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prokind in ('f', 'p') and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e') loop
    if has_function_privilege('authenticated', f.oid, 'execute') then keep := keep || f.oid; end if;
  end loop;
  for f in select p.oid, p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prokind in ('f', 'p') and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e') loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    if f.oid = any(keep) then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop;
end $$;
grant execute on function public.claimed(text,text), public.team_paid(text,text), public.team_doc(text,text), public.reg_link_info(text), public.register_by_link(text,jsonb),
  public.public_league(text), public.public_tournament(text,uuid), public.chat_take(text), public.training_identify(text,jsonb), public.training_save_self(text,jsonb) to anon;
grant execute on function public.request_team(text,jsonb) to anon;      -- solicitud de inscripción desde la página

-- Endurecimiento de tablas: nadie desde la app puede vaciar una tabla de golpe (TRUNCATE no respeta las reglas por fila),
-- ni colgarle disparadores o referencias. Leer y escribir sigue decidido por las reglas de cada tabla (RLS). Se aplica en cada corrida.
do $$
declare t record;
begin
  for t in select c.oid::regclass as tab from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind in ('r', 'p') loop
    execute format('revoke truncate, references, trigger on table %s from public, anon, authenticated', t.tab);
  end loop;
end $$;
alter default privileges in schema public revoke truncate, references, trigger on tables from anon, authenticated;

-- Las funciones que no decían dónde buscar sus tablas quedan fijas en public (aviso «function_search_path_mutable» de Supabase). No cambia lo que hacen.
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prokind = 'f' and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')
             and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e') loop
    execute format('alter function %s set search_path = public', f.sig);
  end loop;
end $$;
