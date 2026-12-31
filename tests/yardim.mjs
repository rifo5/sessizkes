import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { konusmaKur, wav } from "../araclar/ses.mjs";
import { sunucuKur } from "../sunucu.mjs";

let tarayici, sunucu, adres;
export const klasor = mkdtempSync(join(tmpdir(), "sessizkes-"));

async function hazirla() {
  if (tarayici) return;
  for (const channel of process.env.SESSIZKES_TARAYICI?.split(",") ?? ["chrome", "msedge"]) { try { tarayici = await chromium.launch({ channel, args: ["--autoplay-policy=no-user-gesture-required"] }); break; } catch { /* sıradaki */ } }
  if (!tarayici) throw new Error("Chrome ya da Edge bulunamadı");
  sunucu = sunucuKur();
  await new Promise((t) => sunucu.listen(0, "127.0.0.1", t));
  adres = `http://127.0.0.1:${sunucu.address().port}/`;
}
export async function kapat() {
  await tarayici?.close();
  sunucu?.close(); sunucu?.closeAllConnections();
  rmSync(klasor, { recursive: true, force: true });
}

/** Uygulamayı gerçek Chrome'da açar. Konsol hataları ve dışarı giden istekler "sorunlar"a yazılır. */
export async function sayfaAc({ secici = false, ...ayar } = {}) {
  await hazirla();
  const pencere = await tarayici.newContext({ locale: "tr-TR", viewport: { width: 1360, height: 900 }, ...ayar }), s = await pencere.newPage(), sorunlar = [];
  s.setDefaultTimeout(12000);
  s.on("pageerror", (h) => sorunlar.push(`hata: ${h.message}`));
  s.on("console", (m) => { if (["error", "warning"].includes(m.type())) sorunlar.push(`konsol: ${m.text()}`); });
  s.on("request", (i) => { if (!i.url().startsWith(adres) && !/^(blob|data):/.test(i.url())) sorunlar.push(`istek: ${i.url()}`); });
  // Kaydetme penceresini test açamaz, o yüzden normal indirme yolu denenir
  if (!secici) await pencere.addInitScript(() => { delete window.showSaveFilePicker; });
  await s.goto(adres);
  await s.waitForSelector("body[data-hazir]");
  return { s, sorunlar, pencere };
}
export const hazirBekle = (s) => s.waitForSelector('body[data-ekran="tezgah"]');
export async function ornekAc(s) { await s.click("#ornek"); await hazirBekle(s); await s.waitForTimeout(1300); }
export async function ver(s, yol) { await s.setInputFiles("#girdi", yol); }
export const dosya = (ad, bayt) => { const y = join(klasor, ad); writeFileSync(y, bayt); return y; };
export const metin = (s, sec) => s.locator(sec).innerText();
export const satirlar = (s) => s.$$eval("#liste .satir", (l) => l.map((x) => ({ aralik: x.querySelector(".aralik").firstChild.textContent, karar: x.querySelector(".karar").textContent, elle: Boolean(x.querySelector(".aralik small")) })));
export async function indir(s, dugme, bekle = 60000) {
  const [d] = await Promise.all([s.waitForEvent("download", { timeout: bekle }), s.click(dugme)]);
  const yol = join(klasor, `${Math.random().toString(36).slice(2)}-${d.suggestedFilename()}`);
  await d.saveAs(yol);
  return { ad: d.suggestedFilename(), yol };
}

export const konusma = (ek = {}) => konusmaKur([["bugün kumaşı ölçüp keseceğiz", 1.6], ["önce mezurayı düz tut", 0.3], ["sonra tebeşirle işaretle", 2.2], ["makası yavaş kullan", 1.2]], { bas: 0.8, ...ek });
export const konusmaWav = (hiz = 44100) => { const { ses } = konusma({ hiz }); return wav([ses, ses.map((x) => x * 0.6)], hiz); };

