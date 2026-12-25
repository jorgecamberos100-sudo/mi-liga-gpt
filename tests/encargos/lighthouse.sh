#!/bin/sh
# Encargo 1: Lighthouse móvil, 5 veces por modo (página web y app), pantalla de 360x800, mismas condiciones cada vez.
# Uso: sh tests/encargos/lighthouse.sh http://localhost:8080/ salida   (necesita Chrome y lighthouse en el PATH)
B=${1:-http://localhost:8080/}; O=${2:-salida}; N=${N:-5}; mkdir -p "$O"
# Si Lighthouse mismo falla al grabar (p. ej. NO_NAVSTART, no es la página), esa vuelta se repite hasta 3 veces.
for m in web app; do i=1; while [ $i -le $N ]; do t=1; while :; do
  lighthouse "${B}?modo=$m" --quiet --chrome-flags="--headless=new --no-sandbox" --form-factor=mobile --screenEmulation.mobile=true \
    --screenEmulation.width=360 --screenEmulation.height=800 --screenEmulation.deviceScaleFactor=2 \
    --only-categories=performance,accessibility,best-practices,seo --output=json --output-path="$O/lh-$m-$i.json" || echo "falló $m $i"
  node -e 'const r=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));process.exit(r.runtimeError&&r.runtimeError.code?1:0)' "$O/lh-$m-$i.json" 2>/dev/null && break
  [ $t -ge 3 ] && break; echo "repito $m $i (Lighthouse no grabó bien)"; t=$((t+1)); done
  i=$((i+1)); done; done
node tests/encargos/resumen-lh.mjs "$O"
