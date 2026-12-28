# Seguridad de Mi Liga: los 12 puntos (revisado el 24 de diciembre de 2026)

Estado de cada punto. «Hecho» = ya funciona en la página. «Listo para encender» = el código está y probado, falta que exista la base real (Supabase).

**28-dic-2026: la base real ya existe** (`supabase/LEEME.md`). Lo que abajo dice «listo para encender» ya está encendido en ella y se probó atacándola desde fuera: `tests/nube/`, sección 8, 9 y 12. Las revisiones de `verificar.sql` salen 10 de 10. Sigue apagado lo que pide un plan de pago de Supabase (revisar contraseñas filtradas).

| # | Punto | Estado | Dónde |
|---|---|---|---|
| 1 | Claves secretas fuera del código | **Hecho.** Revisado todo el repositorio y su historial (619 cambios): no hay ninguna clave secreta, ni de Supabase ni de otro servicio. La única clave que va en la página es la pública de Supabase, que está hecha para eso. `tests/check_secrets.sh` lo revisa en cada prueba. | `tests/check_secrets.sh` |
| 2 | Contraseñas cifradas y límite de intentos | **Hecho / listo para encender.** Las contraseñas las guarda Supabase cifradas (bcrypt); la app nunca las ve ni las guarda. Con el mismo correo, 5 errores en un minuto y espera un minuto. Contraseñas nuevas de 8 o más. Al activar la base, poner también el tope del servidor (abajo). | `app/seguridad.js`, `supabase/functions/alta` |
| 3 | Base cerrada: cada quien solo lo suyo | **Listo para encender.** Las 51 tablas tienen reglas por fila; nadie puede vaciar una tabla desde la app. 440 + 18 pruebas de permisos. | `supabase/schema.sql`, `tests/db/test_seguridad.py` |
| 4 | HTTPS en todo | **Hecho.** Vercel solo sirve por HTTPS y ahora el navegador además queda obligado a no usar nunca la versión sin candado (cabecera HSTS). Supabase también es solo HTTPS. | `vercel.json` |
| 5 | Formularios contra inyección y abuso | **Hecho.** La base recibe los datos como datos (nunca como órdenes), cada función revisa lo que llega, y todo texto que escribe la gente se muestra «escapado» (no puede volverse código). Topes contra abuso en registro por enlace, inscripción, entrenamiento e invitaciones. | `supabase/schema.sql`, `app/util.js` (`esc`) |
| 6 | Copias de seguridad automáticas con restauración comprobada | **Listo para encender.** El plan gratis de Supabase **no** trae copias automáticas. Opción gratis: cada noche GitHub saca una copia cifrada, la regresa en una base vacía y comprueba que esté completa; la guarda 30 días. | `.github/workflows/respaldo.yml`, `docs/RESPALDO.md` |
| 7 | Control de acceso por roles | **Listo para encender.** Encargado (dueño), administradores de liga con permisos uno por uno, administrador de equipo, jugador y visitante. La base lo revisa en cada acción. | `supabase/schema.sql` (`is_league_admin`, `is_admin`) |
| 8 | Subida de archivos con límites | **Hecho / listo.** Solo fotos JPG, PNG o WEBP (y PDF en documentos de la liga), con tope de tamaño en la app y en la base: fotos 1 a 2 MB, actas y comprobantes 5 MB, documentos 10 MB. | `supabase/schema.sql` (almacenes), `app/cloud.js` (`checkImage`) |
| 9 | Cabeceras de seguridad del navegador | **Hecho.** Reglas de qué puede cargar la página (solo sus propios archivos y las librerías conocidas), cámara y micrófono solo para la propia página, sin ubicación ni pagos, y la app no se deja meter dentro de otra página (salvo la tabla para incrustar). Probado en `tests/revision/csp.html`. | `vercel.json` |
| 10 | Errores sin detalles internos | **Hecho.** Cada error de la base se cambia por un mensaje claro en español; si no se reconoce, sale «No se pudo completar» sin detalles. Las funciones del servidor tampoco devuelven detalles. | `app/cloud.js` (`friendly`) |
| 11 | Librerías al día y sin fallas conocidas | **Hecho.** Se actualizó la de cuentas (supabase-js 2.45.4 → 2.50.0) por un aviso de seguridad leve; las demás no tienen avisos. Todas van con versión fija y GitHub avisará solo si sale una falla. | `dependencias/package.json`, `.github/dependabot.yml` |
| 12 | Administradores con verificación en dos pasos | **Listo para encender.** En Mi cuenta, «Activar verificación en dos pasos» con Google Authenticator (gratis en Supabase). Quien la activa, cada vez que entra escribe su código; sin él la base no le deja administrar nada, aunque sepan su contraseña. | `app/seguridad.js`, `supabase/schema.sql` (`mfa_ok`) |

## Al activar la base (pasos en el panel de Supabase, gratis)
1. **Authentication > Sign In / Providers > Email**: «Minimum password length» en **8**.
2. **Authentication > Rate Limits**: «sign-ups and sign-ins» en **25 cada 5 minutos por IP** (≈ 5 por minuto). Es el tope del servidor; el de la app es por correo.
3. **Authentication > Multi-Factor**: dejar **TOTP (App Authenticator)** encendido (viene encendido).
4. Correr `supabase/schema.sql` y luego `supabase/verificar.sql` (todo OK) y **Advisors > Security** (sin errores).
5. Copias: en GitHub, Settings > Secrets and variables > Actions, poner `SUPABASE_DB_URL` y `RESPALDO_CLAVE` (ver `docs/RESPALDO.md`). El trabajo programado de GitHub solo corre desde la rama principal (`main`), así que ese día el archivo del trabajo tiene que estar ahí.
6. Recomendado antes de vender: que el repositorio sea **privado** (hoy el código se puede leer; no hay claves, pero es el producto).

## Lo que no da el plan gratis (dicho claro)
- **Copias automáticas de Supabase**: solo en planes de paga. Se cubre con la copia diaria de GitHub.
- **Revisar contraseñas filtradas** (avisar si la contraseña salió en una filtración): solo en planes de paga.
- **Bloquear una cuenta tras muchos intentos desde cualquier lugar**: Supabase gratis pone tope por conexión (IP), no por cuenta. La app añade el tope por correo en cada aparato.
- **Fotos**: la copia de la base guarda la lista de fotos, no las fotos.

## Cómo se revisa
- `sh tests/run_all.sh` (base, permisos, dos pasos, copias, versiones, secretos).
- En una vista previa: `tests/revision/csp.html` prueba que las reglas del navegador no bloqueen nada de la app (letra, cuentas, lector de códigos, lectura de actas, video, voz).
