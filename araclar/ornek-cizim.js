// Örnek videonun çizimi. Tarayıcıda çalışır: ornek-yap.mjs bu işlevi sayfaya gönderir.
// c: 640x360 tuval, t: saniye, d: { ses 0-1, cumle, no, ara 0-1 }
export function ciz(c, t, d) {
  const W = 640, H = 360, tur = Math.PI * 2;
  const kutu = (x, y, w, h, r, renk) => { c.fillStyle = renk; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
  const daire = (x, y, r, renk) => { c.fillStyle = renk; c.beginPath(); c.arc(x, y, r, 0, tur); c.fill(); };
  const cizgi = (renk, en, f) => { c.strokeStyle = renk; c.lineWidth = en; c.lineCap = "round"; c.lineJoin = "round"; c.beginPath(); f(); c.stroke(); };
  const sus = d.cumle === "", eee = /^(eee|ııı)/.test(d.cumle);

  // Atölye
  c.fillStyle = "#e9b872"; c.fillRect(0, 0, W, H);
  c.fillStyle = "#dfa95d"; for (let x = 0; x < W; x += 40) c.fillRect(x, 0, 20, H);
  kutu(30, 66, 176, 9, 2, "#7a4a2b"); kutu(30, 140, 176, 9, 2, "#7a4a2b");
  [["#2f5487", 46], ["#b8433a", 74], ["#f4efe6", 102], ["#3e7d6b", 130], ["#2b2f45", 158]].forEach(([r, x]) => { kutu(x, 26, 22, 40, 3, r); daire(x + 11, 30, 6, "rgba(0,0,0,.18)"); daire(x + 11, 30, 2.5, "#e9d3b0"); });
  [["#d9772b", 48], ["#f2c230", 76], ["#3e7d6b", 104], ["#8c4a7d", 132], ["#f4efe6", 160]].forEach(([r, x]) => { kutu(x, 112, 18, 28, 2, r); kutu(x - 3, 108, 24, 5, 1, "#5d371f"); kutu(x - 3, 136, 24, 5, 1, "#5d371f"); });
  // Pencere
  kutu(462, 22, 148, 122, 4, "#7a4a2b"); kutu(470, 30, 62, 106, 2, "#a9d3e0"); kutu(540, 30, 62, 106, 2, "#a9d3e0");
  c.fillStyle = "#86bcca"; c.beginPath(); c.moveTo(470, 136); c.lineTo(470, 108); c.lineTo(500, 92); c.lineTo(532, 112); c.lineTo(532, 136); c.fill();
  c.beginPath(); c.moveTo(540, 136); c.lineTo(540, 104); c.lineTo(574, 88); c.lineTo(602, 104); c.lineTo(602, 136); c.fill();

  // Usta
  const kafa = sus ? Math.sin(t * 1.3) * 3 : Math.sin(t * 5) * 1.5, egik = sus ? 6 : 0, kx = 320 + kafa, ky = 118 + egik + (sus ? 0 : -d.ses * 2);
  c.fillStyle = "#f4efe6"; c.beginPath(); c.moveTo(214, 300); c.quadraticCurveTo(218, 196, 286, 184); c.lineTo(354, 184); c.quadraticCurveTo(422, 196, 426, 300); c.fill();
  c.fillStyle = "#33415f"; c.beginPath(); c.moveTo(246, 300); c.lineTo(254, 194); c.lineTo(292, 184); c.lineTo(320, 246); c.lineTo(348, 184); c.lineTo(386, 194); c.lineTo(394, 300); c.fill();
  kutu(302, 164, 36, 32, 8, "#d99a72");
  daire(kx - 45, ky + 6, 10, "#e3a67f"); daire(kx + 45, ky + 6, 10, "#e3a67f");
  kutu(kx - 44, ky - 52, 88, 108, 42, "#efb58e");
  c.fillStyle = "#d9d6d0"; c.beginPath(); c.ellipse(kx - 43, ky - 10, 8, 17, 0.1, 0, tur); c.ellipse(kx + 43, ky - 10, 8, 17, -0.1, 0, tur); c.fill();
  // Gözler: sessizlikte işine bakar, "eee" derken tavana
  const kirp = (t % 3.7) < 0.13, by = eee ? -4 : sus ? 4 : 0, bx = eee ? 4 : sus ? Math.sin(t * 0.9) * 2 : 0;
  for (const s of [-1, 1]) {
    daire(kx + s * 19, ky - 4, 14, "#fff");
    if (kirp) cizgi("#5b3a29", 2.5, () => { c.moveTo(kx + s * 19 - 8, ky - 3); c.lineTo(kx + s * 19 + 8, ky - 3); });
    else daire(kx + s * 19 + bx, ky - 4 + by, 5, "#2a1c17");
    cizgi("#2b2f45", 2.5, () => c.arc(kx + s * 19, ky - 4, 14, 0, tur));
    cizgi("#c9c5be", 5, () => { c.moveTo(kx + s * 10, ky - 24 - (eee ? 5 : 0)); c.lineTo(kx + s * 28, ky - 23 + (sus ? 1 : 0) - (eee ? 3 : 0)); });
  }
  cizgi("#2b2f45", 2.5, () => { c.moveTo(kx - 5, ky - 4); c.lineTo(kx + 5, ky - 4); });
  daire(kx, ky + 11, 8, "#e09a74");
  const agiz = sus ? 0 : eee ? 5 : 2 + d.ses * 13;
  if (agiz) { c.fillStyle = "#6b2620"; c.beginPath(); c.ellipse(kx, ky + 34, eee ? 7 : 12, agiz, 0, 0, tur); c.fill(); }
  c.fillStyle = "#d9d6d0"; c.beginPath(); c.moveTo(kx, ky + 18); c.quadraticCurveTo(kx - 16, ky + 14, kx - 30, ky + 30); c.quadraticCurveTo(kx - 14, ky + 33, kx, ky + 26); c.quadraticCurveTo(kx + 14, ky + 33, kx + 30, ky + 30); c.quadraticCurveTo(kx + 16, ky + 14, kx, ky + 18); c.fill();
  // Boynundaki mezura
  cizgi("#c99a16", 13, () => { c.moveTo(270, 296); c.quadraticCurveTo(268, 214, 296, 180); c.moveTo(370, 296); c.quadraticCurveTo(372, 214, 344, 180); });
  cizgi("#f2c230", 11, () => { c.moveTo(270, 296); c.quadraticCurveTo(268, 214, 296, 180); c.moveTo(370, 296); c.quadraticCurveTo(372, 214, 344, 180); });
  cizgi("#5d4708", 1.5, () => { for (let y = 206; y < 296; y += 11) { const k = (296 - y) / 116, x = 270 + 24 * k * k; c.moveTo(x - 4, y); c.lineTo(x + 1, y); c.moveTo(640 - x + 4, y); c.lineTo(640 - x - 1, y); } });

  // Masa, kumaş, düğme
  c.fillStyle = "#8a5632"; c.fillRect(0, 262, W, 98); c.fillStyle = "#9c6540"; c.fillRect(0, 262, W, 9);
  c.save(); c.translate(320, 302); c.fillStyle = "#24426c"; c.beginPath(); c.roundRect(-128, -36, 256, 78, 6); c.fill();
  c.fillStyle = "#2f5487"; c.beginPath(); c.roundRect(-128, -40, 256, 78, 6); c.fill();
  c.setLineDash([8, 5]); cizgi("#d9772b", 2, () => c.roundRect(-120, -32, 240, 62, 3)); c.setLineDash([]);
  const dikis = Math.max(0, Math.min(4, (d.no - 4) * 1.35 + (d.no >= 4 ? d.ara : 0)));
  c.save(); c.scale(1, 0.62);
  daire(0, 3, 27, "rgba(0,0,0,.3)"); daire(0, -3, 26, "#e9dfc9"); cizgi("#c9b98f", 3, () => c.arc(0, -3, 20, 0, tur));
  for (const [x, y] of [[-7, -10], [7, -10], [-7, 4], [7, 4]]) daire(x, y, 3.2, "#5b4a35");
  if (dikis > 0) cizgi("#d9772b", 3.5, () => { c.moveTo(-7, -10); const k = Math.min(1, dikis / 2); c.lineTo(-7 + 14 * k, -10 + 14 * k); if (dikis > 2) { const m = (dikis - 2) / 2; c.moveTo(7, -10); c.lineTo(7 - 14 * m, -10 + 14 * m); } });
  c.restore(); c.restore();

  // Eller ve iğne
  const dikiyor = d.no >= 4 && d.no < 9, sal = dikiyor ? Math.sin(t * 4.2) : 0;
  const ex = dikiyor ? 372 + sal * 8 : 398 + Math.sin(t * 1.1) * 4, ey = dikiyor ? 262 - Math.max(0, sal) * 34 : 236 + Math.sin(t * 1.7) * 4;
  cizgi("#f4efe6", 32, () => { c.moveTo(412, 232); c.quadraticCurveTo(448, 262, ex + 22, ey + 10); });
  cizgi("#f4efe6", 32, () => { c.moveTo(228, 232); c.quadraticCurveTo(196, 268, 226, 288); });
  daire(236, 292, 17, "#efb58e"); daire(250, 288, 7, "#efb58e");
  daire(ex + 8, ey + 8, 16, "#efb58e"); daire(ex - 5, ey + 4, 7, "#efb58e");
  if (d.no >= 1) {
    const ux = ex - 34, uy = ey + 22;
    cizgi("#d9772b", 1.8, () => { c.moveTo(ex - 2, ey - 3); if (dikiyor) c.quadraticCurveTo(ex + 6, ey - 40, 322, 296); else c.bezierCurveTo(ex + 26, ey - 40, ex + 60, ey + 40, 470, 318 + Math.sin(t * 2) * 2); });
    cizgi("#eef1f4", 2.6, () => { c.moveTo(ex - 2, ey - 3); c.lineTo(ux, uy); });
  }

  // Altyazı ve etiket
  kutu(12, 12, 74, 22, 4, "#16233a"); c.fillStyle = "#fff"; c.font = "700 13px 'Segoe UI', sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("ÖRNEK", 49, 24);
  if (!sus) {
    c.font = "600 18px 'Segoe UI', sans-serif";
    const yazi = eee ? `${d.cumle}…` : d.cumle, w = c.measureText(yazi).width;
    kutu(320 - w / 2 - 12, 324, w + 24, 28, 5, "rgba(16,24,40,.86)"); c.fillStyle = eee ? "#f2c230" : "#fff"; c.fillText(yazi, 320, 339);
  }
}
