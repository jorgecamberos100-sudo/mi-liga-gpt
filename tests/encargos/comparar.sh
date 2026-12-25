#!/bin/sh
# Compara la velocidad de varias versiones con Lighthouse móvil, en las mismas condiciones y una tras otra.
# Uso: sh tests/encargos/comparar.sh salida <commit> <commit> ...   (N=3 corridas por versión y modo; MODOS="web app")
O=${1:-salida}; shift; N=${N:-3}; MODOS=${MODOS:-web}; p=8090
for c in "$@"; do
  d=/tmp/v-$c; [ -d "$d" ] || git worktree add -q "$d" "$c" || continue
  [ -f "$d/herramientas/armar.mjs" ] && (cd "$d" && ln -sfn /tmp/h/node_modules node_modules && node herramientas/armar.mjs) # la versión que se arma para publicar
  w="$d"; [ -d "$d/publicar" ] && w="$d/publicar" # lo armado para publicar, si esa versión se arma
  node tests/encargos/servidor.cjs "$w" $p > /dev/null & s=$!; sleep 1
  mkdir -p "$O/v-$c"
  for m in $MODOS; do i=1; while [ $i -le $N ]; do
    lighthouse "http://localhost:$p/?modo=$m" --quiet --chrome-flags="--headless=new --no-sandbox" --form-factor=mobile --screenEmulation.mobile=true \
      --screenEmulation.width=360 --screenEmulation.height=800 --screenEmulation.deviceScaleFactor=2 --only-categories=performance \
      --output=json --output-path="$O/v-$c/lh-$m-$i.json" > /dev/null 2>&1 || echo "falló $c $m $i"
    i=$((i+1)); done; done
  kill $s; p=$((p+1))
  printf 'versión %s: ' "$c"; node tests/encargos/resumen-lh.mjs "$O/v-$c" | tr '\n' ' '; echo
  node -e "const r=require(process.argv[1]); for (const [m,v] of Object.entries(r)) console.log(\"  \"+m+\" se mueve: \"+v.movidas.join(\" | \")+\" · LCP: \"+v.lcp_elemento.join(\" \"))" "$PWD/$O/v-$c/lighthouse.json"
done
