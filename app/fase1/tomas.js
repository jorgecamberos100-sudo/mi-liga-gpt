// Fotos reales de la entrada. Cada liga puede traer las suyas en `league.entrada`
// con la misma forma; lo que falte se toma de aquí. Crédito y licencia: img/CREDITOS.md
//   aerea.circulo  [x, y, radio] del círculo central, en fracción del ancho y alto de la foto (radio: del ancho)
//   pasto.centro   punto [x, y] de la foto que se queda en medio si hay que recortar
//   pasto.balon    punto [x, y] del balón: de ahí arranca la cámara al bajar al pasto
// La foto del pasto también se cambia desde Ajustes: se guarda en el celular y manda sobre estas.
export const TOMAS = {
  aerea: { src: "https://images.unsplash.com/photo-1517747614396-d21a78b850e8?auto=format&fit=max&q=80&w=1600", medida: [2250, 4000], circulo: [.5, .4995, .088] },
  pasto: { src: "https://images.pexels.com/photos/16826134/pexels-photo-16826134.jpeg?auto=compress&cs=tinysrgb&w=1600", medida: [4000, 6000], centro: [.62, .5], balon: [.5, .53] },
};
export const tomasDe = (L) => ({ aerea: { ...TOMAS.aerea, ...(L.entrada || {}).aerea }, pasto: { ...TOMAS.pasto, ...(L.entrada || {}).pasto } });

const CAJA = "mi-liga-fotos", CLAVE = "foto-del-pasto";
/* La foto que la liga puso en Ajustes, o null. */
export async function fotoPropia() {
  try {
    const r = await (await caches.open(CAJA)).match(CLAVE); if (!r) return null;
    const src = URL.createObjectURL(await r.blob()), i = new Image(); i.src = src; await i.decode();
    return { src, medida: [i.naturalWidth, i.naturalHeight], centro: [.5, .5], balon: [.75, .57] };
  } catch (e) { return null; }
}
export async function guardarFoto(archivo) { await (await caches.open(CAJA)).put(CLAVE, new Response(archivo, { headers: { "Content-Type": archivo.type || "image/jpeg" } })); }
