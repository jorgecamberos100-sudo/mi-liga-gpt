// Configuración de la app. Lo que cambia de una liga a otra vive en un solo lugar: ligas/<liga>/liga.json
// (nombre, escudo, colores, torneos, equipos, conexión). Para poner otra liga: node herramientas/poner-liga.mjs <liga>
import { MARCA } from "./liga.js";

// Conexión a la base de datos (Supabase).
//   url: "demo"  -> versión de presentación: las cuentas y los cambios se guardan solo en este navegador.
//   url: "https://xxxx.supabase.co"   key: la clave pública "sb_publishable_..." (puede estar aquí; NUNCA la secreta ni la "service_role")
//   alta: true   -> las cuentas con correo se crean con la función "alta" (ver supabase/LEEME.md)
//   google: true -> muestra el botón de Google (hay que activarlo antes en Supabase)
export const CLOUD = { alta: false, google: false, ...MARCA.conexion };

// Liga dueña de esta página y la carpeta donde están su archivo, su escudo, sus iconos y su video.
export const LIGA = { id: MARCA.id, carpeta: new URL("../ligas/" + MARCA.id + "/", import.meta.url).href };
export { MARCA };

// Versión de presentación (url "demo"): deja cargada la liga con sus torneos y tres accesos de muestra. Con las cuentas reales no se usa.
export const MUESTRA = true;

// Zona horaria de la cancha: en ella se muestran y se capturan las fechas y horas.
export const ZONA = MARCA.zona;

// Funciones que esta liga no usa. El código se conserva; con false no se ve en ninguna pantalla.
//   planes: contratación, precios y altas de otras ligas. Es asunto entre nosotros y la liga: el cliente no lo ve.
export const FUNCIONES = { asistencia: false, planes: false, ...MARCA.funciones };

// Lectura automática de actas (opcional). Déjalo vacío para capturar a mano o leer en el celular.
//   server: dirección de tu servicio de lectura (ver docs/ACTAS.md). No es un secreto: la autenticación va con la sesión de cada usuario.
export const OCR = { server: "" };

// Asistente de preguntas de la página pública (opcional). Vacío = respuestas locales por reglas, sin costo.
//   server: dirección de tu servicio con modelo de lenguaje (ver docs/ASISTENTE.md). El servicio debe llamar a chat_take (tope diario) antes de cada respuesta.
export const CHAT = { server: "" };
