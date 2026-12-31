// Sayfayı yalnızca bu bilgisayara (127.0.0.1) açan küçük sunucu. Video buraya hiç gelmez, tarayıcının içinde işlenir.
//   node sunucu.mjs          tarayıcıda açar
//   node sunucu.mjs --acma   yalnızca adresi yazar
import { spawn } from "node:child_process";
import { createReadStream, statSync } from "node:fs";
import { createServer, get } from "node:http";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

const WEB = join(fileURLToPath(new URL(".", import.meta.url)), "web");
const TUR = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8", ".mp4": "video/mp4",
};
const KIMLIK = "sessizkes";
export const PORTLAR = Array.from({ length: 20 }, (_, i) => 8000 + (i + 11) % 20);     // 8011'den başlar: 8000'i herkes kullanıyor

export function sunucuKur() {
  return createServer((req, res) => {
    const yanit = (kod, govde = "", tur = TUR[".txt"]) => { res.writeHead(kod, { "Content-Type": tur }); res.end(govde); };
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("Cache-Control", "no-store");
    // Başka bir site, adını 127.0.0.1'e yönlendirip buraya erişemesin
    if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host ?? "")) return yanit(403, "Yalnızca bu bilgisayardan açılır");
    if (req.method !== "GET" && req.method !== "HEAD") return yanit(405);
    let yol;
    try { yol = decodeURIComponent(new URL(req.url, "http://127.0.0.1").pathname); } catch { return yanit(400); }
    if (yol === "/kimlik") return yanit(200, KIMLIK);
    const dosya = normalize(join(WEB, yol === "/" ? "index.html" : yol)), tur = TUR[extname(dosya)];
    if (!dosya.startsWith(WEB + sep) || !tur) return yanit(404, "Yok");
    let boy;
    try { const s = statSync(dosya); if (!s.isFile()) return yanit(404, "Yok"); boy = s.size; } catch { return yanit(404, "Yok"); }
    res.writeHead(200, { "Content-Type": tur, "Content-Length": boy });
    if (req.method === "HEAD") return res.end();
    createReadStream(dosya).on("error", () => res.destroy()).pipe(res);
  });
}

/** Port boşsa açar. Doluysa ve orada zaten SessizKes varsa yenisini açmaz, onu söyler. */
export async function dinle(sunucu, portlar = PORTLAR) {
  for (const port of portlar) {
    const sonuc = await new Promise((tamam, hata) => {
      const h = (e) => { sunucu.off("listening", t); if (e.code === "EADDRINUSE" || e.code === "EACCES") tamam("dolu"); else hata(e); };
      const t = () => { sunucu.off("error", h); tamam("acik"); };
      sunucu.once("error", h).once("listening", t).listen(port, "127.0.0.1");
    });
    if (sonuc === "acik") return { port: sunucu.address().port, zatenAcik: false };
    if (port && await bizimMi(port)) return { port, zatenAcik: true };
  }
  throw new Error("8000-8019 arasındaki bütün portlar dolu. Açık kalan eski pencereleri kapatıp yeniden dene.");
}

const bizimMi = (port) => new Promise((tamam) => {
  const i = get({ host: "127.0.0.1", port, path: "/kimlik", timeout: 700 }, (y) => {
    let v = "";
    y.on("data", (p) => { v += p; if (v.length > 50) i.destroy(); }).on("end", () => tamam(v === KIMLIK));
  });
  i.on("error", () => tamam(false)).on("timeout", () => i.destroy());
});

if (process.argv[1] && fileURLToPath(import.meta.url) === normalize(process.argv[1])) {
  try {
    const { port, zatenAcik } = await dinle(sunucuKur()), adres = `http://127.0.0.1:${port}/`;
    console.log(zatenAcik ? `\n  SessizKes zaten açık: ${adres}\n` : `\n  SessizKes açık: ${adres}\n  Bu pencereyi kapatınca uygulama da kapanır.\n`);
    if (!process.argv.includes("--acma") && process.platform === "win32") spawn("cmd", ["/c", "start", "", adres], { stdio: "ignore", windowsHide: true }).on("error", () => {});
  } catch (h) {
    console.log(`\n  ${h.message}\n`);
    process.exitCode = 1;
  }
}
