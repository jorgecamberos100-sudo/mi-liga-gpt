// Retrato de prueba dibujado (no es nadie): para ver la credencial con foto sin usar la de una persona de verdad.
export function retrato() {
  const c = document.createElement("canvas"); c.width = 720; c.height = 960; const x = c.getContext("2d");
  const deg = (x0, y0, x1, y1, ...s) => { const g = x.createLinearGradient(x0, y0, x1, y1); s.forEach(([p, k]) => g.addColorStop(p, k)); return g; };
  x.fillStyle = deg(0, 0, 720, 960, [0, "#cfd6e2"], [1, "#8b95a8"]); x.fillRect(0, 0, 720, 960);
  x.fillStyle = deg(120, 640, 620, 960, [0, "#1c2333"], [1, "#0c1019"]); x.beginPath(); x.moveTo(40, 960); x.bezierCurveTo(60, 730, 200, 700, 290, 660); x.lineTo(430, 660); x.bezierCurveTo(520, 700, 660, 730, 680, 960); x.fill();
  x.fillStyle = deg(290, 520, 430, 720, [0, "#a96f4b"], [1, "#c48a62"]); x.beginPath(); x.moveTo(292, 520); x.lineTo(428, 520); x.lineTo(436, 672); x.quadraticCurveTo(360, 750, 284, 672); x.fill();
  x.fillStyle = "#b97b55"; [[204, 392], [516, 392]].forEach(([a, b]) => { x.beginPath(); x.ellipse(a, b, 26, 46, 0, 0, 7); x.fill(); });
  x.fillStyle = deg(220, 200, 520, 600, [0, "#d9a077"], [.6, "#c98d64"], [1, "#a56b47"]); x.beginPath(); x.ellipse(360, 380, 152, 206, 0, 0, 7); x.fill();
  x.fillStyle = "#17110e"; x.beginPath(); x.moveTo(200, 360); x.bezierCurveTo(180, 170, 280, 120, 372, 124); x.bezierCurveTo(480, 126, 540, 200, 520, 360); x.bezierCurveTo(508, 300, 490, 270, 456, 250); x.bezierCurveTo(380, 262, 300, 262, 262, 250); x.bezierCurveTo(226, 280, 214, 310, 200, 360); x.fill();
  x.lineCap = "round"; x.strokeStyle = "#1d1410"; x.lineWidth = 13; [[262, 340, 334, 336], [386, 336, 458, 340]].forEach(([a, b, d, e]) => { x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo((a + d) / 2, b - 14, d, e); x.stroke(); });
  [[300, 380], [420, 380]].forEach(([a, b]) => { x.fillStyle = "#fbf7f2"; x.beginPath(); x.ellipse(a, b, 25, 13, 0, 0, 7); x.fill(); x.fillStyle = "#2b1a10"; x.beginPath(); x.arc(a, b, 12, 0, 7); x.fill(); });
  x.strokeStyle = "#9b6342"; x.lineWidth = 8; x.beginPath(); x.moveTo(352, 392); x.quadraticCurveTo(336, 456, 372, 462); x.stroke(); x.strokeStyle = "#8c4a38"; x.lineWidth = 11; x.beginPath(); x.moveTo(304, 514); x.quadraticCurveTo(360, 542, 416, 514); x.stroke();
  return c.toDataURL("image/jpeg", .9);
}
