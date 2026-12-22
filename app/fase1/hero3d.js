// Mi Liga — pieza 3D premium SOLO para la portada/entrada.
// Three.js se importa de forma diferida desde CDN después de pintar la
// portada. El escudo SVG de respaldo ya está en pantalla: si WebGL, el CDN
// o la señal fallan, la portada queda completa igual. Tras la primera visita
// con señal, el service worker guarda el módulo en caché (ver sw.js).
const THREE_CDN = "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

let threePromise = null;
let lastFailureAt = 0;
let active = null;

function loadThree() {
  if (!threePromise) {
    threePromise = import(/* @vite-ignore */ THREE_CDN).catch((err) => {
      threePromise = null;
      lastFailureAt = Date.now();
      throw err;
    });
  }
  return threePromise;
}

function shieldShape(scale = 1) {
  const s = new THREE.Shape();
  // Proporción de escudo clásico: ancho 2.1, alto 2.55 (nada de juguete).
  s.moveTo(0, 1.28);
  s.bezierCurveTo(0.42, 1.12, 0.78, 1.04, 1.05, 0.98);
  s.lineTo(1.05, 0.12);
  s.bezierCurveTo(1.05, -0.55, 0.62, -1.02, 0, -1.28);
  s.bezierCurveTo(-0.62, -1.02, -1.05, -0.55, -1.05, 0.12);
  s.lineTo(-1.05, 0.98);
  s.bezierCurveTo(-0.78, 1.04, -0.42, 1.12, 0, 1.28);
  if (scale !== 1) {
    const pts = s.getPoints(48).map((p) => new THREE.Vector2(p.x * scale, p.y * scale));
    return new THREE.Shape(pts);
  }
  return s;
}

let THREE = null;

