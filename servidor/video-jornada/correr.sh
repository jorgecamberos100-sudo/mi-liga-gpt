#!/usr/bin/env bash
# Video resumen de la jornada, de punta a punta y sin pasos de nadie: guion -> voz (si hay) -> armado -> MP4.
# Uso: servidor/video-jornada/correr.sh <carpeta-de-la-liga> <torneo> <salida.mp4> [con-voz|sin-voz]
# Necesita: Node 22.19+, FFmpeg; con voz, además Python con voxcpm (ver LEEME.md). Todo gratis.
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LIGA="$(cd "$1" && pwd)"; TORNEO="$2"; SALIDA="$3"; MODO="${4:-sin-voz}"
TRABAJO="$(mktemp -d)"; trap 'rm -rf "$TRABAJO"' EXIT
node "$AQUI/guion.mjs" "$LIGA/liga.json" "$TORNEO" > "$TRABAJO/guion.json"
VOCES="-"
if [ "$MODO" = "con-voz" ]; then VOCES="$TRABAJO/voces"; "${PYTHON:-python3}" "$AQUI/voz.py" "$TRABAJO/guion.json" "$VOCES" "${TONO:-0.75}"; fi
node "$AQUI/componer.mjs" "$TRABAJO/guion.json" "$VOCES" "$TRABAJO/proyecto" "$LIGA/img/escudo.png" "$LIGA/img/dron.webp" "$LIGA"
(cd "$TRABAJO/proyecto" && npx --yes hyperframes@0.10.79 render -o "$(realpath -m "$SALIDA")")
