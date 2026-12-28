# Llamadas por WhatsApp que contesta el bot de la liga (28-dic-2026)

Estado: investigado, **sin programar todavía**. Nada abierto, contratado ni pagado.

## Lo que cobra cada parte
| Parte | Costo | Fuente (leída 28-dic) |
|---|---|---|
| La llamada que hace la persona por WhatsApp | Gratis para la persona y para la liga | Meta, Calling API Pricing: «All user-initiated calls are free» |
| Mensajes que el bot contesta por escrito dentro de 24 h | Gratis (ventana de atención) | Meta, precios de la plataforma |
| Escuchar y hablar (servidor nuestro) | Ver abajo: aquí está el problema | — |

## Requisitos de Meta
- El número debe estar en la Cloud API. **Un número que siga en la app WhatsApp Business (convivencia) no recibe llamadas por la API**: la tabla de Meta marca las llamadas como no disponibles para números en convivencia. → Cada liga necesita **un chip aparte** solo para el bot (o su número deja de servir en la app).
- Límite de mensajes de al menos **2,000 destinatarios al día**. Una cuenta nueva empieza en 250. Sube a 2,000 de dos formas: verificar el negocio con Meta (gratis), o mandar 2,000 mensajes de plantilla en 30 días (esos sí se cobran). Si todas las ligas quedan en **una sola cuenta de negocio de Metra**, se verifica una vez y el límite sirve para todas (el límite es por cuenta de negocio, compartido entre sus números).
- Verificación del negocio: pide documentos con el nombre legal (en México normalmente la Constancia de Situación Fiscal del SAT) y comprobante de domicilio. Una liga que no está dada de alta puede ir bajo la cuenta de Metra. Lista exacta de documentos para México: sin confirmar.
- Forma de pago o línea de crédito guardada en la cuenta (lo pide la FAQ de llamadas), aunque las llamadas que recibe no se cobran.

## El problema: la parte que escucha y habla
WhatsApp entrega la llamada como WebRTC (lo mismo que una videollamada de navegador). Hace falta un programa siempre prendido que conteste esa conexión, pase la voz a texto, le pregunte al motor del asistente y regrese la voz.
Opciones revisadas, ninguna gratis sin peros:
1. **Cloudflare gratis**: voz a texto Whisper ~243 min/día gratis, tráfico 1,000 GB/mes gratis, adaptador de audio a WebSocket disponible. Peros: el plan gratis da 10 ms de procesador por evento; la voz en español gratis (Aura-2-es) alcanza ~3,700 letras al día (unas 20 respuestas); y no está confirmado que el SFU de Cloudflare acepte la conexión de WhatsApp tal como llega (WhatsApp negocia una sola vez).
2. **Servidor gratis de Oracle (Always Free)**: 2 núcleos ARM y 12 GB, 10 TB de tráfico al mes. Ahí correrían la misma voz Piper de la página y Whisper, sin costo por llamada. Peros: Oracle puede recuperar las máquinas que pasan 7 días casi sin uso (un bot esperando llamadas lo está), y al registrarse suele pedir tarjeta (sin confirmar).
3. **Cloudflare de paga** (5 USD al mes por toda la cuenta, no por liga): quita el tope de procesador. Sigue sin confirmar lo del punto 1 sobre la conexión.

## Comparación: número normal (Twilio, México)
6.25 USD/mes por número + 0.01 USD/min + 0.02 USD por pregunta reconocida; voz básica gratis. Unos 124 pesos al mes por liga más ~1 peso por llamada (dólar a 19.84). Pide INE y comprobante de domicilio de la zona de la lada, de menos de 3 meses. Los números móviles no sirven para bots.

## Descartado
- Android con chip: una app normal no puede hablar dentro de una llamada de chip.
- Pruebas gratis de Twilio (30 días, solo números verificados) y Telnyx (5 USD de crédito): son temporales.