function buildScene(colors, dark) {
  const scene = new THREE.Scene();
  const group = new THREE.Group();
  scene.add(group);

  const primary = new THREE.Color(colors.primary || "#14532d");
  const accent = new THREE.Color(colors.accent || "#c9a227");
  const deep = primary.clone().multiplyScalar(dark ? 0.72 : 0.82);
  const face = primary.clone().lerp(new THREE.Color(dark ? "#1d5c3d" : "#17573a"), 0.45);

  const goldMat = new THREE.MeshPhysicalMaterial({
    color: accent, metalness: 0.82, roughness: 0.32,
    clearcoat: 0.35, clearcoatRoughness: 0.4,
  });
  const rimMat = new THREE.MeshPhysicalMaterial({
    color: deep, metalness: 0.25, roughness: 0.42,
    clearcoat: 0.5, clearcoatRoughness: 0.35,
  });
  const faceMat = new THREE.MeshPhysicalMaterial({
    color: face, metalness: 0.12, roughness: 0.38,
    clearcoat: 0.65, clearcoatRoughness: 0.28,
  });

  // Aro dorado fino: escudo apenas mayor, detrás.
  const rim = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shieldShape(1.045), {
      depth: 0.16, bevelEnabled: true, bevelThickness: 0.035,
      bevelSize: 0.035, bevelSegments: 3, curveSegments: 36,
    }), goldMat);
  rim.position.z = -0.10;
  group.add(rim);

  // Cuerpo del escudo con bisel suave.
  const body = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shieldShape(1), {
      depth: 0.20, bevelEnabled: true, bevelThickness: 0.045,
      bevelSize: 0.045, bevelSegments: 4, curveSegments: 36,
    }), rimMat);
  body.position.z = -0.06;
  group.add(body);

  // Cara interior, un paso más clara: profundidad sin saturar.
  const inner = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shieldShape(0.86), {
      depth: 0.07, bevelEnabled: true, bevelThickness: 0.025,
      bevelSize: 0.025, bevelSegments: 3, curveSegments: 36,
    }), faceMat);
  inner.position.z = 0.16;
  group.add(inner);

  // Línea dorada interior siguiendo el contorno.
  const outlinePts = shieldShape(0.925).getPoints(72)
    .map((p) => new THREE.Vector3(p.x, p.y, 0.255));
  const outline = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(outlinePts),
    new THREE.LineBasicMaterial({ color: accent, transparent: true, opacity: 0.9 }));
  group.add(outline);

  // Balón facetado al centro, proporcionado con el escudo.
  const ball = new THREE.Group();
  const ballR = 0.46;
  const ballMat = new THREE.MeshPhysicalMaterial({
    color: dark ? "#f2eee1" : "#fffdf6", metalness: 0.02, roughness: 0.34,
    clearcoat: 0.55, clearcoatRoughness: 0.3, flatShading: true,
  });
  const sphere = new THREE.Mesh(new THREE.IcosahedronGeometry(ballR, 2), ballMat);
  ball.add(sphere);

  // Pentágonos oscuros del balón, pegados a la esfera.
  const patchMat = new THREE.MeshStandardMaterial({
    color: deep, metalness: 0.15, roughness: 0.5, flatShading: true,
  });
  const goldPatchMat = new THREE.MeshPhysicalMaterial({
    color: accent, metalness: 0.75, roughness: 0.35, flatShading: true,
  });
  const dirs = [
    [0, 0.18, 1], [0.78, 0.42, 0.62], [-0.78, 0.42, 0.62],
    [0.55, -0.72, 0.62], [-0.55, -0.72, 0.62], [0, 0.95, 0.45],
  ];
  dirs.forEach(([x, y, z], i) => {
    const dir = new THREE.Vector3(x, y, z).normalize();
    const patch = new THREE.Mesh(
      new THREE.CylinderGeometry(0.145, 0.165, 0.045, 5),
      i === 0 ? goldPatchMat : patchMat);
    patch.position.copy(dir.clone().multiplyScalar(ballR * 0.965));
    patch.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    patch.rotateY(i * 0.63);
    ball.add(patch);
  });
  // Costuras finas.
  [[0.5, 0.2, 0], [-0.4, 1.1, 0.3], [1.2, -0.3, 0.5]].forEach(([rx, ry, rz]) => {
    const seam = new THREE.Mesh(
      new THREE.TorusGeometry(ballR * 0.995, 0.006, 6, 72),
      new THREE.MeshBasicMaterial({ color: deep, transparent: true, opacity: 0.35 }));
    seam.rotation.set(rx, ry, rz);
    ball.add(seam);
  });
  ball.position.set(0, 0.08, 0.42);
  group.add(ball);

  // Laurel fino a los lados: dos arcos dorados con hojas pequeñas.
  [-1, 1].forEach((side) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.52, -1.06, 0.18),
      new THREE.Vector3(side * 0.94, -0.72, 0.20),
      new THREE.Vector3(side * 1.02, -0.18, 0.20),
      new THREE.Vector3(side * 0.94, 0.34, 0.18),
    ]);
    const stem = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 32, 0.014, 6), goldMat);
    group.add(stem);
    for (let i = 0; i < 6; i++) {
      const t = 0.08 + i * 0.16;
      const p = curve.getPoint(t);
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), goldMat);
      leaf.scale.set(1.35, 0.5, 0.35);
      leaf.position.copy(p).add(new THREE.Vector3(side * 0.03, 0.02, 0.01));
      leaf.rotation.z = side * (0.9 - t * 0.9);
      group.add(leaf);
    }
  });

  // Base elíptica suave: apoyo visual, sin pedestal de juguete.
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.92, 1.02, 0.07, 56),
    new THREE.MeshPhysicalMaterial({
      color: dark ? "#0c2e1f" : "#123f29", metalness: 0.3, roughness: 0.4,
      clearcoat: 0.4, transparent: true, opacity: 0.92,
    }));
  base.scale.z = 0.42;
  base.position.set(0, -1.46, 0.02);
  group.add(base);
  const baseLine = new THREE.Mesh(
    new THREE.TorusGeometry(0.97, 0.012, 6, 72), goldMat);
  baseLine.scale.set(1, 0.42, 1);
  baseLine.rotation.x = Math.PI / 2;
  baseLine.position.set(0, -1.425, 0.02);
  group.add(baseLine);

  // Luz suave de estudio: sin neón, sin brillos duros.
  scene.add(new THREE.HemisphereLight(
    dark ? 0xf5f2ea : 0xffffff, dark ? 0x0a1f14 : 0xdfe5d8, dark ? 0.85 : 1.0));
  const key = new THREE.DirectionalLight(0xfff3d9, dark ? 2.1 : 1.7);
  key.position.set(2.6, 3.4, 4.2);
  scene.add(key);
  const fill = new THREE.DirectionalLight(dark ? 0xbcd6c4 : 0xe8efe2, 0.55);
  fill.position.set(-3.2, 0.6, 2.4);
  scene.add(fill);
  const rimLight = new THREE.PointLight(accent, dark ? 5 : 2.5, 9);
  rimLight.position.set(0, 1.8, -1.6);
  scene.add(rimLight);

  group.rotation.x = -0.04;
  return { scene, group, ball };
}

