// Ağır işi yapan iş parçacığı: sesi ölçer, videoyu keser. Dosya buradan dışarı çıkmaz.
import {
  ALL_FORMATS, AudioSample, AudioSampleSink, AudioSampleSource, BlobSource, BufferTarget, Input, Mp4OutputFormat, Output, Quality,
  StreamTarget, VideoSample, VideoSampleSink, VideoSampleSource, canEncodeAudio, canEncodeVideo, getFirstEncodableVideoCodec,
} from "./kutuphane/mediabunny.min.mjs";
import { SesDikici } from "./cekirdek/dikis.js";
import { hedefHiz } from "./cekirdek/hiz.js";
import { EeeBulucu } from "./cekirdek/eee.js";
import { hdrCevirici } from "./cekirdek/hdr.js";
import { Olcer, yerlestir } from "./cekirdek/seviye.js";

class Hata extends Error {}
let iptal = false;
const durdurulduMu = () => { if (iptal) throw new Hata("iptal"); };
const gonder = (tur, veri = {}, aktar = []) => postMessage({ tur, ...veri }, aktar);

async function ac(dosya) {
  const girdi = new Input({ source: new BlobSource(dosya), formats: ALL_FORMATS });
  if (!(await girdi.canRead())) { girdi.dispose(); throw new Hata("Bu dosyayı tanımadım. MP4, MOV, MKV, WebM, MP3, M4A, WAV, OGG ya da FLAC olmalı."); }
  return girdi;
}

async function bilgiTopla(girdi) {
  const v = await girdi.getPrimaryVideoTrack(), sesler = await girdi.getAudioTracks();
  const bilgi = { sure: await girdi.computeDuration(), goruntu: null, sesler: [] };
  if (v) {
    const m = await v.computeFrameRateMetrics(), ist = await v.computePacketStats(600);
    bilgi.goruntu = {
      kodek: await v.getCodec(), en: await v.getDisplayWidth(), boy: await v.getDisplayHeight(), donuk: await v.getRotation(),
      fps: m.bestGuessFrameRate, ilk: await v.getFirstTimestamp(), sabit: m.underlyingFrameRate != null,
      hizi: Number.isFinite(ist.averageBitrate) ? ist.averageBitrate : 4e6, cozulur: await v.canDecode(), hdr: await v.hasHighDynamicRange(),
    };
  }
  for (const s of sesler) bilgi.sesler.push({ kodek: await s.getCodec(), kanal: await s.getNumberOfChannels(), hiz: await s.getSampleRate(), ad: await s.getName(), cozulur: await s.canDecode() });
  return bilgi;
}

const planlariAl = (ornek, kanal) => Array.from({ length: kanal }, (_, k) => {
  const p = new Float32Array(ornek.numberOfFrames);
  ornek.copyTo(p, { planeIndex: k, format: "f32-planar" });
  return p;
});

async function olc({ dosya, iz = 0 }) {
  const girdi = await ac(dosya);
  try {
    const bilgi = await bilgiTopla(girdi);
    if (!bilgi.sesler.length) throw new Hata("Bu dosyada ses yok. Sessizlik sesten bulunur, sessiz videoda kesecek yeri bilemem.");
    if (!(bilgi.sure > 0)) throw new Hata("Dosya boş görünüyor, içinde oynatılacak bir şey bulamadım.");
    if (iz === 0 && !bilgi.sesler[0].cozulur) iz = Math.max(0, bilgi.sesler.findIndex((s) => s.cozulur));
    if (!bilgi.sesler[iz].cozulur) throw new Hata(`Bu dosyanın sesi ${(bilgi.sesler[iz].kodek ?? "bilinmeyen bir biçim").toUpperCase()} ile kayıtlı, tarayıcı bunu çözemiyor.`);
    bilgi.iz = iz;
    gonder("bilgi", { bilgi });
    const sesIzi = (await girdi.getAudioTracks())[iz], { kanal, hiz } = bilgi.sesler[iz];
    const olcer = new Olcer(hiz), eee = new EeeBulucu(hiz);
    let son = 0;
    for await (const ornek of new AudioSampleSink(sesIzi).samples()) {
      if (iptal) { ornek.close(); durdurulduMu(); }
      const p = planlariAl(ornek, kanal), t = ornek.timestamp;
      ornek.close();
      const tek = p[0];
      if (kanal > 1) for (let i = 0; i < tek.length; i++) { let x = 0; for (let k = 0; k < kanal; k++) x += p[k][i]; tek[i] = x / kanal; }
      if (t + tek.length / hiz <= 0) continue;
      yerlestir(olcer, t, tek);
      eee.ekle(tek, t);
      if (performance.now() - son > 80) { son = performance.now(); gonder("ilerleme", { oran: Math.min(1, t / bilgi.sure) }); }
    }
    const { seviye, tepe } = olcer.bitir();
    if (!seviye.length) throw new Hata("Dosyadaki sesi okuyamadım, dosya yarım kalmış olabilir.");
    gonder("olculdu", { seviye, tepe, eee: eee.bitir() }, [seviye.buffer, tepe.buffer]);
    const v = await girdi.getPrimaryVideoTrack();
    if (v) await goruntuKodegi(ciftOlcu(await v.getCodedWidth(), await v.getCodedHeight()));
    for (const s of bilgi.sesler) if (s.cozulur) await sesAyari(s.kanal, s.hiz).catch(() => {});
  } finally { girdi.dispose(); }
}

