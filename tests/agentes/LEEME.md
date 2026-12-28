# Agentes que usan la página como gente nueva

[mobile-agent-testers](https://github.com/pierridotite/mobile-agent-testers) (licencia MIT) pone a un agente a usar la página en el navegador de un celular, como lo haría una persona que la abre por primera vez, y a reportar lo que no entiende o no funciona, con capturas.

- Tres personas (`personas.json`): encargado, administrador de equipo y jugador. `prepara.mjs` les da cuenta y código inventados.
- `maneja.py` le enseña al modelo una pantalla a la vez y ejecuta la acción que contesta. El programa original le pide conversaciones largas y con este modelo, sin tarjeta gráfica, no avanzaba.
- **Modelo gratis:** GLM-4.6V-Flash corre dentro de la misma máquina de GitHub. No hay llave ni cuenta, no cuesta y los datos no salen a otro servicio. A cambio es lento.
- **Solo ligas de prueba** (`prueba-nube-N`): se niega a correr contra otra.
- **No puede salir de la página:** `encierra.py` bloquea todo sitio que no sea la página de prueba, su base y sus piezas. Se agregó porque, en la vuelta del 28-dic, el agente encargado tocó el enlace de Facebook de la liga y escribió su correo inventado en la entrada de Facebook; se paró antes de enviarlo.
- Se corre con `[agentes:NN todos]` en el mensaje del cambio (o `encargado`, `equipo`, `jugador`); usa las ligas NN, NN+1 y NN+2, sin estrenar. Capturas y reporte quedan en las ramas `prueba/agente-*`.
- Son celulares simulados (tamaño, toque y navegador de Android y iPhone), no aparatos reales. Un agente puede equivocarse: cada hallazgo se revisa en su captura antes de cambiar algo.

## Qué encontraron (28-dic-2026) y qué se corrigió
- Al salir de la portada: «No se pudo abrir» (se había perdido una pieza al juntar ramas). Corregido.
- Ese aviso quedaba pegado a la orilla, encima de la foto. Corregido.
- Sin cuenta, tocar «Ya tengo cuenta» solo decía «Correo o contraseña incorrectos». Ahora dice qué tocar si es la primera vez.
- Dos jugadores con el mismo número: no avisaba. Ahora avisa quién ya lo trae.
- «1 jugadores activos» y el renglón de «Lista sin internet» apretado en celular. Corregidos.
- Al encargado nuevo le salían tres avisos grandes de «Tu video de la jornada está listo», de jornadas viejas, encima de los pasos para empezar, y al cerrar uno salía el siguiente. Con cuentas reales ahora solo avisa de jornadas que se completen desde que entra, y cerrar los quita todos.
- El encargado que ya había entrado volvía a tocar «Encargado de la liga» y la página le enseñaba otra vez dónde va el código. Ahora pasa directo a su panel; igual el equipo y el jugador.

**Hasta dónde llegaron:** el agente equipo completó todo su recorrido y el jugador el suyo hasta pedir su lugar. El encargado creó su cuenta, usó su código y publicó el aviso de privacidad; no llegó a invitar equipos ni a capturar un resultado (el modelo gratis se pierde y repite toques). Eso sí lo cubre `tests/nube/prueba.mjs`.
