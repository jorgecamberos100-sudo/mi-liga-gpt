# Bot de WhatsApp de Mi Liga (llamadas y mensajes) — APAGADO

Contesta con los datos públicos de la liga (el mismo motor que el chat de la página, `app/asistente/motor.js`).
- **Mensajes escritos**: contesta al momento. Gratis (respuesta dentro de 24 h).
- **Llamadas de WhatsApp**: saluda diciendo que es un asistente automático, escucha, contesta con voz y cuelga al despedirse. Gratis por parte de Meta.
- Nunca da datos privados: el motor solo tiene lo publicado (tabla, partidos, goleo, cancha, inscripciones).

Corre en cualquier máquina con Node 20 o más (primer lugar sugerido: Oracle Always Free, 2 núcleos ARM y 12 GB). No depende de Oracle: es un programa normal de Node.

## Topes (para que un abuso no cargue el servidor)
`TOPE_DIA` llamadas por liga al día (150), `TOPE_A_LA_VEZ` (3), `TOPE_MINUTOS` por llamada (4), `TOPE_PERSONA` llamadas de un mismo número al día (5).
Al pasar un tope no contesta la llamada y le escribe a la persona que pregunte por escrito. Nada se cobra: Meta no cobra las llamadas que entran.

## Variables (en el servidor, NUNCA en el repositorio: es público)
- `WA_TOKEN` (token de la app de WhatsApp), `WA_APP_SECRET` (para revisar la firma de cada aviso), `WA_VERIFY` (palabra para dar de alta el aviso).
- `LIGAS`: `{"<phone_number_id>": {"nombre": "Liga Reforma Tijuana", "datos": "https://<página>/ligas/liga-reforma-tijuana/liga.json"}}` — una entrada por liga (un chip por liga).
- `ENCENDIDO=1` para contestar llamadas. Sin él, rechaza la llamada y avisa por escrito.
- Voz: `SHERPA_BIN`, `SHERPA_LIB`, `VOZ_MODELO`, `VOZ_TOKENS`, `VOZ_DATOS`, `OIR_ENCODER`, `OIR_DECODER`, `OIR_TOKENS` (programas de sherpa-onnx). La voz es una pieza intercambiable (`lib/voz.js`, dos funciones: `hablar` y `oir`).

## Pasos para encender (nada de esto se ha hecho)
1. Chip aparte por liga (un número que siga en la app WhatsApp Business no recibe llamadas por la API).
2. Cuenta de negocio de Meta (una sola, la de Metra, para todas las ligas), verificada para llegar a 2,000 destinatarios al día. Forma de pago guardada (lo pide Meta para llamadas).
3. App de Meta con WhatsApp: registrar el número, encender las llamadas en el número, suscribir los avisos `calls` y `messages` a `https://<servidor>/whatsapp`.
4. Servidor: `npm install` aquí, variables, `npm start`.

## Probado y no probado
- Probado aquí (`npm test`, 7 pruebas): firma de Meta, alta del aviso, lectura de avisos, topes, conversación con el motor y la liga real, respuesta escrita, llamada apagada, oído que detecta cuándo la persona termina de hablar, audio y WAV.
- **No probado**: la llamada real con WhatsApp (werift y opusscript no se pudieron instalar aquí; la red no deja npm), la negociación con la oferta de WhatsApp, el audio de ida y vuelta, cortes y que se pueda interrumpir al bot.