/** [bas, son) örneklerini boşluksuz verir. Sesin kopuk yerleri sıfırla dolar. */
function okuyucu(sink, hiz, kanal) {
  return async function* (bas, son) {
    let yer = bas;
    const bos = (n) => Array.from({ length: kanal }, () => new Float32Array(n));
    for await (const ornek of sink.samples(Math.max(0, bas / hiz), son / hiz)) {
      if (iptal) { ornek.close(); durdurulduMu(); }
      const ilk = Math.round(ornek.timestamp * hiz), n = ornek.numberOfFrames;
      if (ilk + n <= yer || ilk >= son) { ornek.close(); continue; }
      const p = planlariAl(ornek, kanal);
      ornek.close();
      // Zaman damgası bir iki örnek oynayabilir, onu boşluk sayma
      if (ilk > yer + 2) { yield bos(Math.min(ilk, son) - yer); yer = ilk; }
      const a = Math.max(0, ilk <= yer ? yer - ilk : 0), b = Math.min(n, a + son - yer);
      if (b > a) { yield p.map((x) => x.subarray(a, b)); yer += b - a; }
      if (yer >= son) break;
    }
    while (yer < son) { const n = Math.min(48000, son - yer); yield bos(n); yer += n; }
  };
}

/**
 * Kare işlemcide çözülünce kodlayıcıya giderken ekran kartından geri taşınmaz, kesim iki kat hızlanır.
 * HEVC gibi yalnızca ekran kartının çözdüğü kodeklerde ona bırakılır.
 */
async function cozmeAyari(iz) {
  try {
    const c = { ...(await iz.getDecoderConfig()), hardwareAcceleration: "prefer-software" };
    if ((await VideoDecoder.isConfigSupported(c)).supported) return { hardwareAcceleration: "prefer-software" };
  } catch { /* varsayılan */ }
  return {};
}

const ATLA = 8;       // bundan kısa kesimde ileri sarmak yerine kareler okunup atılır, arama daha pahalı

async function goruntuDik(iz, kaynak, parca, fps, ilerle, cevir) {
  const sink = new VideoSampleSink(iz, await cozmeAyari(iz)), enYakin = 0.4 / fps;
  const obek = [];
  for (const p of parca) (obek.length && p[0] - obek.at(-1).at(-1)[1] < ATLA ? obek.at(-1) : obek[obek.push([]) - 1]).push(p);
  let once = 0, bekleyen = null;
  const birak = async (sonraki) => {
    if (!bekleyen) return;
    const { ornek, zaman } = bekleyen, sure = Math.max(0.001, sonraki - zaman);
    let giden = ornek;
    bekleyen = null;
    try {
      if (cevir) giden = new VideoSample(cevir((c) => ornek.draw(c, 0, 0, c.canvas.width, c.canvas.height)), { timestamp: zaman, duration: sure });
      else { ornek.setTimestamp(zaman); ornek.setDuration(sure); }
      await kaynak.add(giden);
    } finally { giden.close(); if (giden !== ornek) ornek.close(); }
    ilerle(zaman);
  };
  try {
    for (const o of obek) {
      let i = 0;
      for await (const ornek of sink.samples(o[0][0], o.at(-1)[1])) {
        if (iptal) { ornek.close(); durdurulduMu(); }
        const t = ornek.timestamp;
        while (i < o.length - 1 && t >= o[i][1] - 0.002 && t + ornek.duration > o[i + 1][0] + 0.002) { once += o[i][1] - o[i][0]; i++; }
        const [a, b] = o[i];
        // Kesilen yerdeki kareyi ve kesim ucunda kalan kırıntıyı alma
        if (t + ornek.duration <= a + 0.002 || t >= b - 0.002) { ornek.close(); continue; }
        let zaman = once + Math.max(0, t - a);
        if (bekleyen) {
          if (zaman - bekleyen.zaman < enYakin) { zaman = bekleyen.zaman; bekleyen.ornek.close(); bekleyen = null; }
          else await birak(zaman);
        }
        bekleyen = { ornek, zaman };
      }
      for (; i < o.length; i++) once += o[i][1] - o[i][0];
    }
    await birak(once);
  } finally { bekleyen?.ornek.close(); }
}

