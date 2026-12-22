# Tomas de la cancha

No se usa en el celular: sirve para volver a calcular las imágenes de `img/`.

1. Poner los dos HDRI de `img/CREDITOS.md` en una carpeta y ajustar la ruta en `env.py`; correrlo crea `env.bin` y `pal.bin`.
2. `clang++ -O3 -march=native -ffast-math -std=c++17 -pthread cancha.cpp -o cancha`
3. Tomas fijas: `./cancha t 0 w 1080 h 2340 s 36 o P0.bin` (aérea) y `t 1` (pasto). `ancho 1` da la versión horizontal.
4. Bajada: `./cancha reb 3 n 66 de 0 a 65 dt 0.0085 w 540 h 1170 s 8 o fr/`
5. `rev.py` revela el resultado y `cam.py` escribe `app/fase1/camara.js`, que coloca el logo y el escudo.
