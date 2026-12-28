#!/bin/sh
# Cuántas filas tiene cada tabla de la app (public) y cuántas cuentas hay. Sirve para comparar la base con su copia.
set -eu
psql "$1" -X -q -t -A -v ON_ERROR_STOP=1 <<'SQL'
create temp table _c (t text, n bigint);
do $$ declare r record; begin
  for r in select format('%I.%I', n.nspname, c.relname) as t from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where c.relkind = 'r' and (n.nspname = 'public' or (n.nspname = 'auth' and c.relname in ('users', 'identities', 'mfa_factors')) or (n.nspname = 'storage' and c.relname = 'objects')) loop
    execute format('insert into _c select %L, count(*) from %s', r.t, r.t);
  end loop; end $$;
select t || ' ' || n from _c order by t;
SQL
