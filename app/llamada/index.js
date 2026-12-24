// Botón «Llamar al asistente» con carga diferida: este módulo es lo único que se importa
// al pintar la página. La pantalla, la voz y el motor (pantalla.js, respuestas.js,
// llamada.css) se descargan recién cuando alguien pica el botón, y el micrófono solo
// se abre al picar «Llamar» dentro de la pantalla.
//
// Uso (lo monta quien pinta la página pública; obtenerContexto se llama al picar, para
// pasar los datos públicos frescos de esa liga):
//   const { montarBotonLlamar } = await import("./llamada/index.js");
//   montarBotonLlamar(el, () => ({ datos, liga: { nombre, telefono, whatsapp, ubicacion,
//     costos, inscripcion, contacto, torneos: [{ nombre, equipos }] } }));
// En `liga` va SOLO lo que la liga ya publicó; lo no publicado se deja fuera y el
// asistente lo dice sin inventar. Ver docs/LLAMADA-ASISTENTE.md.

const TELEFONO_SVG = `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg>`;

function estilosBoton() {
  if (document.getElementById("llamada-boton-css")) return;
  const s = document.createElement("style");
  s.id = "llamada-boton-css";
  // Mismas variables de la página: sigue el claro/oscuro y los colores de la liga.
  s.textContent = `.llamada-boton{display:inline-flex;align-items:center;gap:9px;min-height:48px;min-width:44px;
    padding:12px 20px;font:inherit;font-weight:800;font-size:16px;cursor:pointer;border-radius:10px;
    border:1px solid transparent;background:var(--naranja,var(--red-soft,#ef3b44));color:#0a0a0a}
    .llamada-boton[disabled]{opacity:.65;cursor:wait}
    .llamada-boton:focus-visible{outline:3px solid var(--naranja,var(--red-soft,#ef3b44));outline-offset:2px}`;
  document.head.appendChild(s);
}

// Abre la llamada directamente (descarga la pantalla en ese momento).
// ctx = { datos, liga } como arriba. Devuelve { cerrar, cerrada, elemento }.
export async function abrirLlamada(ctx, opciones = {}) {
  const { abrirPantalla } = await import("./pantalla.js");
  return abrirPantalla(ctx, opciones);
}

// Monta el botón dentro de `el`. obtenerContexto puede devolver el contexto o una promesa.
// opciones: { etiqueta, onError }. Devuelve { boton, destruir }.
export function montarBotonLlamar(el, obtenerContexto, opciones = {}) {
  estilosBoton();
  const boton = document.createElement("button");
  boton.type = "button";
  boton.className = "llamada-boton";
  boton.innerHTML = TELEFONO_SVG + `<span></span>`;
  boton.querySelector("span").textContent = opciones.etiqueta || "Llamar al asistente";
  boton.setAttribute("aria-haspopup", "dialog");
  let abriendo = false;
  boton.onclick = async () => {
    if (abriendo) return;
    abriendo = true; boton.disabled = true; boton.setAttribute("aria-busy", "true");
    try {
      const ctx = typeof obtenerContexto === "function" ? await obtenerContexto() : obtenerContexto;
      await abrirLlamada(ctx, opciones);
    } catch (e) {
      console.error(e);
      if (opciones.onError) opciones.onError(e);
    } finally {
      abriendo = false; boton.disabled = false; boton.removeAttribute("aria-busy");
    }
  };
  el.appendChild(boton);
  return { boton, destruir: () => boton.remove() };
}
