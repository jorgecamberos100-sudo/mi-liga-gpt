import c from '@sparticuz/chromium'; import p from 'puppeteer-core';
const [,, dir='antes/', roles='jugador,admin', freno='5', modo='web', tema='oscura', veces='2', det='1'] = process.argv;
const b = await p.launch({ args: [...c.args, '--enable-gpu-rasterization'], executablePath: await c.executablePath(), headless: 'shell' }), esp = (t) => new Promise((r) => setTimeout(r, t));
const med = (z) => [...z].sort((a, b) => a - b)[Math.floor((z.length - 1) / 2)];
for (const rol of roles.split(',')) { const R = [[], []];
 for (let k = 0; k < +veces; k++) {
  const x = await b.createBrowserContext(), g = await x.newPage(); await g.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const s = await g.createCDPSession(); await g.goto(`http://localhost:4000/${dir}index.html?modo=${modo}&tema=${tema}#/w/inicio`); await g.waitForSelector('.web, .ap'); await esp(2500);
  for (let e = 0; e < +(process.env.ENTRADAS || 2); e++) {
   await g.evaluate(() => { location.hash = '#/w/entrar'; }); await g.waitForSelector(`[data-rol=${rol}]:not([disabled])`, { visible: true }); if (process.env.CSS) await g.addStyleTag({ content: process.env.CSS }).catch(() => {}); await esp(+(process.env.ANTES || 1800)); const tib = await g.evaluate(() => !!document.getElementById('tibio'));
   await s.send('Emulation.setCPUThrottlingRate', { rate: +freno }); await esp(200);
   const ev = []; const on = (d) => ev.push(...d.value); s.on('Tracing.dataCollected', on);
   await s.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'blink.user_timing', 'cc', 'benchmark', 'disabled-by-default-devtools.timeline', 'v8.execute', 'viz', 'gpu', 'disabled-by-default-cc.debug', '__metadata'] } });
   const r = await g.evaluate(async (rol) => {
    const T = [], t0 = performance.now(); let a = null, pone = 0, ini = 0, fin = 0, cam = 0, sigue = true, panel = 0; performance.mark('TOQUE');
    const mo = new MutationObserver((l) => { if (!panel && document.querySelector('#app .tabbar')) panel = performance.now() - t0; if (ini && !fin) cam += l.length; }); mo.observe(document.getElementById('app'), { childList: true, subtree: true });
    const f = (t) => { const F = document.querySelector('.esc-foto'), q = document.querySelector('#paso .ps-bandera') || (F && F.getAnimations().find((z) => z.effect.getTiming().duration === 900) ? F : null); if (q && !pone) pone = t - t0; if (q && !a) a = q.getAnimations().find((z) => z.effect.getTiming().duration > 300) || null; if (a && !ini && a.startTime != null) { ini = a.startTime - t0; performance.mark('ARRANCA'); } if (ini && !q && !fin) { fin = t - t0; performance.mark('ACABA'); } T.push(t - t0); if (sigue) requestAnimationFrame(f); }; requestAnimationFrame(f);
    document.querySelector(`[data-rol=${rol}]`).click(); const w = performance.now(); while (!fin && performance.now() - w < 7000) await new Promise((o) => setTimeout(o, 60)); await new Promise((o) => setTimeout(o, 700)); sigue = false; mo.disconnect();
    const D = T.map((t, i) => [t, i ? t - T[i - 1] : 0]).filter((z) => z[0] > ini && z[0] <= fin + 1);
    return { pone, panel, ini, fin, cam, n: D.length, mx: Math.max(0, ...D.map((z) => z[1])), mal: D.filter((z) => z[1] > 34).length, D: D.filter((z) => z[1] > 25).map((z) => Math.round(z[0]) + ':' + Math.round(z[1])) };
   }, rol);
   const fin = new Promise((o) => s.once('Tracing.tracingComplete', o)); await s.send('Tracing.end'); await fin; s.off('Tracing.dataCollected', on); await s.send('Emulation.setCPUThrottlingRate', { rate: 1 });
   const m = (n) => (ev.find((q) => q.name === n && q.cat.includes('user_timing')) || {}), t0 = m('TOQUE').ts, hilo = m('TOQUE').tid, pid = m('TOQUE').pid, rel = (t) => Math.round((t - t0) / 1000);
   const X = ev.filter((q) => q.pid === pid && q.tid === hilo && q.ph === 'X' && q.ts > t0 - 1000), larg = X.filter((q) => /RunTask/.test(q.name) && q.dur > 30000 && rel(q.ts) < r.fin + 100);
   const cu = ev.filter((q) => q.name === 'PipelineReporter' && q.ph === 'b' && rel(q.ts) > r.ini && rel(q.ts) < r.fin), est = {}; cu.forEach((q) => { const z = (((q.args || {}).chrome_frame_reporter || (q.args || {}).frame_reporter || {}).state || '?').replace('STATE_', ''); est[z] = (est[z] || 0) + 1; });
   R[e].push(r);
   if (+det > 2) { const nom = {}; ev.filter((q) => q.name === 'thread_name').forEach((q) => { nom[q.pid + ':' + q.tid] = q.args.name; }); const S = {};
    ev.filter((q) => q.ph === 'X' && q.dur > 1500 && !(q.pid === pid && q.tid === hilo) && rel(q.ts) > r.pone && rel(q.ts) < r.fin).forEach((q) => { const k = (nom[q.pid + ':' + q.tid] || q.tid) + ' ' + q.name; (S[k] ||= []).push([rel(q.ts), Math.round(q.dur / 1000)]); });
    Object.entries(S).filter(([k]) => !/RunTask|RunNormal|ThreadPool_Run|ThreadController/.test(k)).map(([k, z]) => [k, z.reduce((a, y) => a + y[1], 0), z.length, z.sort((a, y) => y[1] - a[1]).slice(0, 5).map((y) => y.join('+')).join(' ')]).sort((a, z) => z[1] - a[1]).slice(0, 22).forEach((z) => console.log('     ', z.join(' · '))); }
   if (+det) { console.log(`${dir} ${modo} ${rol} ${e ? 'siguiente' : 'primera'}: puesta ${Math.round(r.pone)} panel ${Math.round(r.panel)} ARRANCA ${Math.round(r.ini)} acaba ${Math.round(r.fin)} | cuadros ${r.n} max ${Math.round(r.mx)} >34: ${r.mal} cambios ${r.cam} tibio ${tib ? 1 : 0} | ${r.D.join(' ')} | ${JSON.stringify(est)}`);
    if (+det > 1) for (const q of larg) { const h = X.filter((z) => z !== q && z.ts >= q.ts && z.ts + z.dur <= q.ts + q.dur && z.dur > 8000 && !/RunTask/.test(z.name)).map((z) => { const d = (z.args || {}).data || {}, bd = (z.args || {}).beginData || {}; return `${z.name}${d.functionName ? ':' + d.functionName + '@' + (d.url || '').split('/').pop() + ':' + d.lineNumber : ''}${bd.dirtyObjects ? '(' + bd.dirtyObjects + ')' : ''}${(z.args || {}).elementCount ? '(' + z.args.elementCount + ')' : ''} ${Math.round(z.dur / 1000)}`; }); console.log(`    ${rel(q.ts)}+${Math.round(q.dur / 1000)}  ${h.slice(0, 12).join(' | ')}`); } }
  }
  await x.close();
 }
 R.forEach((z, e) => z.length && console.log(`= ${dir} ${modo} ${tema} ${rol} ${e ? 'siguiente' : 'primera  '} mitad de ${z.length}: arranca ${Math.round(med(z.map((q) => q.ini)))} dura ${Math.round(med(z.map((q) => q.fin - q.ini)))} cuadros ${med(z.map((q) => q.n))} max ${Math.round(med(z.map((q) => q.mx)))} >34 ${med(z.map((q) => q.mal))} cambios ${med(z.map((q) => q.cam))}`));
}
await b.close();
