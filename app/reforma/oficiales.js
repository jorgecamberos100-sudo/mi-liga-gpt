// Los amistosos se muestran en la página como un torneo más, pero no son una división: no cuentan en «cuántas categorías hay»,
// ni en los resúmenes de toda la liga, ni en los comerciales y noticieros de toda la liga (sí se les puede hacer el suyo, eligiéndolos).
export const amistoso = (T) => /amistos/i.test((T && T.nombre) || "");
export const oficiales = (Ts) => { const o = (Ts || []).filter((t) => t && !amistoso(t)); return o.length ? o : (Ts || []).filter(Boolean); };
