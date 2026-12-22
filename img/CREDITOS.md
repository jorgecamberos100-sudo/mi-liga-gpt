# De dónde salen las imágenes

- `aerea*.webp`, `tierra*.webp`, `pasto.webp` y `bajada.mp4`: calculadas con código propio
  (`tools/cancha/cancha.cpp`, un trazador de rayos). La cancha, las hojas de pasto, el balón,
  la portería, la red y los árboles de la orilla son geometría hecha en ese archivo.
- Cielo y árboles del fondo, y los tonos del pasto: fotografías HDRI «noon_grass» y
  «wasteland_clouds_puresky» de Poly Haven (polyhaven.com), licencia CC0: permite uso
  comercial y no exige crédito. Se tomaron de la copia en github.com/gkjohnson/3d-demo-data.
- `escudo-ejemplo.webp`, `cielo-ejemplo.webp` y los iconos: calculados con
  `app/fase1/relieve.js`, el mismo código que arma el escudo de cada liga.
