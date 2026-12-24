// Solicitudes de inscripción: un equipo la manda desde la página, sin cuenta ni contraseña; le llega al encargado y él la acepta o la rechaza. Dos motores con la misma interfaz.
//   requestTeam(l, { team, wants, name, phone, note, accept, version, sitio, secs }) -> { ok } o { error, message }. «sitio» es un campo escondido: solo lo llenan los robots.
import { normName } from "../league/personas.js";

export const real = ({ sb, ok }) => ({
  async requestTeam(l, x) { return ok(await sb.rpc("request_team", { l, d: x })) || { error: "red" }; },
  async teamRequests(l) { return ok(await sb.rpc("team_requests_list", { l })) || { list: [], signup: {} }; },   // { list, signup: { open, until, note }, notice }
  async setSignup(l, s) { ok(await sb.rpc("set_signup", { l, s })); },
  async decideTeamRequest(l, id, x) { return ok(await sb.rpc("decide_team_request", { l, rid: id, yes: !!x.yes, tid: x.tournament || null, charge: !!x.charge })); },
  async deleteTeamRequest(l, id) { ok(await sb.rpc("delete_team_request", { l, rid: id })); },
});

const DEMO = { notice: "Aviso de privacidad de muestra. Tu nombre y tu teléfono se usan solo para responder tu solicitud de inscripción. Antes de abrir inscripciones de verdad, la liga escribe aquí el suyo.", contact: null, version: 0 };
const corta = (v, n) => String(v ?? "").trim().replace(/\s+/g, " ").slice(0, n), tel = (v) => String(v ?? "").replace(/\D/g, "");
// Lo que está mal en lo que mandaron, en palabras. Las mismas reglas que request_team.
export function errores(x) {
  if (corta(x.team, 61).length < 2 || corta(x.team, 61).length > 60) return "Escribe el nombre de tu equipo."; if (corta(x.name, 81).length < 3 || corta(x.name, 81).length > 80) return "Escribe tu nombre completo.";
  if (!/^\d{10,15}$/.test(tel(x.phone))) return "Escribe tu teléfono con lada, 10 dígitos."; if ([x.team, x.name, x.note, x.wants].some((v) => /[<>]|https?:|www\./i.test(v || ""))) return "Escribe sin enlaces ni símbolos raros.";
  if (String(x.note || "").length > 300) return "El mensaje es demasiado largo."; return x.accept ? "" : "Falta aceptar el aviso de privacidad.";
}
export const piezas = ({ pubPrivacy, today }) => ({
  // Lo que ve la página: null si las inscripciones no están abiertas.
  abierta(d, l) { const s = ((d.leagues.find((x) => x.id === l) || {}).settings || {}).signup || {}, pv = pubPrivacy(d, l) || (s.muestra ? DEMO : null); return s.open && pv && (!s.until || s.until >= today(d, l)) ? { note: s.note || null, until: s.until || null, privacy: pv } : null; },
});
export const prueba = ({ db, save, ensure, isLeagueAdmin, log, uuid, demoRate, pubPrivacy }, IN) => ({
  async requestTeam(l, x) {
    const d = db(), a = IN.abierta(d, l), no = (m) => ({ error: "datos", message: m }); if (!a) return { error: "cerrada", message: "La liga no está recibiendo solicitudes en este momento." };
    if (String(x.sitio || "").trim()) return { ok: true }; if (!(+x.secs >= 3)) return no("Revisa tus datos y vuelve a enviar.");
    const m = errores(x); if (m) return no(m); if (+x.version !== +a.privacy.version) return no("El aviso de privacidad cambió. Vuelve a abrir la página y léelo de nuevo.");
    if (!demoRate(d, "team-request:ip", 5, 3600) || !demoRate(d, "team-request:" + l, 60, 86400)) { save(d); return { error: "rate", message: "Recibimos muchas solicitudes. Vuelve a intentar en una hora." }; }
    const r = { team_name: corta(x.team, 60), wants: corta(x.wants, 80) || null, contact_name: corta(x.name, 80), phone: tel(x.phone), note: String(x.note || "").trim() || null }, ya = d.treq.find((y) => y.league_id === l && y.status === "new" && y.phone === r.phone && normName(y.team_name) === normName(r.team_name));
    if (ya) Object.assign(ya, r); else d.treq.push({ id: uuid(), league_id: l, ...r, status: "new", team_id: null, consent: { version: a.privacy.version, at: new Date().toISOString() }, decided_by: null, decided_at: null, created_at: new Date().toISOString() });
    save(d); return { ok: true };
  },
  async teamRequests(l) {
    const d = db(); ensure(isLeagueAdmin(d, l, "teams")); const s = ((d.leagues.find((x) => x.id === l) || {}).settings || {}).signup || {};
    return { signup: { open: !!s.open, until: s.until || null, note: s.note || null }, notice: !!pubPrivacy(d, l) || !!s.muestra, list: d.treq.filter((x) => x.league_id === l).sort((a, b) => (a.status !== "new") - (b.status !== "new") || String(b.created_at).localeCompare(String(a.created_at))).map(({ consent, decided_by, ...x }) => x) };
  },
  async setSignup(l, s) {
    const d = db(); ensure(isLeagueAdmin(d, l, "teams")); const lg = d.leagues.find((x) => x.id === l), v = (lg.settings || {}).signup || {}, note = String(s.note || "").trim();
    ensure(!s.open || pubPrivacy(d, l) || v.muestra, "Primero publica el aviso de privacidad"); ensure(note.length <= 400 && !/[<>]/.test(note) && (!s.until || /^\d{4}-\d\d-\d\d$/.test(s.until)), "Datos no válidos");
    lg.settings = { ...(lg.settings || {}), signup: { ...(v.muestra ? { muestra: true } : {}), open: !!s.open, until: s.until || null, note: note || null } }; log(d, l, "signup.save", { open: !!s.open, until: s.until || null }); save(d);
  },
  async decideTeamRequest(l, id, { yes, tournament, charge }) {
    let d = db(); ensure(isLeagueAdmin(d, l, "teams")); let r = d.treq.find((x) => x.id === id && x.league_id === l); ensure(r, "Solicitud no encontrada"); ensure(r.status === "new", "Esa solicitud ya se contestó"); let tt = null;
    if (yes && tournament) {
      ensure(isLeagueAdmin(d, l, "tournaments")); const t = d.tourn.find((x) => x.id === tournament && x.league_id === l); ensure(t, "Torneo no encontrado"); if (charge) { ensure(isLeagueAdmin(d, l, "finance")); ensure(t.fee > 0, "Datos no válidos"); }
      tt = await this.addTournamentTeam(l, tournament, { name: r.team_name, contact: `${r.contact_name}, ${r.phone}`.slice(0, 120) }); if (charge) await this.createCharges(l, tournament, "Inscripción", +t.fee, null, tt); d = db(); r = d.treq.find((x) => x.id === id);
    }
    Object.assign(r, { status: yes ? "accepted" : "rejected", team_id: tt, decided_by: d.session, decided_at: new Date().toISOString() }); log(d, l, yes ? "signup.accept" : "signup.reject", { team: r.team_name }); save(d); return tt;
  },
  async deleteTeamRequest(l, id) { const d = db(); ensure(isLeagueAdmin(d, l, "teams")); const r = d.treq.find((x) => x.id === id && x.league_id === l); ensure(r, "Solicitud no encontrada"); d.treq = d.treq.filter((x) => x !== r); log(d, l, "signup.delete", {}); save(d); },
});
