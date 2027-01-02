#!/bin/sh
# Prueba completa del Taller con un GitHub de mentiras. Necesita: npm i wrangler acorn, y NAV=un módulo que exporte abre() y devuelva un navegador de Playwright.
cd "$(dirname "$0")/.." || exit 1; T=$(mktemp -d); export COPIA="$T/copia.git"; unset HTTPS_PROXY HTTP_PROXY https_proxy http_proxy; export WRANGLER_SEND_METRICS=false
git clone -q --bare --depth 2 --branch claude/cloudflare "file://$(git rev-parse --show-toplevel)" "$COPIA"
printf 'CLAVE="clave-de-prueba-0123456789"\nSELLO="sello-de-prueba"\nGITHUB_API="http://127.0.0.1:4200"\nPAGINA="http://127.0.0.1:4200/"\nEMISOR="http://127.0.0.1:4200"\n' > .dev.vars
node pruebas/github-falso.mjs "$COPIA" > "$T/gh.log" 2>&1 & A=$!; setsid npx wrangler dev --port 4300 --persist-to "$T/estado" > "$T/w.log" 2>&1 & B=$!
for u in 4200/_visto 4300/icono.svg; do for i in $(seq 60); do curl -s -o /dev/null localhost:$u && break; sleep 0.5; done; done
node pruebas/todo.mjs http://localhost:4300 "${FOTOS:-$T/fotos}"; R=$?; [ $R = 0 ] || { cat "$T/gh.log"; tail -5 "$T/w.log"; }; kill $A 2>/dev/null; kill -- -$B 2>/dev/null; rm -f .dev.vars; exit $R
