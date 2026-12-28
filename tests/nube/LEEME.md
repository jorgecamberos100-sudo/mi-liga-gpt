# Pruebas contra la base de verdad (Supabase)

Lo demás de `tests/` corre contra una base local. Esto corre contra la base real, en un navegador real, con una **liga de prueba aparte**
(`prueba-nube-N`, una por ronda) que se crea y al final se borra: no toca a la Liga Reforma ni sus datos.

1. En el editor SQL de Supabase, cargar la liga de prueba (`tests/nube/cargar.sql`; cambiar COMMIT y N). El código de esa liga de prueba no abre nada más.
2. Subir a una rama `claude/cuentas-encendidas*` con `[nube:N]` en el mensaje del cambio: GitHub arma la página con la liga de prueba y corre `prueba.mjs`.
   Las cuentas llevan correos de `example.com` y contraseñas al azar que no se guardan ni se imprimen.
3. Las capturas quedan en la rama `prueba/nube-capturas`; el resultado, en el registro del trabajo.
4. Borrar todo lo de prueba: `tests/nube/borrar.sql`.

«Olvidé mi contraseña» se prueba aparte (`recupera.mjs`), con `[recupera]` en el mensaje. Con la función de verdad solo comprueba que el código no se escape;
para el recorrido completo se publica un momento una copia con `PRUEBA = true`, que contesta el código únicamente a cuentas `prueba-…@example.com`, y al terminar se vuelve a publicar la de verdad.

Última vuelta: 91 (93 de 93) y recuperar contraseña 14 de 14.
