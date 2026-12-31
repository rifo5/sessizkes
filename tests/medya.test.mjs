// Videoyu gerçekten keser, çıkanı ayrıca açıp inceler: kareler, ses, süre, yön, birden çok ses izi.
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { after, test } from "node:test";
import { zar } from "../araclar/ses.mjs";
import { dosya, hazirBekle, incele, indir, kapat, konusma, konusmaWav, metin, ornekAc, sayfaAc, tondanSaniye, ver, videoYap } from "./yardim.mjs";

after(kapat);
const kareler = (sure, fps = 25) => Array.from({ length: Math.floor(sure * fps) }, (_, i) => i / fps);
/** Çıkan her karenin, kalan parçalardan geldiğini rengiyle doğrular. */
function karelerDogru(k, parca, pay = 0.35) {
  for (const [t, , renk] of k) {
    let once = 0, asil = null;
    for (const [a, b] of parca) { if (t < once + b - a) { asil = a + t - once; break; } once += b - a; }
    if (asil == null) continue;
    const fark = Math.abs(((tondanSaniye(renk) - asil % 15 + 22.5) % 15) - 7.5);
    assert.ok(fark < pay, `${t.toFixed(2)}. saniyede ${asil.toFixed(2)} yerine ${tondanSaniye(renk).toFixed(2)}`);
  }
}
const parcaAl = (s) => s.evaluate(async () => {
  // Kesim planını dışarı verilen FFmpeg komutundan okur
  return [...document.querySelector("#komut").value.matchAll(/\[0:v:0\]trim=([\d.]+):([\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
});

test("örnek video kesilir: süre tutar, kare atlamaz, sessizlik kalmaz, asıl dosya değişmez", async () => {
  const { s, sorunlar, pencere } = await sayfaAc();
  await ornekAc(s);
  const { ad, yol } = await indir(s, "#indir"), parca = await parcaAl(s), sure = parca.reduce((t, [a, b]) => t + b - a, 0);
  assert.equal(ad, "ORNEK-kopan-dugme-kesilmis.mp4");
  assert.match(await metin(s, "#sonuc"), /hazır: 20 sn/);
  const r = await incele(s, yol);
  assert.ok(Math.abs(r.sure - sure) < 0.05, `${r.sure} / ${sure}`);
  assert.equal(r.goruntu.kareler.length, Math.round(sure * 25));
  r.goruntu.kareler.forEach(([t], i) => assert.ok(Math.abs(t - i / 25) < 0.002, `${i}. kare ${t}`));
  assert.ok(Math.abs(r.sesler[0].sure - sure) < 0.05);
  assert.equal(r.sesler[0].kalanSessizlik, 0);
  assert.deepEqual(sorunlar, []);
  await pencere.close();
});

test("ses kaydı M4A olur, küçük dosya seçeneği görünmez", async () => {
  const { s, sorunlar, pencere } = await sayfaAc();
  await ver(s, dosya("kayıt 1.wav", konusmaWav(44100))); await hazirBekle(s);
  assert.ok(await s.isHidden("#kalite") && await s.isHidden("#v-xml"));
  const { ad, yol } = await indir(s, "#indir"), r = await incele(s, yol);
  assert.equal(ad, "kayıt 1-kesilmis.m4a");
  assert.deepEqual([r.goruntu, r.sesler.length, r.sesler[0].kodek, r.sesler[0].kanal, r.sesler[0].hiz, r.sesler[0].kalanSessizlik], [null, 1, "aac", 2, 44100, 0]);
  assert.deepEqual(sorunlar, []);
  await pencere.close();
});

test("16 kHz WAV gibi kodlayıcının almadığı hız çevrilir", async () => {
  const { s, sorunlar, pencere } = await sayfaAc();
  await ver(s, dosya("dusuk.wav", konusmaWav(16000))); await hazirBekle(s);
  const { yol } = await indir(s, "#indir"), r = await incele(s, yol);
  assert.equal(r.sesler[0].hiz, 48000);
  assert.equal(r.sesler[0].kalanSessizlik, 0);
  assert.deepEqual(sorunlar, []);
  await pencere.close();
});

test("iki sesli oyun kaydı: müzik izinde kesmez, mikrofon izinde keser, ikisi de çıktıda kalır", async () => {
  const { s, sorunlar, pencere } = await sayfaAc(), { ses } = konusma(), r = zar(8);
  const oyun = Float32Array.from(ses, () => (r() - 0.5) * 0.3);
  const v = await videoYap(s, { kareler: kareler(ses.length / 48000), kap: "mkv", kodek: "vp9", sesler: [{ ad: "Oyun", ses: oyun }, { ad: "Mikrofon", ses }] });
  await ver(s, dosya("oyun.mkv", v)); await hazirBekle(s);
  assert.match(await metin(s, "#uyari"), /ayırt edemedim/);
  assert.deepEqual(await s.$$eval("#iz option", (o) => o.map((x) => x.text)), ["Oyun", "Mikrofon"]);
  await s.selectOption("#iz", "1");
  await s.waitForFunction(() => document.body.dataset.ekran === "tezgah" && document.querySelectorAll("#liste .satir").length > 0);
  assert.ok(await s.isHidden("#uyari"));
  const parca = await parcaAl(s), { ad, yol } = await indir(s, "#indir"), c = await incele(s, yol);
  assert.equal(ad, "oyun-kesilmis.mp4");
  assert.equal(c.sesler.length, 2);
  assert.ok(Math.abs(c.sesler[0].sure - c.sesler[1].sure) < 0.03);
  karelerDogru(c.goruntu.kareler, parca);
  assert.deepEqual(sorunlar, []);
  await pencere.close();
});

test("yan çekilmiş telefon videosu dik kalır, değişken kare hızında görüntü kaymaz", async () => {
  const { s, sorunlar, pencere } = await sayfaAc(), { ses } = konusma(), r = zar(3), k = [];
  for (let t = 0; t < ses.length / 48000; t += 0.02 + r() * 0.05) k.push(Number(t.toFixed(4)));
  await ver(s, dosya("dik.mp4", await videoYap(s, { kareler: k, donuk: 90, sesler: [{ ses }] }))); await hazirBekle(s);
  const parca = await parcaAl(s), { yol } = await indir(s, "#indir"), c = await incele(s, yol);
  assert.deepEqual([c.goruntu.en, c.goruntu.boy], [180, 320]);
  karelerDogru(c.goruntu.kareler, parca);
  for (let i = 1; i < c.goruntu.kareler.length; i++) assert.ok(c.goruntu.kareler[i][0] > c.goruntu.kareler[i - 1][0] + 0.004);
  assert.ok(Math.abs(c.sure - parca.reduce((t, [a, b]) => t + b - a, 0)) < 0.08);
  assert.deepEqual(sorunlar, []);
  await pencere.close();
});

test("uzun donuk kareli ekran kaydı: tek kare kesimin iki yanına yayılsa da süre tutar", async () => {
  const { s, sorunlar, pencere } = await sayfaAc(), { ses } = konusma(), sure = ses.length / 48000;
  await ver(s, dosya("ekran.mp4", await videoYap(s, { kareler: [0, 0.5, 1, sure - 1.5], sesler: [{ ses }] }))); await hazirBekle(s);
  const parca = await parcaAl(s), { yol } = await indir(s, "#indir"), c = await incele(s, yol);
  assert.ok(Math.abs(c.sesler[0].sure - parca.reduce((t, [a, b]) => t + b - a, 0)) < 0.05);
  assert.equal(c.sesler[0].kalanSessizlik, 0);
  assert.deepEqual(sorunlar, []);
  await pencere.close();
});

test("tek sayılı ölçüdeki video da kesilir", async () => {
  const { s, sorunlar, pencere } = await sayfaAc(), { ses } = konusma();
  await ver(s, dosya("tek.mkv", await videoYap(s, { en: 321, boy: 181, kareler: kareler(ses.length / 48000), kap: "mkv", kodek: "vp9", sesler: [{ ses }] }))); await hazirBekle(s);
  const { yol } = await indir(s, "#indir"), c = await incele(s, yol);
  assert.deepEqual([c.goruntu.kodek, c.goruntu.en, c.goruntu.boy], ["avc", 320, 180]);
  assert.deepEqual(sorunlar, []);
  await pencere.close();
});

test("sesi olmayan video anlaşılır biçimde geri çevrilir", async () => {
  const { s, pencere } = await sayfaAc();
  await ver(s, dosya("dilsiz.mp4", await videoYap(s, { kareler: kareler(1), sesler: [] })));
  await s.waitForFunction(() => /Bu dosyada ses yok/.test(document.querySelector("#bildirim.acik span")?.textContent ?? ""));
  await pencere.close();
});

test("diske doğrudan yazma: dosya sağlam çıkar, vazgeçince yarım dosya kalmaz, aslının üstüne yazmaz", async () => {
  const { s, sorunlar, pencere } = await sayfaAc({ secici: true });
  // Kaydetme penceresinin yerine tarayıcının kendi deposundaki gerçek bir dosyayı koyar
  await s.evaluate(() => { window.showSaveFilePicker = async (a) => { window.istenen = a.suggestedName; return (await navigator.storage.getDirectory()).getFileHandle(window.yazilacak ?? "cikti.mp4", { create: true }); }; });
  await ornekAc(s);
  await s.click("#indir");
  await s.waitForFunction(() => /hazır/.test(document.querySelector("#sonuc").textContent), null, { timeout: 30000 });
  assert.equal(await s.evaluate(() => window.istenen), "ORNEK-kopan-dugme-kesilmis.mp4");
  const b64 = await s.evaluate(async () => { const f = await (await (await navigator.storage.getDirectory()).getFileHandle("cikti.mp4")).getFile(), u = new Uint8Array(await f.arrayBuffer()); let y = ""; for (let i = 0; i < u.length; i += 32768) y += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(y); });
  const r = await incele(s, dosya("diskten.mp4", Buffer.from(b64, "base64")));
  assert.ok(r.goruntu.kareler.length > 450 && r.sesler[0].kalanSessizlik === 0);

  await s.evaluate(() => { window.yazilacak = "yarim.mp4"; });
  await s.click("#indir");
  await s.waitForFunction(() => document.querySelector("#is-oran").value > 0.02);
  await s.click("#is-iptal");
  await s.waitForFunction(() => document.querySelector("#is").hidden && !document.querySelector("#indir").disabled);
  await s.waitForFunction(async () => { for await (const ad of (await navigator.storage.getDirectory()).keys()) if (/yarim/.test(ad)) return false; return true; });
  // Vazgeçtikten sonra yeniden denemek çalışır
  await s.evaluate(() => { window.yazilacak = "yeniden.mp4"; });
  await s.click("#indir");
  await s.waitForFunction(() => /hazır/.test(document.querySelector("#sonuc:not([hidden])")?.textContent ?? ""), null, { timeout: 30000 });

  const yol = dosya("asil.wav", konusmaWav(48000)), boy = statSync(yol).size, zaman = Math.trunc(statSync(yol).mtimeMs), icerik = readFileSync(yol);
  await ver(s, yol); await hazirBekle(s);
  await s.evaluate(({ boy, zaman }) => { window.showSaveFilePicker = async () => ({ name: "asil.wav", getFile: async () => ({ name: "asil.wav", size: boy, lastModified: zaman }), createWritable: () => { window.yazdi = true; throw new Error("yazma"); } }); }, { boy, zaman });
  await s.click("#indir");
  assert.match(await metin(s, "#sonuc"), /üstüne yazmam/);
  assert.equal(await s.evaluate(() => window.yazdi), undefined);
  assert.ok(readFileSync(yol).equals(icerik));
  assert.deepEqual(sorunlar, []);
  await pencere.close();
});

test("listeler iner, komut panoya kopyalanır", async () => {
  const { s, sorunlar, pencere } = await sayfaAc({ permissions: ["clipboard-read", "clipboard-write"] });
  await ornekAc(s);
  for (const [d, ad, ic] of [["#v-csv", "ORNEK-kopan-dugme-kesimler.csv", /1;0:00,00;/], ["#v-bat", "ORNEK-kopan-dugme-kesimler.bat", /set "GIRDI=kopan-dugme\.mp4"/], ["#v-xml", "ORNEK-kopan-dugme-kesimler.xml", /<xmeml version="4">/]]) {
    const i = await indir(s, d);
    assert.equal(i.ad, ad);
    assert.match(readFileSync(i.yol, "utf8"), ic);
  }
  await s.click("#kopyala");
  assert.match(await s.evaluate(() => navigator.clipboard.readText()), /^ffmpeg -i "kopan-dugme\.mp4"/);
  assert.deepEqual(sorunlar, []);
  await pencere.close();
});

test("HDR videoda kâğıt beyazı beyaz kalır, parlak ışık ondan ayrılır, görüntü ters dönmez", async () => {
  const { s, sorunlar, pencere } = await sayfaAc();
  const r = await s.evaluate(async () => {
    const { hdrCevirici } = await import("/cekirdek/hdr.js"), en = 64, boy = 32, veri = new Uint16Array(en * boy * 1.5).fill(512);
    // Solda HLG %100, %75, %50, %0 sütunları; alt yarı siyah
    for (let y = 0; y < boy; y++) for (let x = 0; x < en; x++) veri[y * en + x] = 64 + Math.round((y < 16 ? [1, 0.75, 0.5, 0][x >> 4] : 0) * 876);
    const k = new VideoFrame(veri, { format: "I420P10", codedWidth: en, codedHeight: boy, timestamp: 0, colorSpace: { primaries: "bt2020", transfer: "hlg", matrix: "bt2020-ncl", fullRange: false } });
    const oku = (kaynak) => { const c = new OffscreenCanvas(en, boy).getContext("2d"); c.drawImage(kaynak, 0, 0); const { data } = c.getImageData(0, 0, en, boy); return [6, 26].map((y) => [8, 24, 40, 56].map((x) => data[(y * en + x) * 4 + 1])); };
    const [ham] = oku(k), [ust, alt] = oku(hdrCevirici(en, boy)((h) => h.drawImage(k, 0, 0)));
    return { ham, ust, alt };
  });
  assert.ok(r.ham[1] < 200, `tarayıcı artık kısmıyor: ${r.ham}`);
  assert.ok(r.ust[1] >= 230 && r.ust[1] <= 245 && r.ust[0] > r.ust[1] + 5, JSON.stringify(r));
  assert.ok(r.ust[2] > r.ham[2] * 1.3 && r.ust[3] < 4 && r.alt.every((v) => v < 4), JSON.stringify(r));
  assert.deepEqual(sorunlar, []);
  await pencere.close();
});
