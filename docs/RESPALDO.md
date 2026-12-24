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
