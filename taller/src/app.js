// Qué app atiende este Taller. Para otra liga u otra app: se cambian estos renglones.
export const APP = { nombre: "Mi Liga, Liga Reforma", corto: "Liga Reforma", repo: "jorgecamberos100-sudo/mi-liga-gpt", rama: "claude/cloudflare", repoId: "1472328281", duenoId: "345005622", pagina: "https://liga-reforma.ligas-tijuana.workers.dev/", publica: "liga-reforma" };

// Lo que una IA puede CAMBIAR desde aquí: lo que se ve y cómo funciona la página. Lo demás no: ni datos de personas, ni la base, ni las voces,
// ni lo que publica o protege la página (ahí un error la tira o abre una llave).
const CAMBIA = /^(app|styles|piezas)\/[\w./-]+\.(js|css)$|^[\w-]+\.html$|^manifest[\w-]*\.webmanifest$|^docs\/[\w-]+\.md$/, NO = /(^|\/)\.\.?(\/|$)|\/\/|^app\/config\.js$|^nube\.html$|^app\/video\/estudio\/plantillas\/(gsap|metal|motor)\.js$|^piezas\/movimiento\.js$/;
export const puedeCambiar = (r) => CAMBIA.test(r) && !NO.test(r);
// Lo que puede LEER: lo mismo y la guía. Nunca data/ (ahí hay nombres de jugadores), tests/, supabase/, servidor/ ni tests con nombres.
export const puedeLeer = (r) => puedeCambiar(r) || r === "AGENTS.md";
export const TOPE = 260000; // letras por archivo
