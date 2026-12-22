// Fotos reales de la entrada. Cada liga puede traer las suyas en `league.entrada`
// con la misma forma; lo que falte se toma de aquí. Crédito y licencia: img/CREDITOS.md
//   aerea.circulo  [x, y, radio] del círculo central, en fracción del ancho y alto de la foto (radio: del ancho)
//   pasto.x        punto de la foto que queda en el borde izquierdo del celular (0 a 1)
export const TOMAS = {
  aerea: { src: "https://images.unsplash.com/photo-1517747614396-d21a78b850e8?auto=format&fit=max&q=80&w=1600", medida: [2250, 4000], circulo: [.5, .4995, .088] },
  pasto: { src: "https://images.pexels.com/photos/16826134/pexels-photo-16826134.jpeg?auto=compress&cs=tinysrgb&w=1600", medida: [4000, 6000], x: .35 },
};
export const tomasDe = (L) => ({ aerea: { ...TOMAS.aerea, ...(L.entrada || {}).aerea }, pasto: { ...TOMAS.pasto, ...(L.entrada || {}).pasto } });
