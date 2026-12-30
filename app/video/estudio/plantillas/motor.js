// Hecho con servidor/comerciales/herramientas/plataforma.mjs a partir de servidor/comerciales. No editar aquí.
export default function (window, document, gsap) {
/* Balon de futbol 3D dibujado con formulas (sin foto ni modelo): paneles de pentagonos y hexagonos, costuras hundidas y luz.
   Balon.crear(canvas) -> { pinta({rx,ry,rz, claro, medio, oscuro, penta, pentaOsc, borde, luz:[x,y,z], tono}) }  Colores en #rrggbb. */
(function () {
  const F = (1 + Math.sqrt(5)) / 2, n = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
  const P = []; [[0, 1, F], [1, F, 0], [F, 0, 1]].forEach(([a, b, c]) => { for (const s of [1, -1]) for (const t of [1, -1]) { const v = [a, b, c].map((x, i, A) => x); const nz = v.map((x, i) => [x, i]).filter((q) => q[0]); const w = v.slice(); w[nz[0][1]] *= s; w[nz[1][1]] *= t; P.push(n(w)); } });
  const H = []; for (const s of [1, -1]) for (const t of [1, -1]) for (const u of [1, -1]) H.push(n([s, t, u]));
  [[0, F, 1 / F], [1 / F, 0, F], [F, 1 / F, 0]].forEach((v) => { for (const s of [1, -1]) for (const t of [1, -1]) { const nz = v.map((x, i) => i).filter((i) => v[i]); const w = v.slice(); w[nz[0]] *= s; w[nz[1]] *= t; H.push(n(w)); } });
  const VS = "attribute vec2 p;varying vec2 u;void main(){u=p;gl_Position=vec4(p,0.,1.);}";
  const FS = `precision highp float;varying vec2 u;uniform mat3 R;uniform vec3 P[12],H[20];uniform vec3 cl,md,os,pe,po,bo,L;uniform float px,gr;
  float hs(vec2 q){return fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453);}
  void main(){vec2 q=u*1.03;float r=length(q);float a=1.-smoothstep(1.-px,1.,r);if(a<=0.){gl_FragColor=vec4(0.);return;}
   vec3 N=vec3(q,sqrt(max(0.,1.-r*r)));vec3 S=R*N;
   float b1=-9.,b2=-9.;vec3 c1=vec3(0.),c2=vec3(0.);float t1=0.;
   // celdas con peso: los pentagonos quedan un poco mas chicos que los hexagonos, como en un balon de verdad
   for(int i=0;i<12;i++){float d=dot(S,P[i])*.974;if(d>b1){b2=b1;c2=c1;b1=d;c1=P[i];t1=1.;}else if(d>b2){b2=d;c2=P[i];}}
   for(int i=0;i<20;i++){float d=dot(S,H[i]);if(d>b1){b2=b1;c2=c1;b1=d;c1=H[i];t1=0.;}else if(d>b2){b2=d;c2=H[i];}}
   float e=(b1-b2)/max(.001,length(c1-c2));float w=.020;float cos1=smoothstep(0.,w,e);
   // costura: la normal se inclina hacia la union
   vec3 g=normalize(c1-c2)*(1.-smoothstep(0.,.055,e))*.85;vec3 nb=normalize(S-g);vec3 M=nb*R; // R es ortogonal: v*R = R^T v
   float d=max(0.,dot(M,normalize(L)));float am=.5+.5*M.y;float k=.16*am+.95*pow(d,.85);
   vec3 h=normalize(normalize(L)+vec3(0.,0.,1.));float sp=pow(max(0.,dot(M,h)),46.)*.9;float ri=pow(1.-N.z,2.6);
   float rl=ri*(max(0.,dot(N,normalize(vec3(-L.x,.35,-.2))))*1.3+.12);
   k*=mix(.38,1.,cos1);k+=(hs(floor(u*420.))-.5)*gr;k=clamp(k,0.,1.);
   vec3 A=k<.5?mix(os,md,k*2.):mix(md,cl,k*2.-1.);vec3 B=mix(po,pe,clamp(k*1.25,0.,1.));vec3 C=mix(A,B,t1*smoothstep(0.,.012,e));C=mix(os*.55,C,mix(.25,1.,cos1));
   C+=(cl-C)*sp*.85;C=mix(C,bo,clamp(rl,0.,1.));gl_FragColor=vec4(C*a,a);}`;
  const col = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  // El mismo balon con las mismas formulas, punto por punto y sin tarjeta de graficos: se calcula mas chico y se agranda.
  function aMano(cv) {
    const T = Math.min(cv.width, 260), q = document.createElement("canvas"); q.width = q.height = T; const x = q.getContext("2d"), y2 = cv.getContext("2d"), im = x.createImageData(T, T), D = im.data;
    const K = P.concat(H).flat(), n1 = K.length / 3, pasa = (a, b, v) => { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); }, uno = (v) => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };
    return { pinta(o) {
      const [cx, sx, cy, sy, cz, sz] = [Math.cos(o.rx || 0), Math.sin(o.rx || 0), Math.cos(o.ry || 0), Math.sin(o.ry || 0), Math.cos(o.rz || 0), Math.sin(o.rz || 0)];
      const m = [cy * cz, sx * sy * cz - cx * sz, cx * sy * cz + sx * sz, cy * sz, sx * sy * sz + cx * cz, cx * sy * sz - sx * cz, -sy, sx * cy, cx * cy];
      const [cl, md, os, pe, po, bo] = [o.claro, o.medio, o.oscuro, o.penta, o.pentaOsc, o.borde].map(col), L = uno(o.luz || [-.5, .75, .6]), h = uno([L[0], L[1], L[2] + 1]), rl0 = uno([-(o.luz || [-.5])[0], .35, -.2]), gr = o.grano == null ? .05 : o.grano, px = 3 / T;
      for (let j = 0, d = 0; j < T; j++) for (let i = 0; i < T; i++, d += 4) {
        const X = ((i + .5) / T * 2 - 1) * 1.03, Y = (1 - (j + .5) / T * 2) * 1.03, r = Math.hypot(X, Y), a = 1 - pasa(1 - px, 1, r); if (a <= 0) { D[d + 3] = 0; continue; }
        const Z = Math.sqrt(Math.max(0, 1 - r * r)), A = m[0] * X + m[3] * Y + m[6] * Z, B = m[1] * X + m[4] * Y + m[7] * Z, C = m[2] * X + m[5] * Y + m[8] * Z;
        let b1 = -9, b2 = -9, c1 = 0, c2 = 0; for (let k = 0; k < n1; k++) { let e = A * K[k * 3] + B * K[k * 3 + 1] + C * K[k * 3 + 2]; if (k < 12) e *= .974; if (e > b1) { b2 = b1; c2 = c1; b1 = e; c1 = k; } else if (e > b2) { b2 = e; c2 = k; } }
        const gx = K[c1 * 3] - K[c2 * 3], gy = K[c1 * 3 + 1] - K[c2 * 3 + 1], gz = K[c1 * 3 + 2] - K[c2 * 3 + 2], gl = Math.hypot(gx, gy, gz), e = (b1 - b2) / Math.max(.001, gl), cos1 = pasa(0, .02, e), g = (1 - pasa(0, .055, e)) * .85 / gl;
        let u = A - gx * g, v = B - gy * g, w = C - gz * g; const l = Math.hypot(u, v, w); u /= l; v /= l; w /= l;
        const Mx = u * m[0] + v * m[1] + w * m[2], My = u * m[3] + v * m[4] + w * m[5], Mz = u * m[6] + v * m[7] + w * m[8];
        const sp = Math.pow(Math.max(0, Mx * h[0] + My * h[1] + Mz * h[2]), 46) * .9 * .85, rl = Math.min(1, Math.pow(1 - Z, 2.6) * (Math.max(0, X * rl0[0] + Y * rl0[1] + Z * rl0[2]) * 1.3 + .12));
        let k = (.16 * (.5 + .5 * My) + .95 * Math.pow(Math.max(0, Mx * L[0] + My * L[1] + Mz * L[2]), .85)) * (.38 + .62 * cos1), z = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453; k = Math.max(0, Math.min(1, k + (z - Math.floor(z) - .5) * gr));
        const t = c1 < 12 ? pasa(0, .012, e) : 0, kb = Math.min(1, k * 1.25), ko = .25 + .75 * cos1;
        for (let n2 = 0; n2 < 3; n2++) { const a1 = k < .5 ? os[n2] + (md[n2] - os[n2]) * k * 2 : md[n2] + (cl[n2] - md[n2]) * (k * 2 - 1), p1 = po[n2] + (pe[n2] - po[n2]) * kb; let c = a1 + (p1 - a1) * t; c = os[n2] * .55 + (c - os[n2] * .55) * ko; c += (cl[n2] - c) * sp; D[d + n2] = 255 * (c + (bo[n2] - c) * rl); }
        D[d + 3] = 255 * a;
      }
      x.putImageData(im, 0, 0); y2.clearRect(0, 0, cv.width, cv.height); y2.imageSmoothingQuality = "high"; y2.drawImage(q.lienzo || q, 0, 0, cv.width, cv.height);
    } };
  }
  function crear(cv) {
    const g = cv.getContext("webgl", { preserveDrawingBuffer: true, premultipliedAlpha: true, antialias: false });
    if (!g) return aMano(cv); // aparato sin graficos 3D
    const pr = g.createProgram(); [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, FS]].forEach(([t, s]) => { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(o)); g.attachShader(pr, o); });
    g.linkProgram(pr); g.useProgram(pr); const b = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); const l = g.getAttribLocation(pr, "p"); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, 2, g.FLOAT, false, 0, 0);
    const U = (k) => g.getUniformLocation(pr, k); g.uniform3fv(U("P"), new Float32Array(P.flat())); g.uniform3fv(U("H"), new Float32Array(H.flat())); g.uniform1f(U("px"), 3 / cv.width); g.viewport(0, 0, cv.width, cv.height);
    const u = Object.fromEntries(["R", "cl", "md", "os", "pe", "po", "bo", "L", "gr"].map((k) => [k, U(k)]));
    return { pinta(o) {
      const [cx, sx, cy, sy, cz, sz] = [Math.cos(o.rx || 0), Math.sin(o.rx || 0), Math.cos(o.ry || 0), Math.sin(o.ry || 0), Math.cos(o.rz || 0), Math.sin(o.rz || 0)];
      const m = [cy * cz, sx * sy * cz - cx * sz, cx * sy * cz + sx * sz, cy * sz, sx * sy * sz + cx * cz, cx * sy * sz - sx * cz, -sy, sx * cy, cx * cy];
      g.uniformMatrix3fv(u.R, false, new Float32Array(m)); g.uniform3fv(u.cl, col(o.claro)); g.uniform3fv(u.md, col(o.medio)); g.uniform3fv(u.os, col(o.oscuro)); g.uniform3fv(u.pe, col(o.penta)); g.uniform3fv(u.po, col(o.pentaOsc)); g.uniform3fv(u.bo, col(o.borde)); g.uniform3fv(u.L, new Float32Array(o.luz || [-.5, .75, .6])); g.uniform1f(u.gr, o.grano == null ? .05 : o.grano);
      g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.drawArrays(g.TRIANGLES, 0, 3);
    } };
  }
  window.Balon = { crear };
})();

