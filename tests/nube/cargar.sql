-- Carga una liga de prueba (la misma Liga Reforma con otro nombre) y le pone el código de esa ronda. Solo para tests/nube. N = número de ronda con dos cifras.
select public.install_league((extensions.http_get('https://raw.githubusercontent.com/jorgecamberos100-sudo/mi-liga-gpt/COMMIT/ligas/liga-reforma-tijuana/liga.json')).content::jsonb || '{"id":"prueba-nube-N","nombre":"Liga de Prueba"}') is not null;
update public.league_claims set code_hash = public.code_key('PRUE-BANU-BE' || 'N') where league_id = 'prueba-nube-N' and used_at is null;
