// El armado fuera del celular: se pide aquí y lo hace la nube (cloudflare/nube.js) con el mismo código. Se puede cerrar la página o apagar la pantalla; al terminar llega un aviso.
// Si la nube no está (otro sitio, sin internet, o ya se usó lo gratis del día) contesta null y el video se arma en el aparato, como siempre.
const A = "api/videos", pide1 = (u, o) => fetch(u, { cache: "no-store", ...o }).then(async (r) => (/json/.test(r.headers.get("content-type") || "") ? { ok: r.ok, http: r.status, ...(await r.json()) } : null)).catch(() => null);
const K = (L) => "estudio-turnos-" + (L.id || "liga"), lee = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
// Lo que ya salió: el turno más adelantado manda, para que dos videos pedidos juntos no salgan iguales
export const turno = (t) => { try { return JSON.parse(t).n || 0; } catch (e) { return -1; } };
const anota = (L, t) => { if (t && turno(t) > turno(lee(K(L)))) try { localStorage.setItem(K(L), t); } catch (e) { /* sin almacenamiento */ } };

export const estado = () => pide1(A).then((r) => (r && r.ok && r.hay ? r : null));
export const uno = (id) => pide1(`${A}/${id}`);
export const borra = (id) => pide1(`${A}/${id}`, { method: "DELETE" });
// El escudo que subió la liga puede ser un archivo de este aparato: se manda junto
async function suelto(u) { if (!u || !/^(blob:|data:)/.test(u)) return u || null; if (u.startsWith("data:")) return u; const b = await (await fetch(u)).blob(); return new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = () => ok(null); f.readAsDataURL(b); }); }
export async function pide({ L, Ts, ...o }) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return null;
  try { const { pag, ...Li } = L; void pag; const r = await pide1(A, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ L: Li, Ts, ahora: Date.now(), turnos: lee(K(L)), ...o, escudo: await suelto(o.escudo) }) }); return r && r.ok && r.id ? r : null; } catch (e) { console.warn("nube:", e); return null; }
}
// Espera a que termine. va(estado): se llama cada vez que cambia. Devuelve { listo, ... } o null si falló
export async function espera(id, va = () => {}, senal) {
  for (let mal = 0; ;) { if (senal && senal.aborted) return null; const t = await uno(id); if (t && t.ok) { mal = 0; if (t.estado === "listo") return t; if (t.estado === "fallo") return null; va(t); } else if ((t && t.http === 404) || ++mal > 40) return null; await new Promise((ok) => setTimeout(ok, 3500)); }
}
// Trae el video terminado, con la misma forma que entrega director.js. Baja por tramos: si la señal se corta, sigue donde iba
const TRAMO = 2e6;
async function tramo(u, a, z) {
  for (let k = 0; ; k++) try { const r = await fetch(u, { headers: { range: `bytes=${a}-${z}` } }); if (!r.ok) throw new Error("no llegó el video"); const b = await r.blob(); if (r.status === 206 && b.size !== z - a + 1) throw new Error("llegó incompleto"); return { b, todo: r.status !== 206 }; } catch (e) { if (k > 4) throw e; await new Promise((ok) => setTimeout(ok, 600 * (k + 1))); }
}
export async function trae(t, L, va = () => {}) {
  const u = `${A}/${t.id}/video`, i = t.info, P = [], n = Math.ceil(t.tam / TRAMO); let hechos = 0, todo = null, sig = 0;
  const jala = async () => { while (sig < n && !todo) { const k = sig++, q = await tramo(u, k * TRAMO, Math.min(t.tam, (k + 1) * TRAMO) - 1); if (q.todo) todo = q.b; else P[k] = q.b; va(++hechos / n); } };
  await Promise.all([jala(), jala(), jala()]); const b = new Blob(todo ? [todo] : P, { type: i.mime || "video/mp4" }); if (b.size !== t.tam) throw new Error("llegó incompleto"); if (L) anota(L, i.turnos); return { ...i, blob: b, nube: t.id };
}

// ---------- avisos ----------
export const sePuedeAvisar = () => typeof Notification === "function" && "serviceWorker" in navigator && typeof PushManager === "function";
export const avisa = () => sePuedeAvisar() && Notification.permission === "granted";
// Pide el permiso (tiene que ser al tocar un botón) y apunta este aparato. Devuelve "si", "no" (lo negó) o null (no se puede aquí)
export async function avisame() {
  if (!sePuedeAvisar()) return null; try {
    const p = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission; if (p !== "granted") return "no";
    const k = await pide1("api/avisos"); if (!k || !k.llave) return null; const g = await navigator.serviceWorker.ready, ll = Uint8Array.from(atob(k.llave.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)); let s = await g.pushManager.getSubscription();
    if (s) { const a = s.options && s.options.applicationServerKey, x = a && new Uint8Array(a); if (x && (x.length !== ll.length || x.some((v, i) => v !== ll[i]))) { await s.unsubscribe(); s = null; } } s ||= await g.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: ll });
    const r = await pide1("api/avisos", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ punto: s.endpoint }) }); return r && r.ok ? "si" : null;
  } catch (e) { console.warn("avisos:", e); return null; }
}
// Cuando lo armó el propio aparato y la página quedó tapada: el aviso lo pone la misma página
export async function avisoLocal(titulo, cuerpo) { if (!avisa()) return; try { const g = await navigator.serviceWorker.ready; await g.showNotification(titulo, { body: cuerpo, icon: "icons/icon-192.png", badge: "icons/icon-192.png", tag: "video" }); } catch (e) { /* sin avisos */ } }
