// Telefon, OBS ve internetten gelebilecek biçimler. Dosyaları FFmpeg üretir:
//   set SESSIZKES_FFMPEG=C:\yol\ffmpeg.exe   (yoksa bu testler atlanır)
import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { promisify } from "node:util";
import { wav } from "../araclar/ses.mjs";
import { dosya, hazirBekle, incele, indir, kapat, klasor, konusma, metin, satirlar, sayfaAc, ver } from "./yardim.mjs";

const FF = process.env.SESSIZKES_FFMPEG, atla = FF ? false : "FFmpeg yok (SESSIZKES_FFMPEG)";
const { ses, yer } = konusma(), sure = ses.length / 48000;
const ff = (ad, ...a) => promisify(execFile)(FF, ["-y", "-loglevel", "error", "-f", "lavfi", "-i", `testsrc2=s=640x360:r=30000/1001:d=${sure}`, "-i", join(klasor, "k.wav"), ...a, join(klasor, ad)]);
before(async () => { if (FF) dosya("k.wav", wav([ses], 48000)); });
after(kapat);

/** Her cümlenin ortasında: kesilen ses asıl sese göre kaç örnek kaymış, ne kadar benziyor? */
function kayma(yol, parca) {
  const buf = execFileSync(FF, ["-loglevel", "error", "-i", yol, "-map", "0:a:0", "-ac", "1", "-ar", "48000", "-f", "f32le", "-"], { maxBuffer: 1e9 }), x = new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length));
  return yer.map(({ bas, son }) => {
    const orta = (bas + son) / 2, n = 24000;
    let once = 0;
    for (const [a, b] of parca) { if (orta < b) { once += orta - a; break; } once += b - a; }
    const o = Math.round(orta * 48000) - n / 2, c = Math.round(once * 48000) - n / 2;
    let enIyi = [0, -1];
    for (let k = -960; k <= 960; k++) { let t = 0, p = 0, q = 0; for (let i = 0; i < n; i += 5) { const u = ses[o + i], v = x[c + k + i] ?? 0; t += u * v; p += u * u; q += v * v; } const r = t / Math.sqrt(p * q + 1e-12); if (r > enIyi[1]) enIyi = [k, r]; }
    return enIyi;
  });
}

for (const [ad, secenek, beklenen = {}] of [
  ["obs.mkv", ["-c:v", "libx264", "-preset", "ultrafast", "-g", "250", "-c:a", "aac"]],
  ["telefon.mp4", ["-c:v", "libx264", "-preset", "ultrafast", "-bf", "2", "-c:a", "aac", "-video_track_timescale", "600"]],
  ["iphone.mov", ["-c:v", "libx265", "-preset", "ultrafast", "-tag:v", "hvc1", "-x265-params", "log-level=none", "-c:a", "aac"], { donanim: true }],
  ["iphone-hdr.mov", ["-c:v", "libx265", "-preset", "ultrafast", "-pix_fmt", "yuv420p10le", "-tag:v", "hvc1", "-x265-params", "log-level=none:colorprim=bt2020:transfer=arib-std-b67:colormatrix=bt2020nc", "-color_primaries", "bt2020", "-color_trc", "arib-std-b67", "-colorspace", "bt2020nc", "-c:a", "aac"], { donanim: true }],
  ["ekran.webm", ["-c:v", "libvpx-vp9", "-deadline", "realtime", "-cpu-used", "8", "-c:a", "libopus"]],
]) test(`${ad}: açılır, doğru yerden kesilir, ses kaymaz`, { skip: atla }, async (t) => {
  await ff(ad, ...secenek);
  const { s, pencere } = await sayfaAc();
  try {
    await ver(s, join(klasor, ad)); await hazirBekle(s);
    assert.equal((await satirlar(s)).length, 4);
    const parca = [...(await s.inputValue("#komut")).matchAll(/\[0:v:0\]trim=([\d.]+):([\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
    const biten = Promise.race([indir(s, "#indir").catch(() => null), s.waitForSelector("#sonuc.kotu:not([hidden])", { timeout: 60000 }).then(() => null)]), r = await biten;
    if (!r && beklenen.donanim) return t.skip(`bu bilgisayarın tarayıcısı çözemedi: ${await metin(s, "#sonuc")}`);
    assert.ok(r, await metin(s, "#sonuc"));
    const c = await incele(s, r.yol), top = parca.reduce((x, [a, b]) => x + b - a, 0);
    assert.ok(Math.abs(c.sure - top) < 0.07, `${c.sure} / ${top}`);
    assert.equal(c.goruntu.kareler.length, Math.round(top * 30000 / 1001));
    assert.equal(c.goruntu.kodek, "avc");
    for (const [k, benzer] of kayma(r.yol, parca)) assert.ok(Math.abs(k) <= 96 && benzer > 0.9, `${k} örnek kayma, benzerlik ${benzer.toFixed(3)}`);
  } finally { await pencere.close(); }
});

test("ses biçimleri: MP3, M4A, FLAC, OGG, Opus", { skip: atla }, async () => {
  const { s, sorunlar, pencere } = await sayfaAc();
  for (const ad of ["a.mp3", "a.m4a", "a.flac", "a.ogg", "a.opus"]) {
    execFileSync(FF, ["-y", "-loglevel", "error", "-i", join(klasor, "k.wav"), ...(ad === "a.ogg" ? ["-c:a", "libvorbis"] : []), join(klasor, ad)]);
    await ver(s, join(klasor, ad));
    await s.waitForFunction((x) => document.body.dataset.ekran === "tezgah" && document.title.startsWith(x), ad);
    const l = await satirlar(s);
    assert.equal(l.length, 4, `${ad}: ${JSON.stringify(l)}`);
    assert.ok(Math.abs(Number(l[1].aralik.split(":")[1].split(" ")[0].replace(",", ".")) - yer[0].son - 0.15) < 0.12, ad);
  }
  assert.deepEqual(sorunlar, []);
  await pencere.close();
});

test("tarayıcının çözemediği ses (DTS) ve tanımadığı kap (AVI) anlaşılır biçimde söylenir", { skip: atla }, async () => {
  const { s, pencere } = await sayfaAc();
  await ff("film.mkv", "-c:v", "libx264", "-preset", "ultrafast", "-t", "3", "-c:a", "dca", "-strict", "-2", "-ac", "2");
  await ff("eski.avi", "-c:v", "mpeg4", "-t", "3", "-c:a", "mp3");
  for (const [ad, m] of [["film.mkv", "DTS ile kayıtlı"], ["eski.avi", "tanımadım"]]) {
    await ver(s, join(klasor, ad));
    await s.waitForFunction((x) => document.querySelector("#bildirim.acik span")?.textContent.includes(x), m);
    await s.evaluate(() => document.querySelector("#bildirim").classList.remove("acik"));
  }
  await pencere.close();
});
