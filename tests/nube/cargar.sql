-- Carga la liga de prueba (la misma Liga Reforma con otro nombre) y le pone el código de prueba. Solo para tests/nube.
select public.install_league((extensions.http_get('https://raw.githubusercontent.com/jorgecamberos100-sudo/mi-liga-gpt/COMMIT/ligas/liga-reforma-tijuana/liga.json')).content::jsonb || '{"id":"prueba-nube","nombre":"Liga de Prueba"}') is not null;
update public.league_claims set code_hash = public.code_key('PRUE-BANU-BE01') where league_id = 'prueba-nube' and used_at is null;
