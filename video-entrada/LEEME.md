# Videos del recorrido

Aquí van los videos de la cámara. En cuanto estén con estos nombres, la página los usa sola; mientras no estén, pasan las franjas del escudo y la toma cambia sin imitar el viaje.

| Archivo (celular, vertical) | Computadora (a lo ancho) | Qué se ve |
| --- | --- | --- |
| dron-balon.mp4 | dron-balon-ancho.mp4 | De la toma aérea hasta el balón en el pasto (es balon-al-dron al revés) |
| balon-dron.mp4 | balon-dron-ancho.mp4 | Del balón a la toma aérea (balon-al-dron tal cual) |
| balon-cielo.mp4 | balon-cielo-ancho.mp4 | Del balón a la portería y las torres de luz |
| cielo-balon.mp4 | cielo-balon-ancho.mp4 | El de arriba, al revés |

Voltear un video: `ffmpeg -i balon-al-dron.mp4 -vf reverse -an -c:v libx264 -crf 22 -pix_fmt yuv420p -movflags +faststart dron-balon.mp4`

Ensayo sin los videos buenos: agregar `?videos=prueba` a la dirección.
