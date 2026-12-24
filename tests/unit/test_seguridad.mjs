// Seguridad de la cuenta (app/seguridad.js): tope de intentos al entrar y códigos de dos pasos.
const ls = new Map(); globalThis.localStorage = { getItem: (k) => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, String(v)), removeItem: (k) => ls.delete(k) };
const S = await import("../../app/seguridad.js");
let bien = 0, mal = 0; const check = (n, c, i) => { if (c) { bien++; console.log("  ok  ", n); } else { mal++; console.log("  FALLA", n, "->", i); } };
const t0 = 1_800_000_000_000;
for (let i = 0; i < 4; i++) S.fallo("Ana@x.com", t0 + i * 1000);
check("4 errores en un minuto: todavía deja intentar", S.espera("ana@x.com", t0 + 5000) === 0);
S.fallo("ana@x.com", t0 + 6000);
check("al 5.º error en un minuto: espera", S.espera("ana@x.com", t0 + 7000) > 0, S.espera("ana@x.com", t0 + 7000));
check("la espera dura a lo más un minuto", S.espera("ana@x.com", t0 + 61000) === 0);
check("otro correo no se ve afectado", S.espera("beto@x.com", t0 + 7000) === 0);
let paro = false; try { S.fallo("cris@x.com"); S.fallo("cris@x.com"); S.fallo("cris@x.com"); S.fallo("cris@x.com"); S.fallo("cris@x.com"); S.antes("cris@x.com"); } catch (e) { paro = /Demasiados intentos/.test(e.message); }
check("antes() detiene el 6.º intento con el aviso de siempre", paro);
S.bien("cris@x.com"); check("al entrar bien se borra la cuenta de errores", S.espera("cris@x.com") === 0);
// RFC 6238, apéndice B (SHA-1): secreto "12345678901234567890"; a los 59 s el código de 8 cifras es 94287082 -> en 6 cifras 287082.
const sec = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
check("código de dos pasos igual al de la norma (59 s)", (await S.codigoDe(sec, 59000)) === "287082", await S.codigoDe(sec, 59000));
check("código de dos pasos igual al de la norma (1111111109 s)", (await S.codigoDe(sec, 1111111109000)) === "081804", await S.codigoDe(sec, 1111111109000));
check("acepta el código de hace 30 segundos (reloj movido)", await S.codigoBueno(sec, await S.codigoDe(sec, t0 - 30000), t0));
check("no acepta uno de hace 2 minutos", !(await S.codigoBueno(sec, await S.codigoDe(sec, t0 - 120000), t0)));
const n = S.secretoNuevo(); check("clave nueva de 32 letras válidas", /^[A-Z2-7]{32}$/.test(n), n);
console.log(`\n${bien} de ${bien + mal} pruebas pasaron`); process.exit(mal ? 1 : 0);
