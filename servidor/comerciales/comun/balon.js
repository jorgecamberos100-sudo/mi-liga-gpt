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
  // Todos los balones de un video comparten una sola tarjeta de graficos (los celulares solo dejan abrir unas cuantas a la vez) y cada uno se copia a su propio lienzo.
  let uno = null; const LADO = 1024;
  function taller() {
    if (uno) return uno; const cv = document.createElement("canvas"); cv.width = cv.height = LADO; const g = cv.getContext("webgl", { preserveDrawingBuffer: true, premultipliedAlpha: true, antialias: false }); if (!g) return null;
    const pr = g.createProgram(); [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, FS]].forEach(([t, s]) => { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(o)); g.attachShader(pr, o); });
    g.linkProgram(pr); g.useProgram(pr); const b = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); const l = g.getAttribLocation(pr, "p"); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, 2, g.FLOAT, false, 0, 0);
    const U = (k) => g.getUniformLocation(pr, k); g.uniform3fv(U("P"), new Float32Array(P.flat())); g.uniform3fv(U("H"), new Float32Array(H.flat())); const upx = U("px");
    const u = Object.fromEntries(["R", "cl", "md", "os", "pe", "po", "bo", "L", "gr"].map((k) => [k, U(k)]));
    return (uno = { g, cv, pinta(o, L) {
      g.viewport(0, 0, L, L); g.uniform1f(upx, 3 / L); const [cx, sx, cy, sy, cz, sz] = [Math.cos(o.rx || 0), Math.sin(o.rx || 0), Math.cos(o.ry || 0), Math.sin(o.ry || 0), Math.cos(o.rz || 0), Math.sin(o.rz || 0)];
      const m = [cy * cz, sx * sy * cz - cx * sz, cx * sy * cz + sx * sz, cy * sz, sx * sy * sz + cx * cz, cx * sy * sz - sx * cz, -sy, sx * cy, cx * cy];
      g.uniformMatrix3fv(u.R, false, new Float32Array(m)); g.uniform3fv(u.cl, col(o.claro)); g.uniform3fv(u.md, col(o.medio)); g.uniform3fv(u.os, col(o.oscuro)); g.uniform3fv(u.pe, col(o.penta)); g.uniform3fv(u.po, col(o.pentaOsc)); g.uniform3fv(u.bo, col(o.borde)); g.uniform3fv(u.L, new Float32Array(o.luz || [-.5, .75, .6])); g.uniform1f(u.gr, o.grano == null ? .05 : o.grano);
      g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.drawArrays(g.TRIANGLES, 0, 3);
    } });
  }
  function crear(cv) {
    const t = taller(); if (!t) return aMano(cv); // aparato sin graficos 3D
    const x = cv.getContext("2d"); return { pinta(o) { const w = cv.width, L = Math.min(w, LADO); t.pinta(o, L); x.clearRect(0, 0, w, w); x.drawImage(t.cv.lienzo || t.cv, 0, LADO - L, L, L, 0, 0, w, w); } };
  }
  window.Balon = { crear, suelta() { const e = uno && uno.g.getExtension("WEBGL_lose_context"); if (e) e.loseContext(); uno = null; } };
})();
