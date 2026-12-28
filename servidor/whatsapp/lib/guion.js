// Cómo va una llamada: saluda diciendo que es un asistente automático, contesta con el motor de la página, se despide.
// Solo usa lo público de la liga (el motor no tiene nada privado).
const ADIOS = /\b(adios|bye|hasta luego|nos vemos|es todo|eso es todo|ya no|nada mas|colgar|cuelga)\b/;
const plano = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
// Para que la voz no lea mal: "F.C." -> "efe ce", siglas cortas en mayúsculas como palabra ("MAV" -> "Mav").
export function paraVoz(t) {
  return String(t || "").replace(/\b1(ra|era)\b/g, "Primera").replace(/\b2da\b/g, "Segunda").replace(/\b3ra\b/g, "Tercera").replace(/\bF\.?\s?C\.?(?=\s|$|[,.;])/g, "efe ce").replace(/\b([A-ZÁÉÍÓÚÑ]{2,4})\b/g, (m) => m[0] + m.slice(1).toLowerCase())
    .replace(/https?:\/\/\S+/g, "").replace(/\s{2,}/g, " ").trim();
}
// Palabras que el oído confunde seguido en una llamada.
const OIDO = [[/\bcolador(es)?\b/gi, "goleador$1"], [/\bgoleo\b/gi, "goleo"], [/\bliga reforma\b/gi, "liga"]];
export const corregirOido = (t) => OIDO.reduce((s, [a, b]) => s.replace(a, b), String(t || ""));
export function crearConversacion({ motor, nombreLiga }) {
  let fallas = 0;
  return {
    saludo: () => `Hola, te contesta el asistente automático de ${nombreLiga}. Pregúntame por la tabla, los partidos, el goleo de tu equipo o cómo inscribirte.`,
    async responder(oido) {
      const n = plano(oido).trim();
      if (!n) { fallas++; return { voz: fallas > 1 ? "No te escucho bien. Puedes escribirme por este mismo WhatsApp y te contesto por escrito." : "No te escuché, ¿me lo repites?", colgar: fallas > 2 }; }
      if (ADIOS.test(n)) return { voz: "Con gusto. Que te vaya bien.", colgar: true };
      const r = (await motor()).responder(corregirOido(oido));
      if (!r.entendio) { fallas++; if (fallas > 1) return { voz: paraVoz(r.voz) + " También puedes preguntarme quién va primero o cuándo juega tu equipo.", colgar: false }; }
      else fallas = 0;
      return { voz: paraVoz(r.voz), colgar: false };
    },
    tiempo: () => "Se nos acabó el tiempo de la llamada. Si te falta algo, escríbeme por este mismo WhatsApp. Hasta luego.",
  };
}
// Aviso por escrito cuando no se puede contestar la llamada.
export const AVISOS = {
  ocupado: "Ahorita estoy contestando otras llamadas. Escríbeme aquí tu pregunta y te contesto al momento.",
  dia: "Por hoy ya no puedo contestar más llamadas. Escríbeme aquí tu pregunta y te contesto al momento.",
  persona: "Ya me llamaste varias veces hoy. Escríbeme aquí tu pregunta y te contesto al momento.",
  apagado: "Por ahora contesto solo por escrito. Escríbeme tu pregunta.",
};
// Texto para WhatsApp escrito: lo del motor más los botones como enlaces.
export function textoEscrito(r) {
  const extra = (r.acciones || []).filter((a) => /^https:\/\//.test(a.href)).map((a) => `${a.etiqueta}: ${a.href}`);
  return [r.texto, ...extra].join("\n");
}
