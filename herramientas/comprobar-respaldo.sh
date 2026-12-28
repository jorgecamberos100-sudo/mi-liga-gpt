#!/bin/sh
# Regresa una copia en una base VACÍA y comprueba que tenga lo mismo que la original (mismas filas en cada tabla).
# Uso: PRUEBA="postgresql://.../vacia" CLAVE="frase" sh herramientas/comprobar-respaldo.sh <copia.dump.gpg> <conteo.txt>
# No toca la base real: solo lee la copia y escribe en PRUEBA.
set -eu
: "${PRUEBA:?falta PRUEBA}"; : "${CLAVE:?falta CLAVE}"
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
gpg --batch --yes --quiet --pinentry-mode loopback --passphrase "$CLAVE" -o "$TMP/r.dump" -d "$1"
# Los papeles que usa Supabase, para que las reglas por fila se puedan volver a crear.
psql "$PRUEBA" -X -q -v ON_ERROR_STOP=0 -c "do \$\$ declare r text; begin foreach r in array array['anon','authenticated','service_role','authenticator','supabase_auth_admin','supabase_storage_admin'] loop if not exists (select 1 from pg_roles where rolname = r) then execute format('create role %I', r); end if; end loop; end \$\$;" >/dev/null
# Algunas piezas propias de Supabase (extensiones, ajustes del servidor) no existen en una base común: se ignoran; los datos sí deben llegar completos.
pg_restore -d "$PRUEBA" --no-owner --no-privileges "$TMP/r.dump" > "$TMP/restore.log" 2>&1 || true
sh "$(dirname "$0")/conteo.sh" "$PRUEBA" > "$TMP/conteo.txt"
if diff -u "$2" "$TMP/conteo.txt" > "$TMP/diff.txt"; then
  echo "Copia comprobada: $(wc -l < "$2") tablas con las mismas filas ($(awk '{s+=$2} END {print s}' "$2") filas en total)"
else
  echo "LA COPIA NO COINCIDE:"; cat "$TMP/diff.txt"; echo "--- avisos al regresarla:"; tail -20 "$TMP/restore.log"; exit 1
fi
