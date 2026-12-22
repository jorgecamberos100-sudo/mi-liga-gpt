// Mi Liga — configuración única de la app.
// El nombre del producto vive SOLO aquí; toda la app lo lee de este archivo.
export const APP_NAME = "Mi Liga";
export const APP_TAGLINE = "La página web y la plataforma de tu liga, en un solo lugar";

// Conexión a la base de datos (Supabase). Fase 1 trabaja en modo de prueba local:
// todo se guarda en este navegador y funciona sin señal después de la primera visita.
// En Fase 2 aquí van la URL y la clave publicable (nunca una clave secreta).
export const CLOUD = { url: "", key: "" };

// Lectura automática de actas (opcional, fases posteriores). Vacío = captura a mano.
export const OCR = { server: "" };

// Acceso con celular y código por SMS: PREPARADO pero APAGADO (cada SMS cuesta).
// No se envía nada hasta que George lo pida y se conecte el proveedor en Fase 2.
export const SMS_AUTH_ENABLED = false;

// Notificaciones: ninguna al abrir; el permiso se pedirá solo en su momento (Fase 2+).
export const NOTIFICATIONS_ENABLED = false;

// Asistente de preguntas (opcional, fases posteriores). Vacío = sin asistente.
export const CHAT = { server: "" };
