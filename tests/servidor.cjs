// Servidor de pruebas: sirve el proyecto y, en /corte, visita la página una vez, le corta la red y la vuelve a abrir.
// Uso: node tests/servidor.cjs . 4000      (tercer dato opcional: rama que se baja sola cada 4 segundos)
const http=require("http"),fs=require("fs"),path=require("path"),{execFile}=require("child_process");
const R=path.resolve(process.argv[2]||"."),P=+process.argv[3],B=process.argv[4];
const T={html:"text/html; charset=utf-8",js:"text/javascript",css:"text/css",json:"application/json",webmanifest:"application/manifest+json",webp:"image/webp",png:"image/png",svg:"image/svg+xml",mp4:"video/mp4",bin:"application/octet-stream"};
const PRE='const __f=self.fetch.bind(self);self.fetch=async(...a)=>{if(!/\\/corte|\\/tests\\//.test(a[0].url||a[0])&&await caches.has("CORTE"))throw new TypeError("sin red");return __f(...a)};\n';
const CORTE=`<!doctype html><meta charset=utf-8><title>corte</title><body style="background:#777;margin:6px;zoom:.5;display:flex;flex-wrap:wrap;gap:12px"><script type=module>
const e=ms=>new Promise(o=>setTimeout(o,ms)),q=new URLSearchParams(location.search);const h=document.createElement("h1");h.style.width="100%";document.body.append(h);const di=t=>h.textContent+=" · "+t;
const rs=await navigator.serviceWorker.getRegistrations(),ks=await caches.keys();for(const r of rs)await r.unregister();for(const k of ks)await caches.delete(k);
if(rs.length||ks.length){di("limpiando");await e(400);location.reload();await new Promise(()=>{})} // empieza de verdad desde cero
const pon=(u,w=390,a=844)=>{const f=document.createElement("iframe");f.width=w;f.height=a;f.style.background="#000";f.src=u;document.body.append(f);return f};
const v=pon("/?modo=web#/w/inicio");di("una visita al inicio");const t=performance.now();
let n=0;while(n<60){await e(500);const r=await navigator.serviceWorker.getRegistration("/");if(r&&r.active&&r.active.state==="activated")break;n++}
di("guardado en "+Math.round(performance.now()-t)+" ms");const c=await caches.open((await caches.keys()).find(k=>k.startsWith("reforma")));di((await c.keys()).length+" archivos");
await caches.open("CORTE");di("RED CORTADA");v.remove();await e(300);
let ok="";try{ok=(await fetch("/no-existe-"+Math.random())).status}catch(x){ok="falla: "+x.message}di("prueba de red: "+ok);
(q.get("p")||"390x844:web:w/inicio,390x844:app:,390x844:web:w/t/primera/resumen,390x844:app:w/t/primera/equipos,390x844:app:muestra/principal/alineacion,390x844:web:w/info").split(",").forEach(x=>{const[s,m,r]=x.split(":"),[w,a]=s.split("x");pon("/?modo="+m+"&z="+Math.random()+(r?"#/"+r:""),w,a)});
</script>`;
http.createServer((q,s)=>{let u=decodeURIComponent(q.url.split("?")[0]);if(u==="/corte"){s.writeHead(200,{"content-type":T.html});return s.end(CORTE)}
 if(u.endsWith("/"))u+="index.html";const f=path.join(R,path.normalize(u));if(!f.startsWith(R)||f.includes("/.git"))return s.writeHead(403).end();
 fs.readFile(f,(e,b)=>{if(e)return s.writeHead(404).end("no");const x=path.extname(f).slice(1),h={"content-type":T[x]||"application/octet-stream","cache-control":"no-cache"};if(u==="/sw.js")b=Buffer.concat([Buffer.from(PRE),b]);
 const g=/bytes=(\d+)-(\d*)/.exec(q.headers.range||"");if(g){const a=+g[1],z=g[2]?+g[2]:b.length-1;s.writeHead(206,{...h,"content-range":`bytes ${a}-${z}/${b.length}`,"accept-ranges":"bytes","content-length":z-a+1});return s.end(b.subarray(a,z+1))}
 s.writeHead(200,{...h,"content-length":b.length});s.end(b)})}).listen(P);
if(B)(function j(){execFile("bash",["-c",`git fetch -q origin ${B}; [ "$(git rev-parse HEAD)" = "$(git rev-parse FETCH_HEAD)" ] || git reset -q --hard FETCH_HEAD`],{cwd:R},()=>setTimeout(j,4000))})();
