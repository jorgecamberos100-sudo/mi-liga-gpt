#!/bin/sh
# Cada librería que la app baja de internet debe estar en dependencias/package.json con la MISMA versión (así GitHub avisa si tiene un problema de seguridad).
cd "$(dirname "$0")/.." || exit 1
fail=0
P='(@[a-z0-9.-]+/)?[a-z0-9.-]+@[0-9][0-9.]*[0-9]'
lista=$( { grep -rohE "(cdn\.jsdelivr\.net/npm|esm\.sh)/$P" app supabase/functions 2>/dev/null | sed -E 's#^(cdn\.jsdelivr\.net/npm|esm\.sh)/##';
           grep -rohE "deps=$P" app | sed 's/^deps=//';
           grep -rohE "npm:$P" supabase/functions 2>/dev/null | sed 's/^npm://';
           sed -nE 's/^const VER = "([0-9.]+)".*/@mediapipe\/tasks-vision@\1/p' app/fondo.js; } | sort -u )
[ -n "$lista" ] || { echo "No se encontró ninguna librería (revisa el guion)"; exit 1; }
for par in $lista; do
  n=${par%@*}; v=${par##*@}
  grep -q "\"$n\": \"$v\"" dependencias/package.json || { echo "Falta o no coincide en dependencias/package.json: $n $v"; fail=1; }
done
[ $fail = 0 ] && echo "Versiones de librerías al día en dependencias/package.json ($(echo "$lista" | wc -l | tr -d ' '))"; exit $fail
