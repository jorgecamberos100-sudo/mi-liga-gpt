# Que nada se pierda: respaldo y recuperación

## Lo que ya hace la app
- **Dar de baja no borra**: el registro del jugador y todo su historial se quedan. Si regresa, vuelve a usar el mismo.
- **Unir dos registros se puede deshacer**, y cada cambio importante queda en la bitácora con quién y cuándo.
- **Ajustes, Respaldo**: el encargado baja una copia completa de su liga (jugadores, historial, torneos, partidos, sanciones, finanzas y sus uniones). La app le avisa cuando ya pasó una semana.
- Lo único que borra de verdad es «Borrar sus datos personales», cuando el jugador lo pide: es su derecho.

## Lo que da la cuenta gratis de Supabase (revisado el 23 de diciembre de 2026)
- **No incluye respaldos automáticos.** Son de los planes de paga; en el gratis, Supabase recomienda bajar la copia uno mismo cada cierto tiempo. https://supabase.com/docs/guides/platform/backups
- Las **fotos** no entran en ningún respaldo de la base, ni en los de paga.
- Un proyecto gratis **se pausa** si pasa alrededor de una semana casi sin uso. Avisan antes por correo y se puede reactivar durante un año. https://supabase.com/docs/guides/platform/free-project-pausing

## Cómo regresar una copia
1. En Supabase, SQL Editor, con la base ya cargada (`supabase/schema.sql`).
2. `select restore_league('<contenido del archivo>'::jsonb, '<id de la cuenta del encargado>');`

No pisa nada: lo que ya existe se queda y solo se agrega lo que falta. Las fotos se vuelven a tomar si se perdieron.
Se prueba en `tests/db/test_historial.py` («Respaldo»).

## Copia automática diaria, gratis (agregada el 24 de diciembre de 2026)
Como Supabase gratis no saca copias, las saca GitHub (gratis): `.github/workflows/respaldo.yml`.
- **Cada noche** (3 de la mañana en Tijuana) saca una copia de **toda la base** (tablas de la app, cuentas con su verificación en dos pasos y la lista de archivos guardados), **cifrada** con una frase que solo tú tienes.
- **La comprueba sola**: la regresa en una base vacía y cuenta que cada tabla tenga las mismas filas. Si algo no coincide, el trabajo sale en rojo y GitHub te avisa por correo.
- La guarda **30 días** en GitHub (Actions > Respaldo de la base > la corrida del día > Artifacts).
- Para encenderla: en GitHub, Settings > Secrets and variables > Actions, crea `SUPABASE_DB_URL` (en Supabase: Connect > Session pooler, con la contraseña de la base) y `RESPALDO_CLAVE` (una frase larga; guárdala en tu gestor de contraseñas: sin ella la copia no abre).
- Las **fotos** siguen fuera de la copia (la lista sí va; los archivos no). El respaldo de Ajustes de cada liga y el «Respaldo» de arriba siguen igual.

### Regresar una de estas copias
1. Baja el archivo `respaldo-AAAA-MM-DD.dump.gpg` de la corrida que quieras.
2. `gpg -d respaldo-AAAA-MM-DD.dump.gpg > r.dump` (pide la frase).
3. En un proyecto de Supabase **nuevo y vacío**: `pg_restore -d "<dirección Session pooler>" --no-owner --no-privileges r.dump`. Después corre `supabase/verificar.sql`.
4. Para probar sin tocar nada: `PRUEBA=<una base vacía> CLAVE=<frase> sh herramientas/comprobar-respaldo.sh r.dump.gpg conteo.txt`.

Se prueba en `tests/db/test_respaldo.py` (saca la copia, comprueba que va cifrada, la regresa completa en una base vacía y detecta si falta algo o si la frase es otra).
