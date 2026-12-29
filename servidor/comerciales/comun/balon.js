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
  function crear(cv) {
    const g = cv.getContext("webgl", { preserveDrawingBuffer: true, premultipliedAlpha: true, antialias: false });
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
