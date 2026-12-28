// Una sola foto: la que el jugador sube en su perfil del equipo sale en su tarjeta y también en su credencial de la liga.
// La liga puede cambiarla cuando quiera; si la credencial ya tenía foto, la nueva espera su visto bueno.
import { esc } from "./util.js";
import { api, friendly } from "./cloud.js";

export const FALLO = "Tu foto quedó en tu tarjeta, pero no llegó a tu credencial. Abre tu perfil y guarda otra vez.";
const unas = (x) => x.map((l) => l.league).join(" y ");

// Quién va a ver la foto, dicho antes de subirla.
export function aviso(ligas) {
  const si = ligas.filter((l) => l.linked), no = ligas.filter((l) => !l.linked), base = "tu equipo y quien abra la página de tu equipo";
  if (si.length) return `Una sola foto para tu tarjeta del equipo y tu credencial de ${unas(si)}. Al subirla aceptas que la vean ${base}, y también la administración de la liga, que la imprime en tu credencial.`;
  return `Tu foto sale en tu tarjeta. Al subirla aceptas que la vean ${base}.${no.length ? ` Si unes tu registro de ${unas(no)}, también la verá la administración de la liga, que la imprime en tu credencial.` : ""}`;
}

const ESTADO = {
  none: "Todavía no tiene foto. La que subas aquí queda lista en tu credencial.",
  player: "Ya lleva tu foto. Si la cambias, la liga puede tener que aprobar la nueva.",
  league: "Lleva la foto que tomó la liga. Si subes otra, la liga decide cuál queda.",
  review: "La liga todavía está por revisar la foto nueva que mandaste.",
};
export const campos = (ligas) => ligas.map((l, i) => (l.linked
  ? `<div class="lig-f"><b>Tu credencial de ${esc(l.league)}</b><p class="hint">${ESTADO[l.photo]}</p></div>`
  : `<div class="lig-f"><b>Usarla también en tu credencial de ${esc(l.league)}</b><p class="hint">Escribe tus datos como los tiene la liga. Si todavía no te registran, déjalo en blanco.</p>
      <label>Nombre completo<input name="ln${i}" maxlength="80" autocomplete="name"></label><label>Fecha de nacimiento<input name="lb${i}" type="date" max="${new Date().toISOString().slice(0, 10)}"></label></div>`)).join("");

// Une el registro de la liga con este jugador, si escribió sus datos. Devuelve cómo quedaron sus ligas.
export async function unir(c, t, pid, fd) {
  const ligas = await api.photoRosters(c, t, pid).catch(() => []);
  for (const [i, l] of ligas.entries()) {
    const nm = String(fd.get("ln" + i) || "").trim(), bd = fd.get("lb" + i); if (l.linked || (!nm && !bd)) continue;
    if (!nm || !bd) throw new Error("roster:not_found");
    Object.assign(l, { player_id: await api.linkRoster(c, t, pid, l.league_id, nm, bd), linked: true, photo: "none", recien: true });
  }
  return ligas;
}

// Manda la foto a las credenciales. Sin foto nueva, manda la que ya estaba en su perfil a las que todavía no tienen.
export async function mandar(c, t, pid, ligas, nueva, actual, original) {
  const van = ligas.filter((l) => l.linked && (nueva || l.recien || l.photo === "none")); if (!van.length) return "";
  let blob = nueva; if (!blob) { if (!/^(https:|data:image\/)/.test(actual || "")) return ""; try { blob = await (await fetch(actual)).blob(); } catch (e) { return ""; } }
  try {
    const r = []; for (const l of van) r.push(await api.sharePhoto(c, t, pid, l.league_id, l.player_id, blob, nueva && original));
    return r.includes("review") ? "Foto guardada en tu tarjeta. La liga revisará la nueva para tu credencial." : "Foto guardada en tu tarjeta y en tu credencial";
  } catch (e) { console.error(friendly(e), e); return FALLO; }
}

// El administrador del equipo registra a un jugador en la liga y dice quién es: su foto se va con el registro.
// Si la tomó en ese momento con la cámara (nueva), se va esa, con su original.
export async function conRegistro(c, t, rid, pid, nueva, original) {
  await api.delegateLink(c, t, rid, pid);
  const [ligas, perfiles] = await Promise.all([api.photoRosters(c, t, pid), api.profiles(c)]), p = perfiles.find((x) => x.player_id === pid);
  return mandar(c, t, pid, ligas, nueva || null, p && p.photo_url, original);
}
