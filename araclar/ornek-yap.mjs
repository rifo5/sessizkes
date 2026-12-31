// web/ornek.mp4 dosyasını üretir. Görüntü kodla çizilir, sesi araclar/ses.mjs okur: gerçek kimse yoktur.
import { writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { sunucuKur } from "../sunucu.mjs";
import { ciz } from "./ornek-cizim.js";
import { konusmaKur } from "./ses.mjs";

// [cümle, arkasından gelen sessizlik]
export const METIN = [
  ["Merhaba, bugün kopan düğmeyi dikiyoruz.", 1.9], ["Önce iğneye iplik geçir.", 3.4], ["eeee", 1.1], ["İpliğin ucuna düğüm at.", 2.3],
  ["Kumaşın altından gir, düğmenin deliğinden çık.", 0.45], ["Bunu dört kere tekrarla.", 3.1], ["ıııı", 0.9], ["İpliği düğmenin altına dola.", 1.7],
  ["Son düğümü at ve ipi kes.", 2.4], ["Bu kadar, kolay gelsin!", 1.8],
];

if (process.argv[1]?.endsWith("ornek-yap.mjs")) {
  const { ses, yer, hiz } = konusmaKur(METIN, { bas: 1.2 });
  const sunucu = sunucuKur();
  await new Promise((t) => sunucu.listen(0, "127.0.0.1", t));
  const tarayici = await chromium.launch({ channel: "chrome" });
  const s = await tarayici.newPage();
  await s.goto(`http://127.0.0.1:${sunucu.address().port}/kimlik`);
  const b64 = await s.evaluate(async ({ cizim, yer, hiz, sesB64 }) => {
    const m = await import("/kutuphane/mediabunny.min.mjs");
    const ciz = new Function(`return ${cizim}`)();
    const ses = new Float32Array(Uint8Array.from(atob(sesB64), (c) => c.charCodeAt(0)).buffer), sure = ses.length / hiz, fps = 25;
    const tuval = new OffscreenCanvas(640, 360), c = tuval.getContext("2d");
    const cikti = new m.Output({ format: new m.Mp4OutputFormat({ fastStart: "in-memory" }), target: new m.BufferTarget() });
    const v = new m.CanvasSource(tuval, { codec: "avc", quality: new m.Quality({ bitrate: 260e3 }), keyFrameInterval: 4, hardwareAcceleration: "prefer-software" });
    const a = new m.AudioSampleSource({ codec: "aac", quality: new m.Quality({ bitrate: 96e3 }) });
    cikti.addVideoTrack(v, { frameRate: fps }); cikti.addAudioTrack(a);
    cikti.setMetadataTags({ title: "SessizKes örnek videosu", comment: "Kodla çizildi, robot sesle okundu." });
    await cikti.start();
    const sesIsi = (async () => {
      for (let i = 0; i < ses.length; i += 9600) { const p = ses.slice(i, i + 9600), o = new m.AudioSample({ data: p, format: "f32", numberOfChannels: 1, sampleRate: hiz, timestamp: i / hiz }); await a.add(o); o.close(); }
    })();
    let agiz = 0;
    for (let k = 0; k < Math.floor(sure * fps); k++) {
      const t = k / fps, i0 = Math.floor(t * hiz), dilim = ses.subarray(i0, i0 + hiz / fps);
      const guc = Math.sqrt(dilim.reduce((x, y) => x + y * y, 0) / dilim.length);
      agiz += (Math.min(1, guc / 0.09) - agiz) * 0.6;
      const no = yer.findLastIndex((y) => y.bas <= t), su = yer[no], icinde = su && t < su.son;
      const son = no < 0 ? 0 : (yer[no + 1]?.bas ?? sure);
      ciz(c, t, { ses: agiz, cumle: icinde ? su.yazi.replace(/\.$/, "").replace(/^(e|ı)+$/, "$1$1$1") : "", no, ara: no < 0 ? 0 : (t - su.bas) / (son - su.bas) });
      await v.add(t, 1 / fps);
    }
    await sesIsi;
    await cikti.finalize();
    const u = new Uint8Array(cikti.target.buffer);
    let y = ""; for (let i = 0; i < u.length; i += 32768) y += String.fromCharCode(...u.subarray(i, i + 32768));
    return btoa(y);
  }, { cizim: ciz.toString(), yer, hiz, sesB64: Buffer.from(ses.buffer).toString("base64") });
  await tarayici.close();
  sunucu.close(); sunucu.closeAllConnections();
  const bayt = Buffer.from(b64, "base64");
  writeFileSync(new URL("../web/ornek.mp4", import.meta.url), bayt);
  console.log(`web/ornek.mp4: ${(ses.length / hiz).toFixed(1)} sn, ${(bayt.length / 1024).toFixed(0)} KB`);
}
