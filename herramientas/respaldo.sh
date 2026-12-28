#!/bin/sh
# Copia de seguridad de la base (todo: tablas de la app, cuentas y datos de los archivos guardados), cifrada.
# Uso: BASE="postgresql://..." CLAVE="frase larga" sh herramientas/respaldo.sh <carpeta>
#   BASE : dirección de la base. En Supabase: Connect > Session pooler (la «Direct connection» no funciona desde GitHub).
#   CLAVE: frase con la que se cifra. Sin ella no se puede abrir la copia: guárdala en tu gestor de contraseñas.
# Deja <carpeta>/respaldo-AAAA-MM-DD.dump.gpg y <carpeta>/conteo.txt (filas por tabla, para comprobar al regresarla).
set -eu
: "${BASE:?falta BASE}"; : "${CLAVE:?falta CLAVE}"
DEST=${1:-.}; mkdir -p "$DEST"; DIA=$(date -u +%F)
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
pg_dump "$BASE" -Fc --no-owner --no-privileges --schema=public --schema=auth --schema=storage -f "$TMP/respaldo.dump"
sh "$(dirname "$0")/conteo.sh" "$BASE" > "$DEST/conteo.txt"
gpg --batch --yes --quiet --pinentry-mode loopback --passphrase "$CLAVE" --symmetric --cipher-algo AES256 -o "$DEST/respaldo-$DIA.dump.gpg" "$TMP/respaldo.dump"
echo "Copia lista: $DEST/respaldo-$DIA.dump.gpg ($(wc -c < "$DEST/respaldo-$DIA.dump.gpg") bytes, $(wc -l < "$DEST/conteo.txt") tablas contadas)"
