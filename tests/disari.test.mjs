// CSV, FFmpeg ve XML çıktıları. FFmpeg varsa komut gerçekten çalıştırılır:
//   set SESSIZKES_FFMPEG=C:\yol\ffmpeg.exe   (yoksa bu testler atlanır)
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { csv, ffmpegBat, ffmpegKomutu, xml, zamanTabani } from "../web/cekirdek/disari.js";
import { toplam } from "../web/cekirdek/kesim.js";

const ORNEK = fileURLToPath(new URL("../web/ornek.mp4", import.meta.url));
const FF = process.env.SESSIZKES_FFMPEG, atla = FF ? false : "FFmpeg yok (SESSIZKES_FFMPEG)";
const klasor = mkdtempSync(join(tmpdir(), "sessizkes-"));
after(() => rmSync(klasor, { recursive: true, force: true }));

const P = [[1, 3.04], [5, 7.2], [9.48, 12]];
const uzunluk = (dosya) => { const m = /Duration: (\d+):(\d+):([\d.]+)/.exec(spawnSync(FF, ["-hide_banner", "-i", dosya], { encoding: "utf8" }).stderr); return m && m[1] * 3600 + m[2] * 60 + Number(m[3]); };

test("CSV Excel'in Türkçe sürümüne göre", () => {
  const c = csv([{ bas: 3.04, son: 5, kes: true }, { bas: 7.2, son: 9.48, kes: false }], P);
  assert.ok(c.startsWith("\ufeffNo;Başlangıç;"));
  assert.deepEqual(c.trim().split("\r\n").slice(1), ["1;0:03,04;0:05,00;1,96;kesildi;0:02,04", "2;0:07,20;0:09,48;2,28;kaldı;"]);
});

test("komut videonun adını ve bütün ses izlerini taşır", () => {
  const k = ffmpegKomutu("Ders 3 & özet.mkv", P, { goruntu: true, sesler: 2 });
  assert.ok(k.startsWith('ffmpeg -i "Ders 3 & özet.mkv"') && k.endsWith('"Ders 3 & özet-kesilmis.mp4"'));
  assert.ok(k.includes("concat=n=3:v=1:a=2[v][a0][a1]") && k.includes('-map "[a1]"'));
  assert.ok(ffmpegKomutu("ses.wav", P, { goruntu: false, sesler: 1 }).endsWith('"ses-kesilmis.m4a"'));
});

test(".bat: satırlar cmd sınırını aşmaz, yüzde işareti kaçırılır, satır sonu CRLF", () => {
  const cok = Array.from({ length: 900 }, (_, i) => [i * 2, i * 2 + 1.2345]), b = ffmpegBat("%TEMP% dersi.mp4", cok, { goruntu: true, sesler: 1 });
  assert.ok(b.split("\r\n").every((s) => s.length < 8000));
  assert.ok(b.includes('set "GIRDI=%%TEMP%% dersi.mp4"'));
  assert.ok(!/[^\r]\n/.test(b));
});

test("XML: 29,97 kare/sn ntsc yazılır, parçalar boşluksuz dizilir, ad kaçırılır", () => {
  assert.deepEqual([zamanTabani(30000 / 1001), zamanTabani(25), zamanTabani(23.976)], [{ tam: 30, ntsc: true }, { tam: 25, ntsc: false }, { tam: 24, ntsc: true }]);
  const x = xml("a & b.mp4", P, { fps: 25, en: 640, boy: 360, sesler: 1, kanal: 1, hiz: 48000, sure: 20 });
  assert.ok(x.includes("<name>a &amp; b.mp4</name>") && !/&(?!amp;|lt;|gt;|quot;)/.test(x));
  const v = [...x.split("<audio><track>")[0].matchAll(/<start>(\d+)<\/start><end>(\d+)<\/end><in>(\d+)<\/in><out>(\d+)<\/out>/g)].map((m) => m.slice(1).map(Number));
  assert.deepEqual(v, [[0, 51, 25, 76], [51, 106, 125, 180], [106, 169, 237, 300]]);
});

test("komut gerçek FFmpeg'de çalışır", { skip: atla }, () => {
  copyFileSync(ORNEK, join(klasor, "ders ğş.mp4"));
  const k = ffmpegKomutu("ders ğş.mp4", P, { goruntu: true, sesler: 1 }).replace(/^ffmpeg/, `"${FF}" -loglevel error -y`);
  execFileSync("cmd", ["/d", "/s", "/c", `"${k}"`], { cwd: klasor, windowsVerbatimArguments: true });
  assert.ok(Math.abs(uzunluk(join(klasor, "ders ğş-kesilmis.mp4")) - toplam(P)) < 0.06);
});

test(".bat 120 kesimle, çift tıklanmış gibi çalışır", { skip: atla }, () => {
  const k = join(klasor, "Yeni klasör (2) & şey"), arac = join(klasor, "arac");
  mkdirSync(k); mkdirSync(arac);
  copyFileSync(FF, join(arac, "ffmpeg.exe"));
  copyFileSync(ORNEK, join(k, "bölüm %1 & son!.mp4"));
  const cok = Array.from({ length: 120 }, (_, i) => [i * 0.28, i * 0.28 + 0.2]);
  writeFileSync(join(k, "kes.bat"), ffmpegBat("bölüm %1 & son!.mp4", cok, { goruntu: true, sesler: 1 }));
  const r = spawnSync("cmd", ["/d", "/s", "/c", `""${join(k, "kes.bat")}""`], { cwd: tmpdir(), windowsVerbatimArguments: true, encoding: "utf8", env: { ...process.env, PATH: `${arac};${process.env.PATH}`, SESSIZKES_SESSIZ: "1" } });
  assert.equal(r.status, 0, r.stdout + r.stderr.slice(-800));
  assert.ok(Math.abs(uzunluk(join(k, "bölüm %1 & son!-kesilmis.mp4")) - 24) < 0.3);
  assert.ok(readFileSync(join(k, "bölüm %1 & son!.mp4")).equals(readFileSync(ORNEK)));
});
