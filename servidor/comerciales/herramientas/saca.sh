#!/bin/bash
# Saca el video final (HyperFrames a 240 cuadros, 8 por cada cuadro final = barrido de movimiento real). uso: saca.sh carpeta salida.mp4 [obturador]
set -e; . "$(dirname "$0")/rutas.sh"; C=$(realpath $1); OUT=$(realpath -m $2); OB=${3:-0.6}; T=$(mktemp -d /tmp/saca-XXXX); cp -rL $C $T/p; echo "window.OBTURADOR=$OB;" >> $T/p/tiempos.js
F=$(node -e "console.log(JSON.parse(require('fs').readFileSync('$C/tiempos.json')).dur)"); sed -i "s/data-duration=\"[0-9.]*\"/data-duration=\"$F\"/" $T/p/index.html
cd $COM_NODE; HYPERFRAMES_RENDER_DETACHED=1 npx hyperframes render $T/p --fps 240 -q high -w ${W:-4} -o $T/crudo.mp4 --quiet > $T/log 2>&1 || { tail -20 $T/log; exit 1; }
ffmpeg -v error -y -i $T/crudo.mp4 -i $C/audio.wav -filter_complex "[0:v]tmix=frames=8,select='eq(mod(n\,8)\,7)',setpts=N/30/TB,format=yuv420p[v]" -map "[v]" -map 1:a -r 30 -c:v libx264 -preset slow -crf ${CRF:-22} -maxrate 2.6M -bufsize 4M -profile:v high -pix_fmt yuv420p -c:a aac -b:a 160k -shortest -movflags +faststart $OUT; ls -la $OUT; rm -rf $T