/* Motor de los comerciales: letras que vuelan desde la camara, bloques inclinados, trazos a mano. Todo depende solo del tiempo (se puede ir y volver). */
(function () {
  const W = 1080, H = 1920, SK = -9; // inclinacion de letras y bloques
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
  function balon(p, D, col, z) { const c = el(p, { left: -D / 2 + "px", top: -D / 2 + "px", width: D + "px", height: D + "px" }, "canvas"); c.width = c.height = Math.round(D); const caja = el(p, { left: 0, top: 0, width: 0, height: 0, zIndex: z || "auto" }); caja.append(c); const b = window.Balon.crear(c), g = { rx: .4, ry: .5, rz: .2 }; b.pinta({ ...col, ...g }); const st = { _u: 0, get u() { return this._u; }, set u(v) { this._u = v; b.pinta({ ...col, ...g }); } }; return { caja, g, pinta: () => b.pinta({ ...col, ...g }), gira(tl, t0, t1, a, z2) { const o = { get u() { return st._u; }, set u(v) { st._u = v; g.rx = a.rx0 + (a.rx1 - a.rx0) * v; g.ry = a.ry0 + (a.ry1 - a.ry0) * v; g.rz = (a.rz0 || 0) + ((a.rz1 || 0) - (a.rz0 || 0)) * v; b.pinta({ ...col, ...g }); } }; tl.fromTo(o, { u: 0 }, { u: 1, duration: t1 - t0, ease: z2 || "power2.out", immediateRender: false }, t0); } }; }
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
  // Red de porteria y panal, en trazo
  function red(p, x, y, w, h, c, o = {}) { const s = svg(p, o.z), n = o.n || 8, k = o.k || 10, sk = h * .16, g = o.g || 5; const e = nodo(s, "g", { stroke: c, "stroke-width": g, fill: "none", opacity: o.op || 1 }); const f = (u, v) => [x + sk * (1 - v) + w * u + Math.sin(v * 3.1) * (o.comba || 10) * (u - .5), y + h * v + Math.sin(u * 3.1) * (o.comba || 10)]; for (let i = 0; i <= n; i++) { let d = ""; for (let j = 0; j <= 10; j++) d += (j ? "L" : "M") + f(i / n, j / 10).join(" "); nodo(e, "path", { d }); } for (let j = 0; j <= k; j++) { let d = ""; for (let i = 0; i <= 10; i++) d += (i ? "L" : "M") + f(i / 10, j / k).join(" "); nodo(e, "path", { d }); } return s; }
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

const M = window.M;
/* Segunda caja de efectos (golf, conference, boxeo, picante, cartel). Se suma a motor.js; los colores siempre llegan de la plantilla. */
(function () {
  const { W, H, SK, el, az, letrero, bloque, svg, nodo, suena, ancho, cruz } = M;
  const capa = (p, z) => el(p, { left: 0, top: 0, width: W + "px", height: H + "px", zIndex: z || "auto" });
  // Herramientas de una plantilla, ya amarradas a su linea de tiempo
  function caja(tl) {
    const de = (e, a, b, t, d = .4, ease = "expo.out") => tl.fromTo(e, a, { ...b, duration: d, ease, immediateRender: true }, t);
    const texto = (p, t, x, y, px, c, z, o = {}) => letrero(p, t, { f: "Texto", x, y, px, c, z, sk: 0, tr: 2, ...o });
    const asoma = (l, t, paso = .02, d = .34) => { l.caja.style.clipPath = "inset(-45% -20px -15% -20px)"; l.l.forEach((q, k) => tl.fromTo(q, { y: l.h * 1.6 }, { y: 0, duration: d, ease: "expo.out", immediateRender: true }, t + k * paso)); suena("entra", t + .1, .7); };
    const barra = (s, x, y, w, h, dx, t0, f, bg, z = 3) => { const k = bloque(s, x, y, w, h, bg, { z }); de(k, { x: -dx * 6, scaleX: 1.8 }, { x: 0, scaleX: 1 }, t0, .5); tl.to(k, { x: dx, duration: Math.max(.1, f - t0 - .5), ease: "none" }, t0 + .5); return k; };
    const limpia = (s, t, dir = 1, d = .26) => { const a = dir > 0 ? ["polygon(0px 0px,0px 0px,-310px 1920px,-310px 1920px)", "polygon(0px 0px,1400px 0px,1090px 1920px,-310px 1920px)"] : ["polygon(1400px 0px,1400px 0px,1090px 1920px,1090px 1920px)", "polygon(-10px 0px,1400px 0px,1090px 1920px,-320px 1920px)"]; tl.fromTo(s, { clipPath: a[0] }, { clipPath: a[1], duration: d, ease: "power3.inOut", immediateRender: false }, t); suena("barrido", t + d * .6, 1.1, -dir * .4); };
    const vive = (e, t, f, a) => tl.to(e, { ...a, duration: Math.max(.05, f - t), ease: "none" }, t);
    const exis = (p, x, y, r, c, t, n = 1, z = 6) => { for (let i = 0; i < n; i++) cruz(tl, p, x + i * r * 2.7, y, r, c, t + i * .05, { z, g: r * .34 }); };
    return { de, texto, asoma, barra, limpia, vive, exis, capa };
  }
  // Un solo degradado a lo largo de toda la palabra
  function tinta(l, grad, w0) { const w = w0 || l.w; l.l.forEach((s) => { const g = s.querySelector("span"), x = s._x - l.x; g.style.backgroundImage = grad; g.style.backgroundSize = w * 1.04 + "px 100%"; g.style.backgroundPosition = -x + "px 0"; g.style.backgroundRepeat = "no-repeat"; g.style.webkitBackgroundClip = "text"; g.style.color = "transparent"; g.style.paddingRight = "14px"; }); return l; }
  // ABANICO (golf): bloques en escalera, cada uno sale de detras del anterior y es mas grande. dir "y" = baja por la pantalla
  function abanico(tl, p, t, o) {
    const n = o.n || 5, g = el(p, { left: 0, top: 0, width: W + "px", height: H + "px", zIndex: o.z || "auto" }), R = []; let y = o.y == null ? -60 : o.y, h = o.h || 150; const cx = o.cx || W / 2, r = o.r || 1.42;
    for (let i = 0; i < n; i++) { const w = (o.w || 260) * Math.pow(o.rw || 1.36, i); R.push([cx - w / 2 + (o.corre || 0) * i, y, w, h]); y += h; h *= r; }
    const E = R.map(([x, yy, w, hh], i) => { const e = bloque(g, x, yy, w, hh + 1, o.c[i % o.c.length], { z: 10 + i, sk: o.sk == null ? SK : o.sk }), t0 = t + i * (o.paso || .075), a = R[Math.max(0, i - 1)]; tl.set(e, { visibility: "visible" }, t0); e.style.visibility = "hidden"; e.style.transformOrigin = "50% 0%";
      tl.fromTo(e, { y: a[1] - yy, scaleX: a[2] / w, scaleY: a[3] / hh }, { y: 0, scaleX: 1, scaleY: 1, duration: o.d || .3, ease: "expo.out", immediateRender: false }, t0); suena("tic", t0 + .05, 1.8); return e; });
    suena("barrido", t + .2, 1); return { g, E, R };
  }
  // cierra el abanico: cada bloque se tapa con otro color desde un lado
  const tapa = (tl, A, t, c, paso = .05) => A.E.forEach((e, i) => { const k = el(e, { left: 0, top: 0, width: "100%", height: "100%", background: Array.isArray(c) ? c[i % c.length] : c }); tl.fromTo(k, { scaleX: 0, transformOrigin: i % 2 ? "100% 50%" : "0% 50%" }, { scaleX: 1, duration: .24, ease: "power3.inOut", immediateRender: true }, t + i * paso); suena("tic", t + i * paso + .1, 1.6); });
  // Palabra de menor a mayor (golf). Devuelve letras sueltas
  function escalera(p, t, o) { const n = t.length, L = []; let tot = 0; const r = o.r || 1.24, px0 = 100; for (let i = 0; i < n; i++) tot += ancho(t[i], px0 * Math.pow(r, i)) + (o.tr || 0); const k = o.w / (tot + px0 * Math.pow(r, n - 1) * .8 * (o.est || 1) * .16); let x = o.x; for (let i = 0; i < n; i++) { const px = px0 * Math.pow(r, i) * k, l = letrero(p, t[i], { x, y: o.y + (o.centro ? px * .4 * (o.est || 1) : 0), px, est: o.est || 1, z: o.z, c: o.c }); if (o.gr) { const g = l.l[0].querySelector("span"); g.style.backgroundImage = o.gr; g.style.backgroundSize = o.w * 1.05 + "px 100%"; g.style.backgroundPosition = -(x - o.x) + "px 0"; g.style.webkitBackgroundClip = "text"; g.style.color = "transparent"; g.style.paddingRight = "10px"; } x += ancho(t[i], px) + (o.tr || 0); L.push(l); } return { L, l: L.map((q) => q.l[0]), cajas: L.map((q) => q.caja) }; }
  // Codigo de barras (conference): la primera letra deja rebanadas cada vez mas delgadas
  function rebanadas(tl, p, l, t, o) { const s = l.l[0], n = o.n || 7, w = s._w, E = []; for (let i = 1; i <= n; i++) { const a = Math.max(5, w * (.36 - i * .042)), g = el(p, { left: s._x - i * w * (o.sep || .34) + "px", top: s._y + "px", width: a + "px", height: s._h + "px", background: o.c, transform: `skewX(${SK}deg)`, zIndex: o.z || "auto" }); tl.fromTo(g, { x: i * w * .34, scaleX: 0, transformOrigin: "100% 50%" }, { x: 0, scaleX: 1, duration: .4, ease: "expo.out", immediateRender: true }, t + i * .035); E.push(g); } suena("raya", t + .1, 1.2); return E; }
  // Ecos (boxeo): la misma palabra cada vez mas grande por detras, blanca con filo de color
  function ecos(tl, p, w, t, o) { const n = o.n || 6, g = capa(p, o.z), S = []; for (let i = n; i >= 0; i--) { const l = letrero(g, w, { al: "c", x: W / 2, y: o.y, px: o.px, est: o.est || 1.2, z: 20 - i, c: i ? "#ffffff" : o.c0 || "#ffffff", cabe: o.cabe, adorno: i > 0 }); l.caja.style.transformOrigin = "50% 50%"; l.l.forEach((q, j) => { const u = q.querySelector("span"); u.style.webkitTextStroke = (i ? (o.g || 26) / (1 + i * .22) : (o.g || 26)) + "px " + o.filo(j / Math.max(1, w.length - 1), i / n); u.style.paintOrder = "stroke fill"; }); const k = Math.pow(o.r || 1.42, i); S.push([l, i, k]); if (i) { l.caja.style.opacity = 0; tl.set(l.caja, { opacity: 1 }, t + .03 + i * (o.paso || .045)); } tl.fromTo(l.caja, { scale: i ? k * .55 : .4 }, { scale: k, duration: .42, ease: "expo.out", immediateRender: true }, t + i * (o.paso || .045)); if (o.f) tl.to(l.caja, { scale: k * (1.03 + i * .05), duration: Math.max(.1, o.f - t - .5), ease: "none" }, t + .47 + i * (o.paso || .045)); } suena("golpe", t + .05, 1); suena("boom", t + .16, .8); return S; }
  // El degradado se cierra en cruz sobre fondo oscuro (boxeo)
  function cruzcierra(tl, p, t, c, z) { const E = [[-60, -60, W + 120, 640, 0], [-60, 1340, W + 120, 640, 0], [-60, 560, 700, 800, 1], [440, 560, 700, 800, 1]].map(([x, y, w, h]) => bloque(p, x, y, w, h, c, { z, sk: 0 })), g = [E[0], E[1]]; suena("barrido", t + .16, 1); tl.fromTo(g, { scaleX: 1.2 }, { scaleX: .0, duration: .42, ease: "power3.inOut", immediateRender: false }, t); tl.fromTo(E[2], { x: 0 }, { x: -900, duration: .42, ease: "power3.inOut", immediateRender: false }, t); tl.fromTo(E[3], { x: 0 }, { x: 900, duration: .42, ease: "power3.inOut", immediateRender: false }, t); return E; }
  // Se escribe letra por letra
  const escribe = (tl, l, t, paso = .045) => { l.l.forEach((q, i) => { q.style.visibility = "hidden"; tl.set(q, { visibility: "visible" }, t + i * paso); suena("tic", t + i * paso, 1.2); }); };
  // Destello de pelicula quemada: mancha caliente que cruza y deja la toma en blanco
  function destello(tl, p, t, o = {}) { const g = capa(p, o.z || 60), a = el(g, { left: "-60%", top: "-20%", width: "220%", height: "140%", background: `radial-gradient(ellipse 42% 60% at 50% 50%,#fffdf4 0%,#fff6d8 34%,${o.c1 || "#ffb400"} 56%,${o.c2 || "#ff3c00"} 74%,transparent 92%)`, mixBlendMode: "screen" }), b = capa(g); b.style.background = "#fffdf6"; g.style.display = "none"; tl.set(g, { display: "block" }, t); tl.fromTo(a, { x: 1500, opacity: .5 }, { x: 0, opacity: 1, duration: .16, ease: "power2.in", immediateRender: false }, t); tl.fromTo(b, { opacity: 0 }, { opacity: 1, duration: .07, ease: "none", immediateRender: false }, t + .12); tl.to(b, { opacity: 0, duration: .22, ease: "power2.out" }, t + .24); tl.to(a, { x: -1700, opacity: 0, duration: .32, ease: "power2.out" }, t + .24); tl.set(g, { display: "none" }, t + .58); suena("boom", t + .18, .9); suena("barrido", t + .14, 1.2); }
  // Persianas: tiras que entran de los dos lados
  function persianas(tl, raiz, t, o) { const n = o.n || 10, h = H / n, g = capa(raiz, o.z || 50); for (let i = 0; i < n; i++) { const c = o.c[i % o.c.length], d = i % 2 ? 1 : -1, e = el(g, { left: 0, top: i * h - 1 + "px", width: W + "px", height: h + 2 + "px", background: c, visibility: "hidden" }); tl.set(e, { visibility: "visible" }, t); tl.fromTo(e, { x: d * W }, { x: 0, duration: .2, ease: "power3.out", immediateRender: false }, t + (i % 3) * .02); if (o.sale) tl.to(e, { x: -d * W * 1.05, duration: .22, ease: "power3.in" }, t + o.sale + (i % 3) * .02); } if (o.sale) tl.set(g, { display: "none" }, t + o.sale + .3); suena("barrido", t + .14, 1.2); return g; }
  // Lienzo que se redibuja con el tiempo
  function lienzo(tl, p, t0, t1, pinta, o = {}) { const k = o.k || 1, c = el(p, { left: 0, top: 0, width: W + "px", height: H + "px", zIndex: o.z || "auto" }, "canvas"); c.width = W * k; c.height = H * k; const x = c.getContext("2d"), st = { _u: -1, get u() { return this._u; }, set u(v) { this._u = v; x.setTransform(k, 0, 0, k, 0, 0); pinta(x, v); } }; tl.fromTo(st, { u: 0 }, { u: t1 - t0, duration: t1 - t0, ease: "none", immediateRender: true }, t0); return c; }
  // Arena de noche: reflectores que barren, humo, publico y flashes de camara
  function arena(tl, p, t0, t1, o = {}) { const R = az(21), PU = [...Array(520)].map(() => [R() * W, 1330 + Math.pow(R(), 1.4) * 640, R(), R()]), FL = [...Array(46)].map(() => [R() * W, 1180 + R() * 560, R() * (t1 - t0), .5 + R()]), LU = [...Array(26)].map((_, i) => [40 + (i % 13) * 84, i < 13 ? 250 : 330, R()]), RG = o.rayo || "200,214,255";
    return lienzo(tl, p, t0, t1, (x, u) => { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#0a0a10"); g.addColorStop(.62, "#12121c"); g.addColorStop(1, "#030306"); x.globalCompositeOperation = "source-over"; x.fillStyle = g; x.fillRect(0, 0, W, H);
      x.globalCompositeOperation = "lighter"; const h = x.createRadialGradient(540, 1150, 30, 540, 1150, 760); h.addColorStop(0, `rgba(${RG},.34)`); h.addColorStop(1, `rgba(${RG},0)`); x.fillStyle = h; x.fillRect(0, 0, W, H);
      for (let i = 0; i < 12; i++) { const bx = i * 98, s = Math.sin(u * (1.1 + (i % 4) * .33) + i * 1.7), an = s * .62 + (bx - 540) / 1500, L = 1750, w0 = 7, w1 = 74 + 26 * (i % 3), ex = bx + Math.sin(an) * L, ey = 210 + Math.cos(an) * L, q = x.createLinearGradient(bx, 210, ex, ey), a = (.10 + .17 * Math.max(0, Math.sin(u * 2.3 + i * 2.1))); q.addColorStop(0, `rgba(${i % 4 === 1 && o.rayo2 ? o.rayo2 : RG},${a * 2.2})`); q.addColorStop(.75, `rgba(${RG},${a * .32})`); q.addColorStop(1, `rgba(${RG},0)`); x.fillStyle = q; x.beginPath(); x.moveTo(bx - w0, 210); x.lineTo(bx + w0, 210); x.lineTo(ex + w1, ey); x.lineTo(ex - w1, ey); x.fill(); }
      LU.forEach(([a, b, r]) => { const on = .55 + .45 * Math.sin(u * 7 + r * 20), q = x.createRadialGradient(a, b, 0, a, b, 46); q.addColorStop(0, `rgba(255,255,255,${on})`); q.addColorStop(.2, `rgba(${RG},${on * .55})`); q.addColorStop(1, `rgba(${RG},0)`); x.fillStyle = q; x.fillRect(a - 46, b - 46, 92, 92); });
      for (let i = 0; i < 7; i++) { const a = ((i * 260 + u * (60 + i * 11)) % 1700) - 300, b = 1050 + (i % 3) * 170, q = x.createRadialGradient(a, b, 10, a, b, 420); q.addColorStop(0, `rgba(${RG},.085)`); q.addColorStop(1, `rgba(${RG},0)`); x.fillStyle = q; x.fillRect(a - 420, b - 420, 840, 840); }
      x.globalCompositeOperation = "source-over"; PU.forEach(([a, b, r, s]) => { const y = b + Math.abs(Math.sin(u * (5 + s * 3) + r * 9)) * -12, k = 17 + (b - 1330) * .045; x.fillStyle = `rgba(${5 + r * 16},${5 + r * 16},${10 + r * 24},1)`; x.beginPath(); x.arc(a, y, k, 0, 7); x.rect(a - k * 1.5, y + k * .7, k * 3, 130); x.fill(); if (s > .86) { x.beginPath(); x.rect(a - 4 - k, y - 74, 11, 96); x.fill(); } });
      x.globalCompositeOperation = "lighter"; FL.forEach(([a, b, w, k]) => { const v = u - w; if (v < 0 || v > .16) return; const s = (1 - v / .16) * k, q = x.createRadialGradient(a, b, 0, a, b, 130 * k); q.addColorStop(0, `rgba(255,255,255,${s})`); q.addColorStop(.12, `rgba(230,238,255,${s * .6})`); q.addColorStop(1, "rgba(200,214,255,0)"); x.fillStyle = q; x.fillRect(a - 170, b - 170, 340, 340); }); }, { z: o.z }); }
  // Letrero corrido que frena y luego se estira letra por letra (lunes a viernes)
  function corre(tl, l, t, f, o = {}) { const n = l.l.length, a = o.a || 900, sale = Math.min(.5, (f - t) * .3); tl.fromTo(l.caja, { x: a }, { x: 0, duration: .42, ease: "expo.out", immediateRender: true }, t); tl.to(l.caja, { x: -(o.b || 70), duration: Math.max(.1, f - t - .42), ease: "none" }, t + .42); l.l.forEach((q, i) => { tl.to(q, { x: (i - n + 1) * -1 * (o.abre || 0) - (n - i) * (o.jala || 130), duration: sale, ease: "power3.in" }, f - sale); }); suena("barrido", t + .16, 1, .4); suena("golpe", t + .3, .7); suena("barrido", f - .1, 1, -.4); }
  const puntos = (p, y, c, z, n = 27) => { const g = el(p, { left: "-40px", top: y + "px", width: W + 80 + "px", height: "10px", zIndex: z || "auto", backgroundImage: `linear-gradient(90deg,${c} 58%,transparent 58%)`, backgroundSize: (W + 80) / n + "px 10px" }); return g; };
  // Anillos de marcador (picante)
  function anillo(tl, p, cx, cy, L, t0, t1, z) { const s = svg(p, z); L.forEach(([r, g, c, a, b, v], i) => { const P = 2 * Math.PI * r, e = nodo(s, "circle", { cx, cy, r, fill: "none", stroke: c, "stroke-width": g, "stroke-dasharray": a > 0 ? `${P * a} ${P * (1 - a)}` : `${-a} ${-a * .7}` }); tl.fromTo(e, { rotation: b - v * .9, svgOrigin: `${cx} ${cy}`, scale: .2, opacity: 0 }, { rotation: b, scale: 1, opacity: 1, svgOrigin: `${cx} ${cy}`, duration: .5, ease: "expo.out", immediateRender: true }, t0 + i * .05); tl.to(e, { rotation: b + v * (t1 - t0), duration: Math.max(.1, t1 - t0 - .5), ease: "none" }, t0 + .5 + i * .05); }); suena("sube", t0 + .3, .6); return s; }
  // Corte por renglones: la escena sale partida en tiras que se jalan a distinto lado. hace(p) dibuja el mismo contenido en cada tira
  function tiras(tl, p, n, t, hace, o = {}) { const h = H / n, R = az(o.sem || 4), G = []; for (let i = 0; i < n; i++) { const v = el(p, { left: 0, top: i * h + "px", width: W + "px", height: h + 1 + "px", overflow: "hidden" }), q = el(v, { left: 0, top: -i * h + "px", width: W + "px", height: H + "px" }); hace(q, i); const d = R() < .5 ? -1 : 1; tl.to(v, { x: d * (30 + R() * 60), duration: .1, ease: "steps(2)" }, t + R() * .06); tl.to(v, { x: d * (W + 200), duration: .26, ease: "power3.in" }, t + .1 + R() * .14); G.push(v); } suena("raya", t + .02, 1.4); suena("barrido", t + .3, 1); return G; }
  // Ventana de bloques escalonados (en L) por donde se ve algo. R = [[x,y,w,h]...]
  const ventana = (p, R, z) => { const g = capa(p, z), sk = Math.tan((-SK * Math.PI) / 180); g.style.clipPath = `path('${R.map(([x, y, w, h]) => { const a = (sk * h) / 2; return `M${x + a} ${y}L${x + w + a} ${y}L${x + w - a} ${y + h}L${x - a} ${y + h}Z`; }).join("")}')`; return g; };
  // Pasto pintado: franjas con textura, para los recortes
  function pasto(p, x, y, w, h, c1, c2, z) { const c = el(p, { left: x + "px", top: y + "px", width: w + "px", height: h + "px", zIndex: z || "auto" }, "canvas"); c.width = w; c.height = h; const g = c.getContext("2d"), R = az(5), q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, c1); q.addColorStop(1, c2); g.fillStyle = q; g.fillRect(0, 0, w, h); for (let i = 0; i < w * h / 160; i++) { const a = R() * w, b = R() * h, l = 5 + (b / h) * 22; g.strokeStyle = R() < .5 ? "rgba(255,255,255,.10)" : "rgba(0,0,0,.17)"; g.lineWidth = 1 + (b / h) * 1.6; g.beginPath(); g.moveTo(a, b); g.lineTo(a + (R() - .5) * 9, b - l); g.stroke(); } return c; }
  // ---------- jugadores del banco de imagenes: M.jugador(p, papel, x, y, ancho, alto, o) lo acomoda dentro de esa caja, parado en su orilla de abajo ----------
  // papel: tiro, chilena, festejo, portero, ataja, corre, cabeza, pecho, barrida, capitan, roja, amarilla, banderin, senala, linea, pasto.  o.c: color de la ropa ("principal"|"segundo"); o.duo: a dos tintas [oscuro, claro]; o.filo: orilla blanca; o.mira: "d"|"i"
  // o.cara = [x, y]: en vez de pararlo en la caja, pone su cara en ese punto y crece desde ahi (o.hacia = lado para donde queda el cuerpo)
  const CARA = { 14: [.66, .09], 7: [.56, .09], 24: [.79, .09], 25: [.44, .09], 12: [.64, .10], 15: [.60, .09], 22: [.59, .10], 5: [.76, .07], 19: [.65, .08], 11: [.72, .15], 18: [.36, .12] };
  function jugador(p, papel, x, y, w, h, o = {}) {
    const J = window.D.jugador(papel, o), k = Math.min(w / J.w, h / J.h) * (o.k || 1), an = J.w * k, al = J.h * k, c = o.cara && (CARA[J.n] || [.5, .1]), X = c ? o.cara[0] - c[0] * an : x + (o.al === "i" ? 0 : o.al === "d" ? w - an : (w - an) / 2), Y = c ? o.cara[1] - c[1] * al : y + (o.arriba ? 0 : h - al), e = M.img(p, J.src, X, Y, an, { z: o.z, orig: c ? `${c[0] * 100}% ${c[1] * 100}%` : o.orig || "50% 60%" });
    if (c && o.hacia && (o.hacia === "i") !== (c[0] > .5)) { e.style.scale = "-1 1"; e._volteado = true; }
    if (o.mira && (o.mira === "d") !== (J.mira > 0)) { e.style.scale = "-1 1"; e._volteado = true; } e._x = X; e._y = Y; e._w = an; e._h = al; return e;
  }
  // ---------- escudo: entra con uno de los clips de la liga (rotan solos) y al final queda el escudo oficial, que se acomoda en su lugar ----------
  // o.a = [x, y, ancho] donde se queda; o.suelta = segundo en que se va el fondo oscuro; o.fondo; o.sin = sin fondo. Devuelve { e: escudo, fin }
  // quepa: el escudo oficial siempre se ve entero y al centro, aunque en el clip salga mas grande que la pantalla
  const quepa = (E, w = 920) => ({ scale: Math.min(1, w / E.w), x: W / 2 - (E.x + E.w / 2), y: 0 });
  function sello(tl, p, t, o = {}) {
    const S = window.D.sello, z = o.z || 70, g = capa(p, z), fo = el(g, { left: "-60px", top: "-60px", width: W + 120 + "px", height: H + 120 + "px", background: o.fondo || "radial-gradient(90% 60% at 50% 44%,#1a2c86 0%,#0a1238 52%,#03050f 100%)" }); g.style.display = "none"; tl.set(g, { display: "block" }, t); if (o.sin) fo.style.opacity = 0;
    const C = S.entra, E = C ? { x: C.x0 + C.caja[0] * C.s, y: C.y0 + C.caja[1] * C.s, w: C.caja[2] * C.s } : { x: 130, y: 460, w: 820 }, tope = o.max || 1.5, d = C ? Math.min(tope, C.n / (30 * C.vel)) : .55, fin = t + d; let cl = null;
    const e = M.img(g, "a/escudo.png", E.x, E.y, E.w, { z: 3 }); e._x = E.x; e._y = E.y; e._w = E.w; e._h = E.w * S.alto;
    if (C) { cl = M.img(g, C.src(0), C.x0, C.y0, C.w * C.s, { z: 2 }); const st = { _u: 0, get u() { return this._u; }, set u(v) { this._u = v; cl.src = C.src(Math.min(C.n - 1, Math.floor(v))); } }; tl.fromTo(st, { u: 0 }, { u: C.n - .01, duration: d, ease: "none", immediateRender: false }, t); e.style.visibility = "hidden"; tl.set(e, { visibility: "visible" }, fin - .05); tl.fromTo(e, { opacity: 0 }, { opacity: 1, duration: .09, ease: "none", immediateRender: false }, fin - .05); tl.to(cl, { opacity: 0, duration: .06, ease: "none" }, fin - .02);
      const br = el(g, { left: E.x + E.w * .5 - 760 + "px", top: E.y + e._h * .42 - 760 + "px", width: "1520px", height: "1520px", zIndex: 4, background: "radial-gradient(50% 50% at 50% 50%,#ffffff 0%,rgba(255,255,255,.55) 26%,rgba(255,255,255,0) 100%)", mixBlendMode: "screen", opacity: 0 }); tl.fromTo(br, { opacity: 0, scale: .35 }, { opacity: .95, scale: .8, duration: .1, ease: "power2.in", immediateRender: false }, fin - .1); tl.to(br, { opacity: 0, scale: 1.25, duration: .32, ease: "power2.out" }, fin); }
    else { tl.fromTo(e, { scale: 5, opacity: 0 }, { scale: 1, opacity: 1, duration: d, ease: "expo.out", immediateRender: false }, t); }
    suena("sube", t + d * .75, 1.1); suena("barrido", t + .25, 1); suena("boom", fin - .02, 1); suena("golpe", fin, .9);
    const su = Math.max(fin + .12, o.suelta || 0); const q0 = quepa(E), dq = Math.min(.16, (su - fin) * .8); if (q0.scale < 1 || Math.abs(q0.x) > 4) tl.fromTo(e, { scale: 1, x: 0 }, { ...q0, duration: dq, ease: "power3.out", immediateRender: false }, fin); tl.fromTo(e, { ...q0 }, { ...q0, scale: q0.scale * 1.045, duration: Math.max(.05, su - fin - dq), ease: "none", immediateRender: false }, fin + dq);
    if (o.a) { const [ax, ay, aw] = o.a, k = aw / E.w; tl.to(e, { x: ax + aw / 2 - (E.x + E.w / 2), y: ay + (aw * S.alto) / 2 - (E.y + e._h / 2), scale: k, duration: .5, ease: "expo.inOut" }, su); if (o.f) tl.to(e, { scale: k * 1.05, duration: Math.max(.1, o.f - su - .5), ease: "none" }, su + .5); suena("barrido", su + .22, 1.1); }
    if (!o.sin) { tl.fromTo(fo, { clipPath: "polygon(-10px 0px,1400px 0px,1090px 2040px,-320px 2040px)" }, { clipPath: o.a && o.a[0] > 400 ? "polygon(1400px 0px,1400px 0px,1090px 2040px,1090px 2040px)" : "polygon(-10px 0px,-10px 0px,-320px 2040px,-320px 2040px)", duration: .42, ease: "power3.inOut", immediateRender: false }, su + .04); tl.set(fo, { display: "none" }, su + .5); }
    return { e, g, fin, su };
  }
  // Apertura: el escudo ya esta en pantalla en el primer cuadro y se va con la salida de un clip, dejando ver la primera escena. Dura lo que diga abreDura().
  const abreDura = () => { const C = window.D.sello.sale; return .3 + (C ? Math.min(.95, C.n / (30 * C.vel)) : .4); };
  function abreSello(tl, p, z) {
    const S = window.D.sello, C = S.sale, g = capa(p, z || 90), fo = el(g, { left: "-60px", top: "-60px", width: W + 120 + "px", height: H + 120 + "px", background: "radial-gradient(90% 60% at 50% 44%,#1a2c86 0%,#0a1238 52%,#03050f 100%)" }), q = .3, d = abreDura() - q, E = C ? { x: C.x0 + C.caja[0] * C.s, y: C.y0 + C.caja[1] * C.s, w: C.caja[2] * C.s } : { x: 130, y: 460, w: 820 }, e = M.img(g, "a/escudo.png", E.x, E.y, E.w, { z: 3 });
    const q0 = quepa(E, 880); if (C) { tl.fromTo(e, { ...q0, scale: q0.scale * 1.06 }, { ...q0, duration: q - .1, ease: "power2.out", immediateRender: true }, 0); tl.to(e, { x: 0, y: 0, scale: 1, duration: .1, ease: "power2.in" }, q - .1); } else tl.fromTo(e, { scale: 1.09 }, { scale: 1, duration: q, ease: "power2.out", immediateRender: true }, 0); suena("golpe", .04, .9);
    if (C) { const cl = M.img(g, C.src(0), C.x0, C.y0, C.w * C.s, { z: 2 }); cl.style.visibility = "hidden"; const st = { _u: 0, get u() { return this._u; }, set u(v) { this._u = v; cl.src = C.src(Math.min(C.n - 1, Math.floor(v))); } }; tl.set(cl, { visibility: "visible" }, q); tl.set(e, { visibility: "hidden" }, q + .034); tl.fromTo(st, { u: 0 }, { u: C.n - .01, duration: d, ease: "none", immediateRender: false }, q); }
    else tl.to(e, { scale: 7, opacity: 0, duration: d, ease: "power3.in" }, q);
    tl.fromTo(fo, { clipPath: "polygon(-10px 0px,1400px 0px,1090px 2040px,-320px 2040px)" }, { clipPath: "polygon(1400px 0px,1400px 0px,1090px 2040px,1090px 2040px)", duration: .38, ease: "power3.inOut", immediateRender: false }, q + d * .25); suena("barrido", q + d * .45, 1.2); suena("entra", q + .1, 1.2); tl.set(g, { display: "none" }, q + d); return g;
  }
  Object.assign(M, { jugador, quepa, sello, abreSello, abreDura, caja, capa, tinta, abanico, tapa, escalera, rebanadas, ecos, cruzcierra, escribe, destello, persianas, lienzo, arena, corre, puntos, anillo, tiras, ventana, pasto });
})();

return M;
}