/** Tarayıcının içinde küçük bir test videosu kodlar. kareler: her karenin başladığı saniye. */
export async function videoYap(s, { en = 320, boy = 180, kareler, donuk = 0, kodek = "avc", kap = "mp4", sesler, hiz = 48000 }) {
  const b64 = await s.evaluate(async ({ en, boy, kareler, donuk, kodek, kap, sesler, hiz }) => {
    const m = await import("/kutuphane/mediabunny.min.mjs"), tuval = new OffscreenCanvas(en, boy), c = tuval.getContext("2d");
    const o = new m.Output({ format: kap === "mp4" ? new m.Mp4OutputFormat() : new m.MkvOutputFormat(), target: new m.BufferTarget() });
    const v = new m.CanvasSource(tuval, { codec: kodek, quality: new m.Quality({ bitrate: 4e5 }), hardwareAcceleration: "prefer-software" });
    o.addVideoTrack(v, { rotation: donuk });
    const iz = sesler.map(({ ad }) => { const a = new m.AudioSampleSource({ codec: kap === "mp4" ? "aac" : "opus", quality: new m.Quality({ bitrate: 96e3 }) }); o.addAudioTrack(a, { name: ad }); return a; });
    await o.start();
    await Promise.all([(async () => {
      for (let i = 0; i < kareler.length; i++) {
        // Karenin kaçıncı saniyeye ait olduğu renginden okunur
        c.fillStyle = `hsl(${(kareler[i] * 24) % 360} 80% 50%)`; c.fillRect(0, 0, en, boy);
        await v.add(kareler[i], (kareler[i + 1] ?? kareler[i] + 0.04) - kareler[i]);
      }
    })(), ...sesler.map(async ({ b64 }, i) => {
      const x = new Float32Array(Uint8Array.from(atob(b64), (h) => h.charCodeAt(0)).buffer);
      for (let j = 0; j < x.length; j += 9600) { const p = x.slice(j, j + 9600), a = new m.AudioSample({ data: p, format: "f32", numberOfChannels: 1, sampleRate: hiz, timestamp: j / hiz }); await iz[i].add(a); a.close(); }
    })]);
    await o.finalize();
    const u = new Uint8Array(o.target.buffer);
    let y = ""; for (let i = 0; i < u.length; i += 32768) y += String.fromCharCode(...u.subarray(i, i + 32768));
    return btoa(y);
  }, { en, boy, kareler, donuk, kodek, kap, hiz, sesler: sesler.map(({ ad, ses }) => ({ ad, b64: Buffer.from(ses.buffer, ses.byteOffset, ses.byteLength).toString("base64") })) });
  return Buffer.from(b64, "base64");
}

/** İnen dosyayı bağımsız olarak açar: süre, izler, kare zamanları ve kalan ses. */
export async function incele(s, yol) {
  await s.evaluate(() => { document.getElementById("incele")?.remove(); const i = document.createElement("input"); i.type = "file"; i.id = "incele"; document.body.append(i); });
  await s.setInputFiles("#incele", yol);
  return s.evaluate(async () => {
    const m = await import("/kutuphane/mediabunny.min.mjs"), { Olcer } = await import("/cekirdek/seviye.js"), { sessizlikler, HAZIR } = await import("/cekirdek/sessiz.js");
    const g = new m.Input({ source: new m.BlobSource(document.getElementById("incele").files[0]), formats: m.ALL_FORMATS }), v = await g.getPrimaryVideoTrack(), sesler = await g.getAudioTracks();
    const sonuc = { sure: await g.computeDuration(), sesler: [], goruntu: null };
    if (v) {
      sonuc.goruntu = { kodek: await v.getCodec(), en: await v.getDisplayWidth(), boy: await v.getDisplayHeight(), donuk: await v.getRotation(), kareler: [] };
      const t = new OffscreenCanvas(1, 1), c = t.getContext("2d", { willReadFrequently: true });
      for await (const k of new m.VideoSampleSink(v).samples()) { c.filter = "none"; k.draw(c, 0, 0, 1, 1); sonuc.goruntu.kareler.push([k.timestamp, k.duration, [...c.getImageData(0, 0, 1, 1).data.slice(0, 3)]]); k.close(); }
    }
    for (const a of sesler) {
      const hiz = await a.getSampleRate(), o = new Olcer(hiz);
      for await (const x of new m.AudioSampleSink(a).samples()) { const p = new Float32Array(x.numberOfFrames); x.copyTo(p, { planeIndex: 0, format: "f32-planar" }); x.close(); o.ekle(p); }
      const { seviye } = o.bitir();
      sonuc.sesler.push({ kodek: await a.getCodec(), kanal: await a.getNumberOfChannels(), hiz, ad: await a.getName(), sure: await a.computeDuration(), kalanSessizlik: sessizlikler(seviye, HAZIR.dengeli).kesim.length });
    }
    g.dispose();
    return sonuc;
  });
}
/** Rengin tonundan, karenin asıl videoda hangi saniyeden geldiği (15 sn'de bir döner). */
export function tondanSaniye([r, g, b]) {
  const enUst = Math.max(r, g, b), fark = enUst - Math.min(r, g, b) || 1;
  const h = enUst === r ? ((g - b) / fark + 6) % 6 : enUst === g ? (b - r) / fark + 2 : (r - g) / fark + 4;
  return h * 60 / 24;
}