export function mountHero3D(stage, colors) {
  unmountHero3D();
  if (!stage) return;
  if (Date.now() - lastFailureAt < 30000) return; // respaldo SVG, sin reintentar en bucle

  let cancelled = false;
  const start = () => {
    if (cancelled || !stage.isConnected) return;
    loadThree().then((mod) => {
      if (cancelled || !stage.isConnected) return;
      THREE = mod;
      try { init(stage, colors, () => cancelled); }
      catch (e) { lastFailureAt = Date.now(); /* queda el respaldo SVG */ }
    }).catch(() => { /* sin señal o CDN caído: respaldo SVG */ });
  };
  // Diferido: primero pinta la portada completa con el respaldo.
  if ("requestIdleCallback" in window) requestIdleCallback(start, { timeout: 900 });
  else setTimeout(start, 120);

  active = { cancel: () => { cancelled = true; }, dispose: null };
}

function init(stage, colors, isCancelled) {
  const dark = document.documentElement.dataset.theme !== "light";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = dark ? 1.06 : 1.0;
  renderer.domElement.className = "hero-3d-canvas";
  renderer.domElement.setAttribute("aria-hidden", "true");

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 30);
  camera.position.set(0, 0.12, 6.4);
  camera.lookAt(0, -0.05, 0);

  const { scene, group, ball } = buildScene(colors || {}, dark);
  stage.appendChild(renderer.domElement);

  let raf = 0, running = false, visible = true;
  let targetY = 0, targetX = -0.04, dragY = 0, dragX = 0;
  let dragging = false, lastX = 0, lastY = 0, velocityY = 0;
  const clock = new THREE.Clock();

  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    draw(0);
  }
  function draw(t) {
    if (!reduced && !dragging) {
      targetY = Math.sin(t * 0.55) * 0.16 + dragY;
      targetX = -0.04 + Math.sin(t * 0.42) * 0.025 + dragX;
      group.position.y = Math.sin(t * 0.9) * 0.035;
      ball.rotation.y = Math.sin(t * 0.5) * 0.22;
    } else {
      targetY = dragY;
      targetX = -0.04 + dragX;
    }
    group.rotation.y += (targetY - group.rotation.y) * 0.08;
    group.rotation.x += (targetX - group.rotation.x) * 0.08;
    renderer.render(scene, camera);
  }
  function loop() {
    if (!running) return;
    draw(clock.getElapsedTime());
    raf = requestAnimationFrame(loop);
  }
  function setRunning(on) {
    if (on && !running && visible && !document.hidden) {
      running = true;
      clock.start();
      raf = requestAnimationFrame(loop);
    } else if (!on && running) {
      running = false;
      cancelAnimationFrame(raf);
    }
  }

  const ro = new ResizeObserver(resize);
  ro.observe(stage);
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (!reduced) setRunning(visible);
  }, { threshold: 0.05 });
  io.observe(stage);
  const onVis = () => { if (!reduced) setRunning(!document.hidden); };
  document.addEventListener("visibilitychange", onVis);

  // Arrastre con el dedo o el ratón: gira suave y regresa al soltar.
  // touch-action: pan-y en CSS deja el desplazamiento vertical de la página.
  const el = renderer.domElement;
  const onDown = (e) => {
    dragging = true; lastX = e.clientX; lastY = e.clientY; velocityY = 0;
    el.setPointerCapture?.(e.pointerId);
    if (reduced) setRunning(true);
  };
  const onMove = (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
    velocityY = dx * 0.0035;
    dragY = THREE.MathUtils.clamp(dragY + dx * 0.006, -0.85, 0.85);
    dragX = THREE.MathUtils.clamp(dragX + dy * 0.003, -0.28, 0.28);
    if (reduced) draw(0);
  };
  const onUp = () => {
    dragging = false;
    if (reduced) { setRunning(false); draw(0); }
  };
  el.addEventListener("pointerdown", onDown);
  el.addEventListener("pointermove", onMove);
  el.addEventListener("pointerup", onUp);
  el.addEventListener("pointercancel", onUp);

  resize();
  draw(0);
  if (isCancelled()) { cleanup(); return; }
  // Primer cuadro listo: el 3D entra suave sobre el respaldo.
  requestAnimationFrame(() => stage.classList.add("hero-3d-ready"));
  if (!reduced) setRunning(true);

  function cleanup() {
    setRunning(false);
    ro.disconnect(); io.disconnect();
    document.removeEventListener("visibilitychange", onVis);
    el.removeEventListener("pointerdown", onDown);
    el.removeEventListener("pointermove", onMove);
    el.removeEventListener("pointerup", onUp);
    el.removeEventListener("pointercancel", onUp);
    scene.traverse((o) => {
      o.geometry?.dispose?.();
      const m = o.material;
      (Array.isArray(m) ? m : [m]).forEach((x) => x?.dispose?.());
    });
    renderer.dispose();
    el.remove();
    stage.classList.remove("hero-3d-ready");
  }
  if (active) active.dispose = cleanup;
}

export function unmountHero3D() {
  if (!active) return;
  active.cancel?.();
  active.dispose?.();
  active = null;
}
