// Türkçe yazıyı robot sesiyle okuyan küçük bir sentezleyici. Örnek video ve testler bunu kullanır:
// gerçek kimsenin sesi depoya girmez, konuşmanın nerede başlayıp bittiği de tam bilinir.
// Türkçe yazıldığı gibi okunduğu için harfi sese çevirmek yeter.
const UNLU = {
  a: [720, 1250, 2500], e: [520, 1800, 2550], ı: [420, 1400, 2400], i: [300, 2250, 2950],
  o: [480, 880, 2400], ö: [440, 1500, 2300], u: [340, 820, 2300], ü: [310, 1700, 2250],
};
const AKICI = {
  m: [280, 1000, 2200], n: [300, 1500, 2500], l: [380, 1300, 2600], r: [420, 1350, 1900],
  y: [300, 2100, 2800], v: [320, 1100, 2300], ğ: [450, 1300, 2400],
};
const HISIRTI = { s: [6000, 0.10], z: [5500, 0.05], ş: [3000, 0.12], j: [2800, 0.06], f: [4500, 0.04], h: [1400, 0.05], ç: [3200, 0.12], c: [2800, 0.06] };
const PATLAMA = new Set("ptkçbdgc");
const OTUMLU = new Set("zjbdgcv");

/** Tohumlu rastgele sayı: aynı tohum hep aynı sesi verir. */
export function zar(tohum = 1) {
  let s = tohum >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

class Rezonans {
  constructor(hiz) { this.hiz = hiz; this.y1 = 0; this.y2 = 0; }
  ayarla(f, bant) { const r = Math.exp(-Math.PI * bant / this.hiz); this.b = 2 * r * Math.cos(2 * Math.PI * f / this.hiz); this.c = -r * r; this.a = 1 - this.b - this.c; }
  gec(x) { const y = this.a * x + this.b * this.y1 + this.c * this.y2; this.y2 = this.y1; this.y1 = y; return y; }
}

/** Bir cümleyi okur, Float32Array döner. temel: sesin perdesi (Hz). */
export function oku(yazi, { hiz = 48000, temel = 125, tempo = 1, gurluk = 0.32, tohum = 7 } = {}) {
  const r = zar(tohum), sesler = [];
  for (const h of yazi.toLocaleLowerCase("tr")) {
    if (UNLU[h]) {
      if (sesler.at(-1)?.h === h) sesler.at(-1).sure += 0.12;       // "eee" uzar
      else sesler.push({ h, tur: "unlu", f: UNLU[h], sure: 0.085, guc: 1 });
    } else if (AKICI[h]) sesler.push({ h, tur: "akici", f: AKICI[h], sure: 0.06, guc: 0.45 });
    else if (PATLAMA.has(h) || HISIRTI[h]) {
      if (PATLAMA.has(h)) sesler.push({ h, tur: "kapanis", sure: 0.045, guc: 0 }, { h, tur: "hisirti", gurultu: HISIRTI[h] ?? [2500, 0.07], sure: 0.025, guc: 0 });
      else sesler.push({ h, tur: "hisirti", gurultu: HISIRTI[h], sure: 0.075, guc: OTUMLU.has(h) ? 0.2 : 0 });
    } else if (h === " ") sesler.push({ h, tur: "ara", sure: 0.035, guc: 0 });
    else if (h === ",") sesler.push({ h, tur: "ara", sure: 0.1, guc: 0 });
  }
  let toplam = 0;
  for (const s of sesler) { s.sure = s.sure / tempo * (0.9 + r() * 0.2); s.bas = toplam; toplam += s.sure; }
  const n = Math.round(toplam * hiz), x = new Float32Array(n);
  const suz = [0, 1, 2].map(() => new Rezonans(hiz)), tis = new Rezonans(hiz);
  let faz = 0, f = [500, 1500, 2500], guc = 0, tisGuc = 0, tisF = 3000, i = 0, onceki = 0;
  for (let k = 0; k < n; k++) {
    const t = k / hiz;
    while (i < sesler.length - 1 && t >= sesler[i + 1].bas) i++;
    const s = sesler[i], y = 1 - Math.exp(-1 / (hiz * 0.012));      // ağız bir anda şekil değiştirmez
    if (s.f) f = f.map((v, j) => v + (s.f[j] - v) * y);
    guc += (s.guc - guc) * y;
    tisGuc += ((s.gurultu?.[1] ?? 0) - tisGuc) * y;
    if (s.gurultu) tisF = s.gurultu[0];
    if (k % 32 === 0) { f.forEach((v, j) => suz[j].ayarla(v, 70 + j * 45)); tis.ayarla(tisF, 1200); }
    const uzun = s.sure > 0.3;
    const p = temel * (uzun ? 0.92 : 1.12 - 0.24 * t / toplam) * (1 + 0.012 * Math.sin(2 * Math.PI * 5 * t) + (uzun ? 0 : 0.05 * Math.sin(2 * Math.PI * t * 1.7)));
    faz += p / hiz;
    if (faz >= 1) faz -= 1;
    const dalga = faz < 0.6 ? Math.sin(Math.PI * faz / 0.6) ** 2 : 0, nabiz = dalga - onceki;
    onceki = dalga;
    const kenar = Math.min(1, t / 0.01, (toplam - t) / 0.02);
    x[k] = (suz.reduce((a, q, j) => a + q.gec(nabiz * 9) * [1, 0.7, 0.4][j], 0) * guc + tis.gec((r() * 2 - 1)) * tisGuc * 5) * kenar;
  }
  let enUst = 1e-6;
  for (const v of x) enUst = Math.max(enUst, Math.abs(v));
  return x.map((v) => v * gurluk / enUst);
}

/** Cümleleri ve boşlukları sıraya dizer: [["yazı", sonrakiBoşluk], ...]. Gerçek yerleri de verir. */
export function konusmaKur(cumleler, { hiz = 48000, bas = 0, gurultu = 0.0012, tohum = 3, ...ses } = {}) {
  const parca = [], yer = [];
  let t = Math.round(bas * hiz);
  cumleler.forEach(([yazi, bosluk], i) => {
    const x = oku(yazi, { hiz, tohum: tohum + i, ...ses });
    parca.push([t, x]);
    yer.push({ yazi, bas: t / hiz, son: (t + x.length) / hiz });
    t += x.length + Math.round(bosluk * hiz);
  });
  const sonuc = new Float32Array(t), r = zar(tohum);
  for (let i = 0, d = 0; i < t; i++) { d = d * 0.92 + (r() * 2 - 1) * 0.08; sonuc[i] = d * gurultu * 12; }   // oda uğultusu
  for (const [b, x] of parca) for (let i = 0; i < x.length; i++) sonuc[b + i] += x[i];
  return { ses: sonuc, yer, hiz };
}

export function wav(kanallar, hiz) {
  const k = kanallar.length, n = kanallar[0].length, b = Buffer.alloc(44 + n * k * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + n * k * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20);
  b.writeUInt16LE(k, 22); b.writeUInt32LE(hiz, 24); b.writeUInt32LE(hiz * k * 2, 28); b.writeUInt16LE(k * 2, 32); b.writeUInt16LE(16, 34);
  b.write("data", 36); b.writeUInt32LE(n * k * 2, 40);
  for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, kanallar[j][i])) * 32767), 44 + (i * k + j) * 2);
  return b;
}
