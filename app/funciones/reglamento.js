// Reglamento y documentos: el texto que escribe la liga y los archivos que sube, para que salgan en la página. Dos motores con la misma interfaz.
//   text: el reglamento escrito (hasta 40,000 letras). docs: { id, title, path, mime, size, tournament_id, created_at, url }
export const MAX_ARCHIVO = 10485760, MAX_DOCS = 30, EXT = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const INICIO = { "application/pdf": [37, 80, 68, 70], "image/jpeg": [255, 216, 255], "image/png": [137, 80, 78, 71], "image/webp": [82, 73, 70, 70] };
// Tipo y tamaño, y que por dentro sea de verdad lo que dice ser.
export async function revisa(f) {
  if (!f || !EXT[f.type]) throw new Error("Solo se puede subir PDF o imagen (JPG, PNG o WebP)"); if (f.size > MAX_ARCHIVO) throw new Error("Archivo demasiado grande");
  const b = new Uint8Array(await f.slice(0, 4).arrayBuffer()); if (!INICIO[f.type].every((x, i) => b[i] === x)) throw new Error("Ese archivo está dañado o no es lo que dice su nombre");
}
const texto = (t) => String(t || "").replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();

export const real = ({ sb, ok }) => {
  const caja = () => sb.storage.from("league-docs"), url = (p) => caja().getPublicUrl(p).data.publicUrl;
  return {
    async rulebook(l) { const r = ok(await sb.rpc("league_rulebook", { l })); return { ...r, docs: (r.docs || []).map((x) => ({ ...x, url: url(x.path) })) }; },
    async setRulebook(l, t) { return ok(await sb.rpc("set_league_rulebook", { l, t: texto(t) })); },
    async addLeagueDoc(l, { title, tournament_id }, file) {
      await revisa(file); const path = `${l}/${crypto.randomUUID()}.${EXT[file.type]}`;
      ok(await caja().upload(path, file, { contentType: file.type, upsert: false }));
      try { return ok(await sb.rpc("add_league_doc", { l, d: { title, tournament: tournament_id || null, path, mime: file.type, size: file.size } })); } catch (e) { await caja().remove([path]).catch(() => 0); throw e; }
    },
    async removeLeagueDoc(l, id) { const p = ok(await sb.rpc("remove_league_doc", { l, doc: id })); if (p) await caja().remove([p]).catch(() => 0); },
    docURL: url,
  };
};

// En la muestra los archivos se guardan en este aparato (IndexedDB), porque no caben junto a lo demás.
const urls = new Map();
const cajon = (modo, f) => new Promise((si, no) => { const a = indexedDB.open("mi-liga-docs", 1); a.onupgradeneeded = () => a.result.createObjectStore("d"); a.onerror = () => no(a.error); a.onsuccess = () => { const t = a.result.transaction("d", modo), r = f(t.objectStore("d")); t.oncomplete = () => { a.result.close(); si(r && r.result); }; t.onerror = t.onabort = () => { a.result.close(); no(t.error); }; }; });
export async function conURL(docs) {
  return (await Promise.all(docs.map(async (x) => { if (!urls.has(x.path)) { const b = await cajon("readonly", (s) => s.get(x.path)).catch(() => null); if (b) urls.set(x.path, URL.createObjectURL(b)); } return urls.has(x.path) ? { ...x, url: urls.get(x.path) } : null; }))).filter(Boolean);
}
export const publico = (x) => ({ id: x.id, title: x.title, path: x.path, mime: x.mime, size: x.size, tournament_id: x.tournament_id || null, created_at: x.created_at });
export const prueba = ({ db, save, ensure, isLeagueAdmin, log, uuid }) => ({
  async rulebook(l) { const d = db(); ensure(isLeagueAdmin(d, l, "settings")); const r = ((d.leagues.find((x) => x.id === l) || {}).settings || {}).rulebook || {}; return { text: r.text || "", at: r.at || null, docs: await conURL(d.ldocs.filter((x) => x.league_id === l).map(publico)) }; },
  async setRulebook(l, t) {
    const d = db(); ensure(isLeagueAdmin(d, l, "settings")); const x = texto(t); ensure(x.length <= 40000, "El reglamento es demasiado largo");
    const lg = d.leagues.find((y) => y.id === l), s = { ...(lg.settings || {}) }; if (x) s.rulebook = { text: x, at: new Date().toISOString() }; else delete s.rulebook; lg.settings = s; log(d, l, "rulebook.save", { chars: x.length }); save(d);
  },
  async addLeagueDoc(l, { title, tournament_id }, file) {
    await revisa(file); const d = db(), t = String(title || "").trim(); ensure(isLeagueAdmin(d, l, "settings")); ensure(t.length >= 2 && t.length <= 80 && !/[<>]/.test(t), "Ponle un nombre al documento"); ensure(d.ldocs.filter((x) => x.league_id === l).length < MAX_DOCS, "Ya están los 30 documentos que caben");
    ensure(!tournament_id || d.tourn.some((x) => x.id === tournament_id && x.league_id === l), "Torneo no encontrado");
    const id = uuid(), path = `${l}/${uuid()}.${EXT[file.type]}`; await cajon("readwrite", (s) => s.put(file, path));
    d.ldocs.push({ id, league_id: l, tournament_id: tournament_id || null, title: t, path, mime: file.type, size: file.size, created_by: d.session, created_at: new Date().toISOString() }); log(d, l, "doc.add", { doc: id, title: t }); save(d); return id;
  },
  async removeLeagueDoc(l, id) { const d = db(); ensure(isLeagueAdmin(d, l, "settings")); const x = d.ldocs.find((y) => y.id === id && y.league_id === l); ensure(x, "Documento no encontrado"); d.ldocs = d.ldocs.filter((y) => y !== x); log(d, l, "doc.remove", { doc: id, title: x.title }); save(d); await cajon("readwrite", (s) => s.delete(x.path)).catch(() => 0); urls.delete(x.path); },
});
