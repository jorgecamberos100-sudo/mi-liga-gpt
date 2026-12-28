-- Borra SOLO lo de la prueba: la liga prueba-nube, los equipos que hicieron las cuentas de prueba y esas cuentas (prueba-…@example.com).
do $$ declare us uuid[]; cl text[]; begin
  select coalesce(array_agg(id), '{}') into us from auth.users where email like 'prueba-%@example.com';
  select coalesce(array_agg(distinct club_id), '{}') into cl from public.members where user_id = any(us) and role = 'admin';
  perform set_config('storage.allow_delete_query', 'true', true);
  delete from storage.objects where owner_id = any(select x::text from unnest(us) x);
  delete from public.leagues where id = 'prueba-nube';
  delete from public.team_docs where club_id = any(cl); delete from public.club_docs where id = any(cl); delete from public.members where club_id = any(cl);
  delete from public.subscriptions where subject_id = 'prueba-nube' or split_part(subject_id, '/', 1) = any(cl);
  delete from auth.users where id = any(us);
end $$;
