/* Motor de los comerciales: letras que vuelan desde la camara, bloques inclinados, trazos a mano. Todo depende solo del tiempo (se puede ir y volver). */
(function () {
  const W = window.ANCHO || 1080, H = window.ALTO || 1920, SK = -9; // inclinacion de letras y bloques
  const NS = "http://www.w3.org/2000/svg";
  const az = (s) => { let a = s >>> 0; return () => ((a = (a * 1664525 + 1013904223) >>> 0) / 4294967296); };
  const el = (p, css, tag = "div", cls = "") => { const e = document.createElement(tag); if (cls) e.className = cls; Object.assign(e.style, { position: "absolute" }, css || {}); p && p.append(e); return e; };
  const med = document.createElement("canvas").getContext("2d");
  const ancho = (t, px, f = "Titular") => { med.font = `100px "${f}"`; return (med.measureText(t).width * px) / 100; };
  const CAP = .8; // alto de la mayuscula en la letra de titulares
  /* Letrero: x,y = esquina izquierda e inferior (linea base); px = tamano; alto = estirado vertical. Devuelve {caja, l:[letras], w, h} */
  function letrero(p, t, o) {
    const f = o.f || "Titular"; let px = o.cabe ? Math.min(o.px, (o.cabe - (t.length - 1) * (o.tr || 0)) / ancho(t, 1, f)) : o.px, est = o.est || 1, w = 0; const tr = o.tr || 0, xs = [], cae = o.lim ? Math.tan((-(o.sk == null ? SK : o.sk) * Math.PI) / 180) * (o.alto || px * CAP * est) : 0;
    if (o.lim) { const hay = o.lim[1] - o.lim[0] - cae, k = (hay - (t.length - 1) * tr) / ancho(t, px, f); if (k < 1) { px *= k; est /= k; } } // lim = [izquierda, derecha]: ni la inclinacion se sale de ahi; se angosta sin perder alto. alto = lo que mide ya estirado
     for (let i = 0; i < t.length; i++) { xs.push(ancho(t.slice(0, i), px, f) + i * tr); } w = ancho(t, px, f) + (t.length - 1) * tr;
    let x = o.x; if (o.al === "c") x = o.x - w / 2; if (o.al === "d") x = o.x - w; if (o.lim) x = Math.max(o.lim[0], Math.min(x, o.lim[1] - cae - w));
    const h = px * CAP * est, caja = el(p, { left: x + "px", top: o.y - h + "px", width: w + "px", height: h + "px", transform: `skewX(${o.sk == null ? SK : o.sk}deg) rotate(${o.rot || 0}deg)`, transformOrigin: "50% 100%", zIndex: o.z || "auto" }); if (o.adorno) caja._adorno = true; if (o.detras) caja._detras = true; // para la revision de encuadre: adorno = letra de fondo, no es un dato; detras = va detras del jugador a proposito
    const l = [...t].map((c, i) => {
      const s = el(caja, { left: xs[i] + "px", top: 0, width: ancho(c, px, f) + "px", height: h + "px" });
      const b = el(s, { left: 0, bottom: 0, fontFamily: f, fontSize: px + "px", lineHeight: px * 1 + "px", whiteSpace: "pre", transform: `scaleY(${est})`, transformOrigin: "0 100%", height: px * CAP + "px", color: o.c || "#fff" });
      const g = document.createElement("span"); g.textContent = c; g.style.cssText = `position:absolute;left:0;top:${-px * (o.sube == null ? .184 : o.sube)}px;display:block;line-height:${px * 1.197}px;`; b.append(g);
      if (o.gr) { g.style.backgroundImage = o.gr; g.style.webkitBackgroundClip = "text"; g.style.color = "transparent"; g.style.paddingRight = px * .06 + "px"; }
      if (o.contorno) { g.style.color = "transparent"; g.style.webkitTextStroke = `${o.contorno}px ${o.c}`; }
      s._x = x + xs[i]; s._y = o.y - h; s._w = ancho(c, px, f); s._h = h; s._de = caja; return s;
    }); caja._l = l; caja._t = t;
    return { caja, l, w, h, x, y: o.y };
  }
  // Desde la camara: cada pieza sale enorme y se aleja hasta su lugar (la escala y la posicion van juntas: perspectiva de verdad).
  // Lista de sonidos: cada movimiento anota el suyo y sonido.py lo pone en el mismo instante.
  const son = []; const suena = (tipo, t, v = 1, lado = 0) => son.push([tipo, +t.toFixed(3), v, lado]);
  function vuela(tl, piezas, t, o = {}) {
    if (!piezas.length) return;
    if (!o.mudo) { const n = piezas.length, pa = o.paso == null ? .055 : o.paso; suena("entra", t + .1, 1, ((piezas[0]._x || 540) / 540 - 1) * .6); suena("golpe", t + (n - 1) * pa + .14, Math.min(1, .55 + n * .05)); }
    const cx = o.cx == null ? W / 2 : o.cx, cy = o.cy == null ? H / 2 : o.cy, d = o.d || .5, paso = o.paso == null ? .055 : o.paso;
    piezas.forEach((e, i) => { const s = (o.de || 8) * (1 + (o.var || 0) * i), mx = e._x + e._w / 2, my = e._y + e._h / 2, t0 = t + i * paso;
      tl.set(e, { visibility: "visible" }, t0); tl.fromTo(e, { scale: s, x: (mx - cx) * (s - 1) + (o.dx || 0), y: (my - cy) * (s - 1) + (o.dy || 0) }, { scale: 1, x: 0, y: 0, duration: d, ease: o.ease || "expo.out", immediateRender: false }, t0);
      e.style.visibility = "hidden"; });
  }
  // Se lanza hacia la camara (salida)
  function lanza(tl, piezas, t, o = {}) {
    const cx = o.cx == null ? W / 2 : o.cx, cy = o.cy == null ? H / 2 : o.cy;
    piezas.forEach((e, i) => { const s = o.a || 7, mx = e._x + e._w / 2, my = e._y + e._h / 2; tl.to(e, { scale: s, x: (mx - cx) * (s - 1), y: (my - cy) * (s - 1), duration: o.d || .3, ease: "power3.in" }, t + i * (o.paso || 0)); });
  }
  const bloque = (p, x, y, w, h, c, o = {}) => { const e = el(p, { left: x + "px", top: y + "px", width: w + "px", height: h + "px", background: c, transform: `skewX(${o.sk == null ? SK : o.sk}deg)`, zIndex: o.z || "auto", overflow: o.corta ? "hidden" : "visible" }); if (o.borde) { e.style.background = "transparent"; e.style.border = `${o.borde}px solid ${c}`; e.style.boxSizing = "border-box"; } e._x = x; e._y = y; e._w = w; e._h = h; return e; };
  const svg = (p, z) => { const s = document.createElementNS(NS, "svg"); s.setAttribute("viewBox", `0 0 ${W} ${H}`); Object.assign(s.style, { position: "absolute", left: 0, top: 0, width: W + "px", height: H + "px", overflow: "visible", zIndex: z || "auto" }); p.append(s); return s; };
  const nodo = (s, n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); s.append(e); return e; };
  // Lineas de impacto: rayos cortos, disparejos, que salen del balon
  function impacto(tl, p, cx, cy, r0, r1, n, t, o = {}) {
    const s = svg(p, o.z), R = az(o.sem || 7);
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + (R() - .5) * .18, a0 = r0 * (1 + R() * .25), l = (r1 - r0) * (.25 + R() * .85), g = (o.g || 7) * (.35 + R() * .9), x = Math.cos(a), y = Math.sin(a), nx = -y, ny = x;
      const e = nodo(s, "path", { d: `M${cx + x * a0} ${cy + y * a0} L${cx + x * (a0 + l) + nx * g * .5} ${cy + y * (a0 + l) + ny * g * .5} L${cx + x * (a0 + l) - nx * g * .5} ${cy + y * (a0 + l) - ny * g * .5}Z`, fill: o.c || "#000", opacity: o.op || .8 });
      tl.fromTo(e, { scale: .1, svgOrigin: `${cx} ${cy}`, opacity: 0 }, { scale: 1, opacity: o.op || .8, svgOrigin: `${cx} ${cy}`, duration: .45, ease: "expo.out", immediateRender: false }, t + R() * .12);
      tl.to(e, { scale: 1.10 + R() * .1, svgOrigin: `${cx} ${cy}`, duration: o.dura || 2, ease: "none" }, t + .57); }
    return s;
  }
  // Brochazo: raya de pintura con orilla dispareja, se pinta de izquierda a derecha
  function brocha(tl, p, x, y, w, g, c, t, o = {}) { suena("raya", t, 1, .2);
    const s = svg(p, o.z), R = az(o.sem || 3); let a = "", b = ""; const n = 26;
    for (let i = 0; i <= n; i++) { const u = i / n, fx = x + w * u, gr = g * (u < .06 ? u / .06 : u > .8 ? 1 - (u - .8) * 3.2 * R() : 1) * (.75 + R() * .35), cy = y + Math.sin(u * 3) * g * .25 - u * w * (o.sube || .02); a += `${i ? "L" : "M"}${fx} ${cy - gr / 2}`; b = `L${fx + (R() - .5) * 8} ${cy + gr / 2}` + b; }
    const id = "b" + Math.round(x * 7 + y * 13 + t * 1000), cp = nodo(s, "clipPath", { id }), rc = nodo(cp, "rect", { x: x - 20, y: y - g * 3, width: w + 60, height: g * 6 }); const e = nodo(s, "path", { d: a + b + "Z", fill: c, "clip-path": `url(#${id})` });
    tl.fromTo(rc, { attr: { width: 0 } }, { attr: { width: w + 60 }, duration: o.d || .28, ease: "power3.out" }, t); return e;
  }
  // Cruz de trazo a mano y flecha curva
  function cruz(tl, p, x, y, r, c, t, o = {}) { const s = svg(p, o.z), g = o.g || r * .28; [[-1, -.8, 1, .85], [.9, -1, -.95, .9]].forEach((k, i) => { const e = nodo(s, "path", { d: `M${x + k[0] * r} ${y + k[1] * r}Q${x + r * .1} ${y - r * .08} ${x + k[2] * r} ${y + k[3] * r}`, stroke: c, "stroke-width": g, fill: "none", "stroke-linecap": "butt", pathLength: 1, "stroke-dasharray": 1 }); tl.fromTo(e, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: .14, ease: "power2.out" }, t + i * .08); }); return s; }
  // Rayones finos de fondo
  function rayones(tl, p, c, t0, t1, o = {}) { const s = svg(p, o.z), R = az(o.sem || 11), n = o.n || 22; for (let i = 0; i < n; i++) { const x = R() * W, y = R() * H, l = 60 + R() * 420, v = R() < (o.vert || .35); const e = nodo(s, "rect", { x, y, width: v ? 2 + R() * 2 : l, height: v ? l : 2 + R() * 2, fill: c, opacity: .15 + R() * .5, transform: `rotate(${(R() - .5) * 5 - (v ? -8 : 2)} ${x} ${y})` }); const k = 1.25 + R() * .5; tl.fromTo(e, { x: (x - W / 2) * (k - 1) * 1.4, y: (y - H / 2) * (k - 1) * 1.4 }, { x: 0, y: 0, duration: .6, ease: "expo.out" }, t0); tl.to(e, { x: (x - W / 2) * -.05, y: (y - H / 2) * -.05, duration: Math.max(.1, t1 - t0 - .6), ease: "none" }, t0 + .6); } return s; }
  // Escena: aparece en t0 y se quita en t1
  function escena(tl, raiz, t0, t1, z, fondo) { const e = el(raiz, { left: 0, top: 0, width: W + "px", height: H + "px", overflow: "hidden", zIndex: z, background: fondo || "transparent", display: "none" }); tl.set(e, { display: "block" }, t0); if (t1 != null) tl.set(e, { display: "none" }, t1); if (t0 <= 0) e.style.display = "block"; return e; }
  const img = (p, src, x, y, w, o = {}) => { const e = el(p, { left: x + "px", top: y + "px", width: w + "px", height: "auto", zIndex: o.z || "auto", transformOrigin: o.orig || "50% 50%" }, "img"); e.src = src; return e; };
  // Balon vivo: se vuelve a dibujar cada vez que cambia el tiempo
  const mixto = (a) => { const e = gsap.parseEase("expo.out"); return (v) => (1 - a) * e(v) + a * v; }; // llega rapido y sigue girando
  function balon(p, D, col, z) { const c = el(p, { left: -D / 2 + "px", top: -D / 2 + "px", width: D + "px", height: D + "px" }, "canvas"); c.width = c.height = Math.round(D); const caja = el(p, { left: 0, top: 0, width: 0, height: 0, zIndex: z || "auto" }); caja.append(c); const b = window.Balon.crear(c), g = { rx: .4, ry: .5, rz: .2 }; col = { ...col, claro: "#ffffff", medio: "#c9ccd6", oscuro: "#2a2d38", penta: "#17181d", pentaOsc: "#050507", borde: col.borde || "#8fa6ff" }; /* el de siempre: blanco con pentagonos negros */ b.pinta({ ...col, ...g }); const st = { _u: 0, get u() { return this._u; }, set u(v) { this._u = v; b.pinta({ ...col, ...g }); } }; return { caja, g, pinta: () => b.pinta({ ...col, ...g }), gira(tl, t0, t1, a, z2) { const o = { get u() { return st._u; }, set u(v) { st._u = v; g.rx = a.rx0 + (a.rx1 - a.rx0) * v; g.ry = a.ry0 + (a.ry1 - a.ry0) * v; g.rz = (a.rz0 || 0) + ((a.rz1 || 0) - (a.rz0 || 0)) * v; b.pinta({ ...col, ...g }); } }; tl.fromTo(o, { u: 0 }, { u: 1, duration: t1 - t0, ease: z2 || "power2.out", immediateRender: false }, t0); } }; }
  // Transicion de columnas: suben a distinta altura, con punta de un color y cuerpo de otro; tapan la toma y luego se van.
  function columnas(tl, raiz, t, o = {}) { suena("barrido", t + .25, 1.1); 
    const n = o.n || 7, w = (W + 420) / n, R = az(o.sem || 5), g = el(raiz, { left: 0, top: 0, width: W + "px", height: H + "px", zIndex: o.z || 50 });
    const d = o.d || .34, sale = o.sale || 0;
    for (let i = 0; i < n; i++) { const e = el(g, { left: -210 + i * w + "px", top: 0, width: w + 2 + "px", height: H + "px", transform: `skewX(${SK}deg)` }), k = el(e, { left: 0, top: 0, width: "100%", height: H + 260 + "px", background: `linear-gradient(rgba(${i % 2 ? "255,255,255" : "0,0,0"},${(i % 3) * .05}),rgba(${i % 2 ? "255,255,255" : "0,0,0"},${(i % 3) * .05 + .03})) ${o.cuerpo || "#fff"}`, visibility: "hidden" }); el(k, { left: 0, top: "-150px", width: "100%", height: "151px", background: o.punta || "#ff7400" }); if (sale) el(k, { left: 0, top: H + 259 + "px", width: "100%", height: "150px", background: o.punta2 || o.punta });
      const r = R() * .13; tl.set(k, { visibility: "visible" }, t + r); tl.fromTo(k, { y: H + 160 }, { y: -60, duration: d, ease: "power2.inOut", immediateRender: false }, t + r); if (sale) { tl.to(k, { y: -H - 560, duration: d * .9, ease: "power2.inOut" }, t + sale + R() * .13); } }
    if (o.fin) tl.set(g, { display: "none" }, o.fin); return g;
  }
  // Transicion de filas: entran de lado, unas de color plano y otras en degradado
  function filas(tl, raiz, t, o = {}) { suena("barrido", t + .18, 1.1, -.4); if (o.sale) suena("barrido", t + o.sale + .3, .9, .4);
    const n = o.n || 9, h = H / n, R = az(o.sem || 9), g = el(raiz, { left: 0, top: 0, width: W + "px", height: H + "px", zIndex: o.z || 50 }), d = o.d || .42, dir = o.dir || 1;
    for (let i = 0; i < n; i++) { const e = el(g, { left: 0, top: i * h - 1 + "px", width: W + "px", height: h + 2 + "px", transform: `skewX(${SK}deg)` }), k = el(e, { left: "-340px", top: 0, width: W + 680 + "px", height: "100%", background: `linear-gradient(90deg,rgba(255,255,255,${(i % 3) * .06}),rgba(0,0,0,${(i % 2) * .10})) ${o.cuerpo || "#0a0c14"}`, visibility: "hidden" }), pw = 160 + R() * 460; el(k, { [dir > 0 ? "left" : "right"]: W + 679 + "px", top: 0, width: pw + "px", height: "100%", background: o.punta || "linear-gradient(90deg,#0018d6,#ff7400)" });
      const r = R() * .16, L = W + 680 + pw; tl.set(k, { visibility: "visible" }, t + r); tl.fromTo(k, { x: -dir * L }, { x: 0, duration: d * .62, ease: "power3.out", immediateRender: false }, t + r); if (o.sale) tl.to(k, { x: dir * (L + 400), duration: d * .62, ease: "power2.in" }, t + o.sale + r * .8); }
    return g;
  }
  // Abre la escena siguiente desde un punto con forma de bloque inclinado
  function abre(tl, e, t, cx, cy, o = {}) { suena("barrido", t + (o.d || .26)); suena("golpe", t + (o.d || .26), 1); const p = { k: 0 }, st = { _k: 0, get k() { return this._k; }, set k(v) { this._k = v; const w = 1500 * v, h = 2000 * v, s = h * .16, x0 = cx + (W / 2 - cx) * v, y0 = cy + (H / 2 - cy) * v; e.style.clipPath = v >= 1 ? "none" : `polygon(${x0 - w / 2 + s / 2}px ${y0 - h / 2}px,${x0 + w / 2 + s / 2}px ${y0 - h / 2}px,${x0 + w / 2 - s / 2}px ${y0 + h / 2}px,${x0 - w / 2 - s / 2}px ${y0 + h / 2}px)`; } }; tl.fromTo(st, { k: o.k0 == null ? .08 : o.k0 }, { k: 1, duration: o.d || .26, ease: o.ease || "power3.in", immediateRender: false }, t); }
    // Papel rasgado: orilla dispareja con el filo claro de la fibra
  function papel(p, x, y, w, h, c, o = {}) { const s = svg(p, o.z), R = az(o.sem || 6), n = 34; let a = "", b = ""; for (let i = 0; i <= n; i++) { const fx = x + w * i / n, fy = y + Math.sin(i * .5 + (o.sem || 0)) * (o.onda || 14) + (R() - .5) * (o.pico || 26); a += `${i ? "L" : "M"}${fx} ${fy}`; b += `${i ? "L" : "M"}${fx} ${fy - 7 - R() * 16}`; } const sk = h * .158, fin = `L${x + w - (o.recto ? 0 : sk)} ${y + h}L${x - (o.recto ? 0 : sk)} ${y + h}Z`; nodo(s, "path", { d: b + fin, fill: o.filo || "#fff" }); nodo(s, "path", { d: a + fin, fill: c }); return s; }
  // Red de porteria: cuerdas torcidas con su nudo en cada cruce, colgadas (se vencen por su peso), con luz de un lado y sombra del otro. o.tl, o.t0, o.t1: se mece; o.golpe = [x, y, segundo]: se bolsea donde pega el balon
  function red(p, x, y, w, h, c, o = {}) {
    const n = o.n || 8, k = o.k || 10, sk = h * .16, g = o.g || 5, R = az(o.sem || 17), mx = 60, cv = el(p, { left: x - mx + "px", top: y - mx + "px", width: w + sk + mx * 2 + "px", height: h + mx * 2 + "px", zIndex: o.z || "auto", opacity: o.op || 1 }, "canvas"), q = cv.getContext("2d"), J = [...Array((n + 1) * (k + 1))].map(() => [(R() - .5) * w * .012, (R() - .5) * h * .012]); cv.width = Math.round(w + sk + mx * 2); cv.height = Math.round(h + mx * 2);
    const rgb = [1, 3, 5].map((i) => parseInt(/^#/.test(c) ? c.slice(i, i + 2) : "ff", 16)), tono = (f, a = 1) => `rgba(${rgb.map((v) => Math.round(f > 1 ? v + (255 - v) * (f - 1) : v * f)).join()},${a})`, cb = o.comba || 10;
    const nudo = (i, j, u) => { const a = i / n, b = j / k, d = J[j * (n + 1) + i]; let X = mx + sk * (1 - b) + w * a + Math.sin(b * 3.1) * cb * (a - .5) + d[0], Y = mx + h * b + Math.sin(a * 3.14) * (cb + h * .035 * Math.sin(b * 3.14)) + d[1]; X += Math.sin(u * 2.1 + b * 4 + a * 2) * w * .006 * b; Y += Math.cos(u * 1.7 + a * 5) * h * .003; if (o.golpe && u > 0) { const t = u - o.golpe[2]; if (t > 0) { const gx = o.golpe[0] - x + mx, gy = o.golpe[1] - y + mx, dx = X - gx, dy = Y - gy, m = Math.hypot(dx, dy), f = Math.exp(-((m / (w * .34)) ** 2)) * Math.exp(-t * 2.4) * Math.cos(t * 13) * Math.min(1, t * 14); X += dx * f * .55; Y += dy * f * .55 + f * h * .06; } } return [X, Y]; };
    const pinta = (u) => { q.clearRect(0, 0, cv.width, cv.height); q.lineCap = "round"; const N = []; for (let j = 0; j <= k; j++) for (let i = 0; i <= n; i++) N.push(nudo(i, j, u)); const P = (i, j) => N[j * (n + 1) + i];
      const cuerda = (A, B, ver) => { const mxx = (A[0] + B[0]) / 2 + (ver ? w / n * .05 : 0), my = (A[1] + B[1]) / 2 + (ver ? 0 : h / k * .13); q.beginPath(); q.moveTo(A[0], A[1]); q.quadraticCurveTo(mxx, my, B[0], B[1]); };
      [["rgba(0,0,0,.34)", g * 1.25, g * .75, g * 1.1], [tono(.42), g * 1.12, 0, 0], [tono(.86), g * .84, -g * .08, -g * .12], [tono(1.55, .9), g * .26, -g * .22, -g * .26]].forEach(([col, gr, dx, dy], capa) => { q.save(); q.translate(dx, dy); q.strokeStyle = col; q.lineWidth = Math.max(.8, gr); if (capa === 3) q.setLineDash([g * .9, g * .8]); for (let j = 0; j <= k; j++) for (let i = 0; i <= n; i++) { if (i < n) { cuerda(P(i, j), P(i + 1, j)); q.stroke(); } if (j < k) { cuerda(P(i, j), P(i, j + 1), 1); q.stroke(); } } q.restore(); });
      for (const [X, Y] of N) { q.fillStyle = tono(.36); q.beginPath(); q.ellipse(X, Y, g * 1.05, g * .92, .5, 0, 7); q.fill(); q.fillStyle = tono(1.02); q.beginPath(); q.ellipse(X - g * .14, Y - g * .18, g * .8, g * .66, .5, 0, 7); q.fill(); q.fillStyle = tono(1.7, .9); q.beginPath(); q.ellipse(X - g * .3, Y - g * .34, g * .28, g * .2, .5, 0, 7); q.fill(); } };
    pinta(0); if (o.tl) { const st = { _u: 0, get u() { return this._u; }, set u(v) { this._u = v; pinta(v); } }; o.tl.fromTo(st, { u: 0 }, { u: o.t1 - o.t0, duration: o.t1 - o.t0, ease: "none", immediateRender: false }, o.t0); } return cv; }
  function panal(p, x, y, w, h, r, c, o = {}) { const s = svg(p, o.z), e = nodo(s, "g", { stroke: c, "stroke-width": o.g || 4, fill: o.rell || "none", opacity: o.op || 1 }), dx = r * 1.732, dy = r * 1.5; for (let j = 0, yy = y; yy < y + h; yy += dy, j++) for (let xx = x + (j % 2 ? dx / 2 : 0) + (1 - (yy - y) / h) * h * .16; xx < x + w + (1 - (yy - y) / h) * h * .16; xx += dx) { let d = ""; for (let i = 0; i < 6; i++) d += (i ? "L" : "M") + (xx + r * .93 * Math.sin(i * 1.0472)) + " " + (yy + r * .93 * Math.cos(i * 1.0472)); nodo(e, "path", { d: d + "Z" }); } return s; }
  function flecha(tl, p, x, y, w, c, t, o = {}) { const s = svg(p, o.z), a = nodo(s, "path", { d: `M${x} ${y}Q${x + w * .5} ${y - w * .28} ${x + w} ${y}`, stroke: c, "stroke-width": o.g || 9, fill: "none", pathLength: 1, "stroke-dasharray": 1 }), b = nodo(s, "path", { d: `M${x + w - w * .14} ${y - w * .16}L${x + w} ${y}L${x + w - w * .2} ${y + w * .02}`, stroke: c, "stroke-width": o.g || 9, fill: "none", pathLength: 1, "stroke-dasharray": 1 }); tl.fromTo(a, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: .22, ease: "power2.out" }, t); tl.fromTo(b, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: .1 }, t + .2); return s; }
  // Ola: las letras ya puestas brincan una tras otra, para que un letrero quieto siga vivo
  function ola(tl, l, t, o = {}) { l.forEach((q, i) => { tl.to(q, { y: -(o.alto || 26), duration: .11, ease: "power2.out" }, t + i * (o.paso || .03)); tl.to(q, { y: 0, duration: .26, ease: "back.out(2.4)" }, t + .11 + i * (o.paso || .03)); }); suena("tic", t + .05, 1); }
  // Golpe de camara: la toma salta mas cerca de un punto y se queda respirando
  function salto(tl, m, t, f, k, x, y, o = {}) { window.M.viajes.push([t, f]); const p = (s) => ({ scale: s, x: (W / 2 - x) * s * .9, y: (H / 2 - y) * s * .9, transformOrigin: "50% 50%" }); tl.set(m, p(k * (o.de || 1.12)), t); tl.to(m, { ...p(k), duration: .3, ease: "expo.out" }, t); tl.to(m, { ...p(k * (o.a || 1.05)), duration: Math.max(.05, f - t - .3), ease: "none" }, t + .3); suena("golpe", t, .8); suena("barrido", t + .02, .8); }
  // Barras inclinadas que cruzan de lado a lado sin parar. lst: [y, ancho, alto, color, velocidad px/s (signo = lado), contorno]
  function cruzan(tl, p, lst, t0, t1, z) { lst.forEach(([y, w, h, c, v, borde], i) => { const b = bloque(p, 0, y, w, h, c, borde ? { borde: 6, z } : { z }), ini = v > 0 ? -w - 60 - i * 90 : W + 60 + i * 90; tl.fromTo(b, { x: ini }, { x: ini + v * (t1 - t0), duration: t1 - t0, ease: "none", immediateRender: true }, t0); }); }
  // Registra la pelicula. Con ?mb (o window.OBTURADOR) cada cuadro de 30 por segundo se dibuja 8 veces muy cerca en el tiempo: al juntarlas sale el barrido de camara.
  function registra(tl, fin) { const ob = window.OBTURADOR || 0; window.__timelines = window.__timelines || {}; if (!ob) { window.__timelines.root = tl; return; }
    const st = { _t: 0, get t() { return this._t; }, set t(v) { this._t = v; const S = window.SUBCUADROS || 8, n = Math.round(v * 30 * S), k = Math.floor(n / S), j = n % S; tl.time(Math.min(fin, k / 30 + (j * ob) / (30 * S))); } }, ma = gsap.timeline({ paused: true }); ma.fromTo(st, { t: 0 }, { t: fin, duration: fin, ease: "none" }, 0); window.__timelines.root = ma; }
  window.M = { viajes: [] /* tramos en que la camara viaja dentro de las letras */, salto, ola, cruzan, papel, red, panal, flecha, son, suena, registra, mixto, columnas, filas, abre, W, H, SK, CAP, az, el, letrero, vuela, lanza, bloque, svg, nodo, impacto, brocha, cruz, rayones, escena, img, balon, ancho };
})();
