# Actas desde foto

Estado: **implementado y probado** en modo demo (navegador) y en las funciones SQL (PostgreSQL local). **No probado** contra un proyecto real de Supabase ni con el OCR real.

## Cómo funciona
1. En el calendario del torneo, el administrador con permiso de **resultados** toca **Acta** en un partido pendiente y sube la foto.
2. La foto original se guarda en el bucket privado `actas` (ruta `<liga>/<partido>/<id>.jpg`). **No hay forma de borrarla ni reemplazarla desde la app**: las políticas de storage solo permiten subir y leer. Descartar un acta solo cambia su estado; la imagen se conserva.
3. Se obtiene un borrador de tres maneras (todas devuelven texto o captura):
   - **A mano**: se escribe el marcador y los eventos mirando la foto. Siempre disponible.
   - **Pegar o escribir el texto del acta** y tocar «Interpretar texto». El intérprete (`app/ocr/parse.js`) entiende líneas como `Marcador: 2 - 1`, `Gol: Pepe (Rayos)`, `Amarilla: Tito - Lobos`, y avisa de todo lo dudoso.
   - **Leer con el celular (OCR)**: Tesseract.js dentro del navegador. La foto no sale del teléfono; la primera vez descarga el motor y el idioma desde jsDelivr. *No se probó en el entorno de pruebas (sin red); la letra a mano se lee mal.*
   - **Leer con el servicio**: preparado y apagado, ver abajo.
4. El borrador se guarda (`save_acta_draft`) y **no cambia nada oficial**. Si salió de una lectura o de interpretar un texto, cada dato lleva su casilla y sin marcarlas todas no se confirma. Solo **Confirmar y registrar** (`confirm_acta`) llama a `record_result`, la misma función de la captura manual: mismas reglas (goles de jugadores ≤ marcador, torneo no terminado, permiso de resultados), y el cambio queda en la bitácora.
5. Si el partido ya tiene resultado, confirmar otra acta se rechaza; para corregir se usa «Corregir» en el calendario.

## Privacidad
- El acta puede traer nombres, números y observaciones. El bucket es privado y solo lo leen administradores con permiso de resultados, con enlaces firmados temporales.
- Si usas el **servicio de lectura**, la foto sale hacia ese servicio: elígelo y avisa a tus jugadores en tu aviso de privacidad. Con el OCR del celular no sale.
- Hasta 5 actas pendientes por partido (freno contra abuso).

## Lector con servicio externo (preparado, SIN ACTIVAR)
Está listo en `supabase/functions/leer-acta` y probado con la base local y un proveedor simulado. **No se ha probado con el proveedor real ni con actas reales.** Mientras `OCR.server` esté vacío en `app/config.js`, no se ve en ninguna pantalla.

**Proveedor:** Z.ai, modelo de visión `glm-4.6v-flash`, sin costo en su lista de precios. Según sus términos del 5-dic-2026, por su API no entrena con lo que recibe, salvo lo necesario contra abuso, y guarda lo mínimo para dar el servicio. Procesa en general en Singapur. No publica los límites del nivel gratis: puede saturarse. Hay que volver a leer sus términos antes de encenderlo.

**Reglas**
- La llave vive solo en los secretos de la función (`ZAI_API_KEY`). Nunca en la página ni en el repositorio.
- Datos sensibles nunca. La función pide solo marcador, goles y tarjetas, y descarta cualquier renglón que no tenga esa forma. Se toma nada más la hoja del acta, sin identificaciones.
- La liga lo acepta en Ajustes, en Privacidad. Al marcarlo, el aviso dice que la foto puede leerse con un servicio externo; la base no deja aceptarlo si el aviso no lo dice, ni mandar una foto sin aceptarlo.
- El lector del celular y la captura a mano siguen siempre, también si el servicio se satura.
- Nada se registra solo: cada dato leído lleva su casilla y hay que marcarlas todas.

**Cómo funciona**
1. La app manda `POST {"acta": "<id>"}` con la sesión de quien captura. No manda la foto: la función toma la que ya está guardada, así nadie la usa para leer otra cosa.
2. La base (`acta_read_take`) revisa el permiso de resultados, que el acta esté pendiente, el aviso de privacidad y los topes: 20 por persona cada hora y 80 por liga al día.
3. La función llama al proveedor y responde `{"text": "..."}` o `{"error": "lleno|tope|aviso|apagado|ilegible|foto|sesion|permiso"}`. No guarda ni escribe en su bitácora la foto, el texto ni la llave.

**Para encenderlo (cuando la base verdadera esté activa)**
1. El dueño abre su cuenta de Z.ai, acepta sus términos y saca la llave.
2. En Supabase, Edge Functions > Secrets: `ZAI_API_KEY`. Se publica la función `leer-acta` exigiendo sesión (`verify_jwt = true`).
3. En `app/config.js`: `OCR.server = "https://<proyecto>.supabase.co/functions/v1/leer-acta"`.
4. La liga publica su aviso y marca la casilla en Ajustes.
5. Probar con varias actas reales antes de ofrecerlo.

Cambiar de proveedor solo toca `lectura.js`.

## Pendiente
- Probar el OCR real con actas reales y ajustar el intérprete a su formato.
- Prueba contra Supabase real (subida al bucket, políticas, URLs firmadas).
- Archivos huérfanos: si la subida funciona pero el registro falla, queda una imagen sin acta; no estorba, pero no hay limpieza automática.
- Quien sube un archivo al bucket no pasa por el plan hasta registrar el acta (`create_acta` sí lo valida).
