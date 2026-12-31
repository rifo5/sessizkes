// README'deki GIF'i ve ekran görüntülerini üretir. İçlerinde yalnızca örnek video vardır.
//   set SESSIZKES_FFMPEG=C:\yol\ffmpeg.exe   (GIF için gerekir)
//   node araclar/goruntu-yap.mjs
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { sunucuKur } from "../sunucu.mjs";

const docs = fileURLToPath(new URL("../docs/", import.meta.url)), FF = process.env.SESSIZKES_FFMPEG;
mkdirSync(docs, { recursive: true });
const sunucu = sunucuKur();
await new Promise((t) => sunucu.listen(0, "127.0.0.1", t));
const tarayici = await chromium.launch({ channel: process.env.SESSIZKES_TARAYICI ?? "chrome", args: ["--autoplay-policy=no-user-gesture-required"] });
const bekle = (ms) => new Promise((t) => setTimeout(t, ms));
const ac = async (ayar) => {
  const s = await (await tarayici.newContext({ locale: "tr-TR", ...ayar })).newPage();
  await s.goto(`http://127.0.0.1:${sunucu.address().port}/`);
  await s.waitForSelector("body[data-hazir]");
  await s.evaluate(() => document.fonts.ready);
  await s.click("#ornek");
  await s.waitForSelector('body[data-ekran="tezgah"]');
  await bekle(1500);
  return s;
};

async function masaustu() {
  const s = await ac({ viewport: { width: 1360, height: 1180 }, colorScheme: "light" });
  await s.click('.ikili label:has([value="asil"])');
  await bekle(900);
  await s.locator("#liste .satir .karar").nth(3).click();
  await s.evaluate(() => document.querySelector("#bildirim").classList.remove("acik"));
  await s.evaluate(() => scrollTo(0, 0));
  await s.mouse.move(5, 500);
  await bekle(600);
  await s.screenshot({ path: join(docs, "masaustu.png") });
}

async function telefon() {
  const s = await ac({ viewport: { width: 390, height: 1130 }, colorScheme: "dark", deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await s.screenshot({ path: join(docs, "telefon.png") });
}

async function gif() {
  const s = await ac({ viewport: { width: 1360, height: 850 }, colorScheme: "light" }), kare = [], k = mkdtempSync(join(tmpdir(), "sessizkes-gif-"));
  // Ekran kaydında fare görünmez, yerine çizilir
  await s.evaluate(() => {
    const f = document.createElement("div");
    f.innerHTML = '<svg width="30" height="34" viewBox="0 0 30 34"><path d="M3 2v24l6.500-6 4.200 10 5-2.100-4.200-9.700H23z" fill="#fff" stroke="#111" stroke-width="2" stroke-linejoin="round"/></svg>';
    Object.assign(f.style, { position: "fixed", left: "0", top: "0", zIndex: 99, pointerEvents: "none" });
    document.body.append(f);
    addEventListener("mousemove", (e) => { f.style.transform = `translate(${e.clientX - 3}px, ${e.clientY - 2}px)`; }, true);
  });
  let fare = [700, 700];
  const git = async (sec, dx = 0.5, dy = 0.5) => {
    const b = await s.locator(sec).first().boundingBox(), hedef = [b.x + b.width * dx, b.y + b.height * dy];
    for (let i = 1; i <= 16; i++) { const o = 1 - (1 - i / 16) ** 3; await s.mouse.move(fare[0] + (hedef[0] - fare[0]) * o, fare[1] + (hedef[1] - fare[1]) * o); await bekle(22); }
    fare = hedef;
    await bekle(160);
  };
  const tikla = async (...a) => { await git(...a); await s.mouse.down(); await s.mouse.up(); };
  await s.click('.ikili label:has([value="asil"])');
  await s.mouse.move(...fare);
  await bekle(1200);

  const cdp = await s.context().newCDPSession(s);
  cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => { kare.push([metadata.timestamp, Buffer.from(data, "base64")]); cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {}); });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 95, everyNthFrame: 2 });
  await bekle(1300);
  await tikla('.ikili label:has([value="kesik"])');   // delikler kapanır, kumaş kısalır
  await bekle(1700);
  await tikla("#oynat");
  await bekle(3200);
  await tikla("#oynat");
  await bekle(300);
  await tikla('.uclu label:has([value="siki"])');
  await bekle(1400);
  await tikla('.uclu label:has([value="rahat"])');
  await bekle(1400);
  await tikla('.uclu label:has([value="dengeli"])');
  await bekle(1500);
  await cdp.send("Page.stopScreencast");

  const son = kare.at(-1)[0] + 0.8;
  writeFileSync(join(k, "liste.txt"), kare.map(([t, b], i) => { writeFileSync(join(k, `${i}.jpg`), b); return `file '${i}.jpg'\nduration ${((kare[i + 1]?.[0] ?? son) - t).toFixed(4)}`; }).join("\n") + `\nfile '${kare.length - 1}.jpg'\n`);
  execFileSync(FF, ["-y", "-loglevel", "error", "-f", "concat", "-i", join(k, "liste.txt"), "-vf", "fps=12,scale=900:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=160:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle", join(docs, "kullanim.gif")]);
  rmSync(k, { recursive: true, force: true });
  console.log(`gif: ${kare.length} kare, ${(son - kare[0][0]).toFixed(1)} sn`);
}

try { await Promise.all([masaustu(), telefon()]); if (FF) await gif(); else console.log("SESSIZKES_FFMPEG verilmedi, GIF atlandı"); }
finally { await tarayici.close(); sunucu.close(); sunucu.closeAllConnections(); }
