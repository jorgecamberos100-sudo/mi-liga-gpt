# El código de la credencial y la revisión en la cancha

Cada registro de un jugador en un equipo tiene un código propio (`player_registrations.token`), al azar, que no dice nada de la persona. En la credencial va dibujado como QR.
Al escanearlo con la cámara de cualquier celular se abre `#/v/<código>` y la página enseña la foto que tiene la liga, el nombre, el número, el equipo y si puede jugar.

## Cómo se conecta con la credencial impresa

`app/league/jugadores.js` (función `printSel`) le manda a `app/league/credentials.js` los datos de cada tarjeta. Ahora también manda **`qr`**: el dibujo del código, listo para pegar.

- Es un `<svg class="qr">` negro sobre blanco con su orilla blanca incluida. Se pone tal cual (no pasarlo por `esc`): `${c.qr || ""}`.
- Tamaño mínimo impreso: **18 mm** por lado; recomendado, 20 mm. No recortarle la orilla ni ponerle nada encima, y siempre sobre blanco.
- Si `qr` llega vacío (registro sin código), la tarjeta se imprime sin él.
- Para una vista previa: `import { codigo } from "../verificar.js"; codigo(token)`.

## Quién puede ver qué

- **Sin cuenta** o con una cuenta cualquiera: nada del jugador. Solo «entrégala en la liga».
- **Encargado**, quien registra jugadores y quien tenga el permiso **Cancha** (se da en Ajustes, Administradores; pensado para árbitros): foto, nombre, número, equipo, torneo y si puede jugar.
- Nadie ve ahí la fecha de nacimiento, el documento ni el contacto. En la base, un árbitro solo puede abrir la foto de quien acaba de escanear, durante 10 minutos.
- «Reponer credencial» (en el historial del jugador) hace un código nuevo y la tarjeta anterior deja de servir.