// Kodlayıcıyı yoklamak 2-3 saniye sürer. Ölçüm biter bitmez arkada yapılır, sonuç saklanır.
const yoklanan = new Map();
const birKez = (ad, is) => yoklanan.get(ad) ?? yoklanan.set(ad, is()).get(ad);

const goruntuKodegi = (olcu) => birKez(`v${olcu.width}x${olcu.height}`, async () => {
  const adaylar = ["avc", "hevc", "vp9", "av1"], quality = new Quality({ bitrate: 8e6 });
  for (const c of adaylar) if (await canEncodeVideo(c, { ...olcu, quality })) return c;
  return getFirstEncodableVideoCodec(adaylar, olcu);
});
const ciftOlcu = (en, boy) => ({ width: en - en % 2, height: boy - boy % 2 });

const sesAyari = (kanal, hiz) => birKez(`a${kanal}-${hiz}`, () => sesYokla(kanal, hiz));
async function sesYokla(kanal, hiz) {
  const kalite = new Quality({ bitrate: kanal === 1 ? 128e3 : 192e3 });
  for (const codec of ["aac", "opus"]) {
    if (await canEncodeAudio(codec, { numberOfChannels: kanal, sampleRate: hiz, quality: kalite })) return { codec, quality: kalite };
    const k = Math.min(2, kanal);
    if (await canEncodeAudio(codec, { numberOfChannels: k, sampleRate: 48000, quality: kalite })) return { codec, quality: kalite, transform: { numberOfChannels: k, sampleRate: 48000 } };
  }
  throw new Hata("Bu tarayıcı ses kodlayamıyor. Güncel Chrome ya da Edge ile dene.");
}

