// Conexión a la base de datos (Supabase). Mientras esté vacío, la app funciona como antes, sin cuentas.
//   url: "https://xxxx.supabase.co"   key: la clave pública "anon" (es segura aquí; NUNCA la "service_role")
//   url: "demo"  -> modo de prueba: cuentas y votos se guardan solo en este navegador.
// Versión de presentación de la Liga Reforma: "demo". Al conectar la base real se cambia por la url y la clave pública.
export const CLOUD = { url: "demo", key: "" };

// Versión de presentación: deja cargada la liga con sus torneos y tres accesos de muestra. Con las cuentas reales se pone en false.
export const MUESTRA = true;

// Liga dueña de esta página (sus datos publicados están en data/liga/reforma.json).
export const LIGA = { id: "liga-reforma-tijuana", archivo: "reforma.json" };

// Zona horaria de la cancha: en ella se muestran y se capturan las fechas y horas.
export const ZONA = "America/Tijuana";

// Funciones que esta liga no usa. El código se conserva; con false no se ve en ninguna pantalla.
//   planes: contratación, precios y altas de otras ligas. Es asunto entre nosotros y la liga: el cliente no lo ve.
//   videoPartidos: transmisión en vivo, grabación, jugadas y estadísticas (app/video-partido). Al prenderla, poner también VIDEO_PARTIDOS = true en sw.js. Ver docs/VIDEO-PARTIDOS.md.
export const FUNCIONES = { asistencia: false, planes: false, videoPartidos: false };

// Lectura automática de actas (opcional). Déjalo vacío para capturar a mano o leer en el celular.
//   server: dirección de tu servicio de lectura (ver docs/ACTAS.md). No es un secreto: la autenticación va con la sesión de cada usuario.
export const OCR = { server: "" };

// Asistente de preguntas de la página pública (opcional). Vacío = respuestas locales por reglas, sin costo.
//   server: dirección de tu servicio con modelo de lenguaje (ver docs/ASISTENTE.md). El servicio debe llamar a chat_take (tope diario) antes de cada respuesta.
export const CHAT = { server: "" };
