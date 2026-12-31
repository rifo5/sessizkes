// Sunucu ve baslat.bat. Depodaki dosyalar boş bir klasöre kopyalanıp çift tıklanmış gibi açılır.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { createServer, request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { dinle, sunucuKur } from "../sunucu.mjs";

const KOK = fileURLToPath(new URL("..", import.meta.url)), klasor = mkdtempSync(join(tmpdir(), "sessizkes-")), acik = [];
after(() => { acik.forEach((s) => { s.close(); s.closeAllConnections(); }); rmSync(klasor, { recursive: true, force: true }); });
const iste = (port, yol, ek = {}) => new Promise((tamam, hata) => { const i = request({ host: "127.0.0.1", port, path: yol, ...ek }, (y) => { let v = ""; y.setEncoding("latin1").on("data", (p) => { v += p; }).on("end", () => tamam({ kod: y.statusCode, tur: y.headers["content-type"], v })); }); i.on("error", hata); i.end(); });

test("sunucu yalnızca web klasörünü, yalnızca bu bilgisayara verir", async () => {
  const s = sunucuKur(); acik.push(s);
  const { port } = await dinle(s, [0]);
  assert.equal(s.address().address, "127.0.0.1");
  assert.equal((await iste(port, "/")).kod, 200);
  assert.equal((await iste(port, "/ornek.mp4", { method: "HEAD" })).tur, "video/mp4");
  for (const y of ["/../package.json", "/%2e%2e/sunucu.mjs", "/..%5csunucu.mjs", "/yok.js", "/cekirdek", "/%", "/yazitipi/"]) assert.ok([400, 404].includes((await iste(port, y)).kod), y);
  assert.equal((await iste(port, "/", { headers: { Host: "kotu.site" } })).kod, 403);
  assert.equal((await iste(port, "/", { method: "POST" })).kod, 405);
});

test("dolu portu geçer, SessizKes zaten açıksa ikincisini açmaz", async () => {
  const baska = createServer((_, r) => r.end("baska program")), bizim = sunucuKur(), ikinci = sunucuKur();
  acik.push(baska, bizim, ikinci);
  await new Promise((t) => baska.listen(0, "127.0.0.1", t));
  const { port: p2 } = await dinle(bizim, [0]);
  assert.deepEqual(await dinle(ikinci, [baska.address().port, p2]), { port: p2, zatenAcik: true });
  await assert.rejects(dinle(sunucuKur(), [baska.address().port]), /portlar dolu/);
});

test("sayfadaki bütün dosyalar var ve hiçbiri internetten gelmiyor", () => {
  const web = join(KOK, "web"), gez = (k) => readdirSync(k, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? gez(join(k, d.name)) : [join(k, d.name)]));
  for (const d of gez(web).filter((x) => /\.(html|css|js)$/.test(x))) {
    const ic = readFileSync(d, "utf8");
    for (const [, y] of ic.matchAll(/(?:src|href)="([^"#]+)"|url\(([^)#]+)\)|from "([^"]+)"/g).map((m) => [0, m[1] ?? m[2] ?? m[3]])) assert.ok(!/^https?:/.test(y) && existsSync(join(d, "..", y)), `${d}: ${y}`);
  }
});

const bat = (k, ek = {}) => spawn("cmd", ["/d", "/s", "/c", `""${join(k, "baslat.bat")}" --acma"`], { cwd: tmpdir(), windowsVerbatimArguments: true, env: { ...process.env, SESSIZKES_SESSIZ: "1", ...ek } });

test("baslat.bat temiz kopyada, boşluklu ve Türkçe klasör adında açılır", async () => {
  const k = join(klasor, "Yeni klasör (2) & ğüş");
  mkdirSync(k);
  for (const d of ["baslat.bat", "sunucu.mjs", "package.json", "web"]) cpSync(join(KOK, d), join(k, d), { recursive: true });
  const p = bat(k);
  let yazi = "";
  const adres = await new Promise((tamam, hata) => {
    const son = setTimeout(() => hata(new Error(`açılmadı: ${yazi}`)), 15000);
    p.stdout.setEncoding("utf8").on("data", (v) => { yazi += v; const m = /http:\/\/127\.0\.0\.1:(80[01]\d)\//.exec(yazi); if (m) { clearTimeout(son); tamam(Number(m[1])); } });
  });
  const y = await iste(adres, "/kimlik");
  spawnSync("taskkill", ["/pid", p.pid, "/t", "/f"]);
  assert.equal(y.v, "sessizkes");
  assert.ok(adres >= 8000 && adres <= 8019);
  assert.ok(!existsSync(join(k, "node_modules")), "paket kurulmamalı");
});

test("baslat.bat eksik dosyada ve Node yokken ne yapılacağını söyler", async () => {
  const k = join(klasor, "eksik");
  mkdirSync(k);
  cpSync(join(KOK, "baslat.bat"), join(k, "baslat.bat"));
  const calistir = (ek) => new Promise((t) => { const p = bat(k, ek); let v = ""; p.stdout.on("data", (x) => { v += x; }); p.on("close", (kod) => t([kod, v])); });
  const [kod, v] = await calistir();
  assert.equal(kod, 1);
  assert.match(v, /klasoru disari cikar/);
  cpSync(join(KOK, "sunucu.mjs"), join(k, "sunucu.mjs"));
  const yol = `${process.env.SystemRoot}\\System32`, [kod2, v2] = await calistir({ PATH: yol, Path: yol });
  assert.equal(kod2, 1);
  assert.match(v2, /Node\.js 20 ya da ustu bulunamadi/);
});