async function dik({ dosya, parca, kalite, hedef }) {
  const girdi = await ac(dosya);
  let cikti = null, yazici = null;
  const basla = performance.now();
  try {
    const bilgi = await bilgiTopla(girdi), sure = parca.reduce((t, [a, b]) => t + b - a, 0);
    yazici = hedef ? await hedef.createWritable() : null;
    const target = yazici ? new StreamTarget(yazici, { chunked: true }) : new BufferTarget();
    cikti = new Output({ format: new Mp4OutputFormat({ fastStart: yazici ? false : "in-memory" }), target });

    let goruntuYeri = Infinity, sesYeri = 0, haber = 0;
    const ilerle = () => {
      if (performance.now() - haber < 100) return;
      haber = performance.now();
      const yer = Math.min(goruntuYeri === Infinity ? sesYeri : goruntuYeri, sure);
      gonder("ilerleme", { oran: yer / sure, hiz: yer / ((haber - basla) / 1000) });
    };
    const isler = [];
    if (bilgi.goruntu) {
      const g = bilgi.goruntu, iz = await girdi.getPrimaryVideoTrack();
      if (!g.cozulur) throw new Hata(`Bu videonun görüntüsü ${(g.kodek ?? "bilinmeyen bir biçim").toUpperCase()} ile kayıtlı, tarayıcı çözemiyor. FFmpeg komutuyla ya da kurgu programında kesebilirsin.`);
      const quality = new Quality({ bitrate: hedefHiz(g, kalite) });
      const en = await iz.getCodedWidth(), boy = await iz.getCodedHeight();
      const cift = en % 2 || boy % 2, olcu = ciftOlcu(en, boy), codec = await goruntuKodegi(olcu);
      if (!codec) throw new Hata("Bu tarayıcı video kodlayamıyor. Güncel Chrome ya da Edge ile dene.");
      // HDR'yi ve tek sayılı ölçüyü kodlayıcı almaz, onlar tuvalden geçirilir
      const dik = ciftOlcu(await iz.getDisplayWidth(), await iz.getDisplayHeight()), cevir = g.hdr ? hdrCevirici(dik.width, dik.height) : null;
      const transform = cift && !cevir ? { ...olcu, fit: "fill", force: true } : undefined;
      const kaynak = new VideoSampleSource({ codec, quality, keyFrameInterval: 2, sizeChangeBehavior: cift ? "deny" : "contain", ...(transform && { transform }) });
      cikti.addVideoTrack(kaynak, g.hdr ? {} : { rotation: g.donuk });
      goruntuYeri = 0;
      isler.push(async () => { await goruntuDik(iz, kaynak, parca, g.fps, (t) => { goruntuYeri = t; ilerle(); }, cevir); goruntuYeri = Infinity; });
    }
    const izler = await girdi.getAudioTracks();
    for (let i = 0; i < izler.length; i++) {
      const { kanal, hiz, cozulur, ad } = bilgi.sesler[i];
      if (!cozulur) continue;
      const kaynak = new AudioSampleSource(await sesAyari(kanal, hiz));
      cikti.addAudioTrack(kaynak, ad ? { name: ad } : {});
      isler.push(async () => {
        let yazilan = 0;
        const dikici = new SesDikici(kanal, hiz, async (p, n) => {
          const data = new Float32Array(n * kanal);
          p.forEach((x, k) => data.set(x, k * n));
          const ornek = new AudioSample({ data, format: "f32-planar", numberOfChannels: kanal, sampleRate: hiz, timestamp: yazilan / hiz });
          try { await kaynak.add(ornek); } finally { ornek.close(); }
          yazilan += n; sesYeri = yazilan / hiz;
          ilerle();
          // Ses görüntüden çok hızlı işlenir, bellekte birikmesin diye bekler
          while (sesYeri > goruntuYeri + 10) { durdurulduMu(); await new Promise((r) => setTimeout(r, 15)); }
        });
        const oku = okuyucu(new AudioSampleSink(izler[i]), hiz, kanal);
        for (let p = 0; p < parca.length; p++) await dikici.parca(...parca[p], p === parca.length - 1, oku);
      });
    }
    await cikti.start();
    await Promise.all(isler.map((f) => f().catch((h) => { iptal = true; throw h; })));
    await cikti.finalize();
    const blob = hedef ? null : new Blob([target.buffer], { type: bilgi.goruntu ? "video/mp4" : "audio/mp4" });
    gonder("bitti", { blob, boyut: blob ? blob.size : (await hedef.getFile()).size, sure, gecen: (performance.now() - basla) / 1000 });
  } catch (h) {
    try { if (cikti && ["started", "pending"].includes(cikti.state)) await cikti.cancel(); } catch { /* zaten kapanmış */ }
    try { await yazici?.abort(); } catch { /* zaten kapanmış */ }
    throw h;
  } finally { girdi.dispose(); }
}

const ANLAT = [
  [/quota|space|ENOSPC/i, "Diskte yer kalmadı."],
  [/NotReadable|could not be read|NotFound/i, "Dosyayı okuyamadım. Taşınmış, silinmiş ya da başka programda açık olabilir."],
  [/encod/i, "Kodlayıcı bu videoyu kabul etmedi. FFmpeg komutuyla ya da kurgu programında kesebilirsin."],
  [/decod/i, "Dosyanın bir yeri bozuk, çözemedim."],
];

onmessage = async ({ data }) => {
  if (data.tur === "iptal") { iptal = true; return; }
  iptal = false;
  try { await ({ olc, dik })[data.tur](data); } catch (h) {
    if (h.message === "iptal" || (iptal && h.name === "InputDisposedError")) return gonder("iptal");
    const ham = `${h.name}: ${h.message}`;
    gonder("hata", { mesaj: h instanceof Hata ? h.message : ANLAT.find(([d]) => d.test(ham))?.[1] ?? "Beklemediğim bir sorun çıktı.", ayrinti: h instanceof Hata ? "" : ham });
  }
};
