// README'deki tabloyu üretir: gürültü arttıkça sözün ne kadarı yanlışlıkla kesiliyor, sessizliğin ne kadarı bulunuyor?
// Konuşan, Windows'un kendi Türkçe sesidir. Gürültü kodla üretilir. Gerçek bir kayıt değildir.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { EeeBulucu, eeeSec } from "../web/cekirdek/eee.js";
import { Olcer } from "../web/cekirdek/seviye.js";
import { HAZIR, konusma, sessizlikler } from "../web/cekirdek/sessiz.js";
import { zar } from "./ses.mjs";

const METIN = [
  "Merhaba arkadaşlar, bugünkü videoda bilgisayarı baştan kuruyoruz.", "Önce kasanın yan kapağını açıyoruz.", "Vidaları kaybetmemek için küçük bir kutuya koyun.",
  "Anakartı yerine oturturken acele etmeyin.", "İşlemcinin üstündeki ok işareti ile yuvadaki işaret aynı yöne bakmalı.", "Macundan pirinç tanesi kadar yeterli.",
  "Belleği iki yanından bastırınca tık sesi gelir.", "Şimdi güç kaynağının kablolarını arkadan geçiriyorum.", "Bu kablo işlemciye, şu geniş olan anakarta gidiyor.",
  "Ekran kartını en üstteki yuvaya takın.", "Kapağı kapatmadan önce bir kere çalıştırıp deneyelim.", "Işıklar yandıysa sorun yok demektir.",
];
const k = mkdtempSync(join(tmpdir(), "sessizkes-olc-")), hiz = 16000;
writeFileSync(join(k, "m.txt"), METIN.join("\n"));
const p = spawnSync("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", fileURLToPath(new URL("oku.ps1", import.meta.url)), "-Metin", join(k, "m.txt"), "-Klasor", k], { encoding: "utf8" });
if (p.status) { console.log(p.status === 3 ? "Windows'ta Türkçe okuma sesi yüklü değil." : p.stderr); rmSync(k, { recursive: true }); process.exit(1); }

const wavOku = (yol) => {
  const b = readFileSync(yol);
  let y = 12, bic;
  while (b.toString("latin1", y, y + 4) !== "data") { if (b.toString("latin1", y, y + 4) === "fmt ") bic = [b.readUInt16LE(y + 10), b.readUInt32LE(y + 12)]; y += 8 + b.readUInt32LE(y + 4); }
  const n = (b.length - y - 8) / 2 / bic[0], x = new Float32Array(Math.floor(n / bic[1] * hiz));
  for (let i = 0; i < x.length; i++) x[i] = b.readInt16LE(y + 8 + Math.floor(i * bic[1] / hiz) * 2 * bic[0]) / 32768;
  return x;
};
/** Baştaki ve sondaki sessizliği atar: sözün gerçek sınırı, en gür yerin 45 dB altı. */
const kirp = (x) => {
  const g = 160, e = Array.from({ length: Math.floor(x.length / g) }, (_, i) => Math.sqrt(x.subarray(i * g, i * g + g).reduce((t, v) => t + v * v, 0) / g)), s = Math.max(...e) * 10 ** (-45 / 20);
  return x.subarray(e.findIndex((v) => v > s) * g, (e.findLastIndex((v) => v > s) + 1) * g);
};
const cumle = METIN.map((_, i) => kirp(wavOku(join(k, `${i}.wav`))));
rmSync(k, { recursive: true });

const r = zar(11), yer = [];
let t = hiz;
const sira = [...cumle, ...cumle].map((x) => { const b = t; yer.push([b / hiz, (b + x.length) / hiz]); t += x.length + Math.round((r() < 0.4 ? 0.25 + r() * 0.3 : 0.9 + r() * 2.6) * hiz); return [b, x]; });
const soz = new Float32Array(t);
for (const [b, x] of sira) soz.set(x, b);
const rms = (x) => Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length), sozGur = rms(Float32Array.from(sira.flatMap(([, x]) => [...x])));

const GURULTU = {
  "Sessiz oda": [-55, () => { let d = 0; return () => (d = d * 0.9 + (r() - 0.5)); }],
  "Bilgisayar fanı, sesten 25 dB kısık": [-25, () => { let d = 0; return (i) => (d = d * 0.95 + (r() - 0.5)) + 0.6 * Math.sin(i * 0.047); }],
  "Bilgisayar fanı, 15 dB kısık": [-15, () => { let d = 0; return (i) => (d = d * 0.95 + (r() - 0.5)) + 0.6 * Math.sin(i * 0.047); }],
  "Mekanik klavye, 20 dB kısık": [-20, () => { let e = 0, s = 3000; return () => { if (--s < 0) { e = 1; s = 1500 + r() * 5000; } e *= 0.985; return (r() - 0.5) * (e + 0.004); }; }],
  "Arkada konuşanlar, 25 dB kısık": [-25, () => { const ses = [3, 7, 9, 1].map((c, j) => [cumle[c], Math.floor(r() * 9000), 0.9 + j * 0.07]); return (i) => ses.reduce((a, [x, o, h]) => a + x[Math.floor((i + o) * h) % x.length], 0); }],
  "Arkada konuşanlar, 15 dB kısık": [-15, () => { const ses = [3, 7, 9, 1].map((c, j) => [cumle[c], Math.floor(r() * 9000), 0.9 + j * 0.07]); return (i) => ses.reduce((a, [x, o, h]) => a + x[Math.floor((i + o) * h) % x.length], 0); }],
};
const kes = (a, b) => a.reduce((t, [x, y]) => t + b.reduce((s, [p, q]) => s + Math.max(0, Math.min(y, q) - Math.max(x, p)), 0), 0), top = (l) => l.reduce((t, [a, b]) => t + b - a, 0);
const bosluk = [], sure = t / hiz;
[[0, 0], ...yer].forEach(([, b], i, l) => { const s = l[i + 1]?.[0] ?? sure; if (s - b >= HAZIR.dengeli.enAz) bosluk.push([b, s]); });
console.log(`${sure.toFixed(0)} sn, söz ${top(yer).toFixed(0)} sn, 0,7 sn'den uzun ${bosluk.length} sessizlik toplam ${top(bosluk).toFixed(0)} sn\n`);
console.log("| Arka plan | Sözden kesilen | Bulunan sessizlik | Kesilen süre | Yanlış “eee” |\n|---|---|---|---|---|");
for (const [ad, [db, kur]] of Object.entries(GURULTU)) {
  const f = kur(), g = Float32Array.from({ length: t }, (_, i) => f(i)), kat = sozGur * 10 ** (db / 20) / rms(g), x = soz.map((v, i) => v + g[i] * kat);
  const o = new Olcer(hiz), e = new EeeBulucu(hiz);
  o.ekle(x);
  for (let i = 0; i < t; i += 1024) e.ekle(x.subarray(i, i + 1024), i / hiz);
  const { seviye } = o.bitir(), s = sessizlikler(seviye, HAZIR.dengeli, sure), eee = s.esik ? eeeSec(e.bitir(), konusma(seviye, s.esik)).length : 0;
  const bulunan = bosluk.filter((b) => kes([b], s.kesim) > 0.1).length;
  const y = (v) => `%${(v * 100).toFixed(1).replace(".", ",").replace(",0", "")}`;
  console.log(`| ${ad} | ${y(kes(s.kesim, yer) / top(yer))} | ${bulunan} / ${bosluk.length} | ${top(s.kesim).toFixed(0)} sn | ${eee} |${s.durum === "tamam" ? "" : ` (${s.durum})`}`);
}
