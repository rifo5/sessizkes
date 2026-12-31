// Kesimi başka programların okuduğu biçimlere çevirir: CSV, FFmpeg komutu, .bat, Premiere/DaVinci XML.
import { saat } from "./zaman.js";
import { yeniZaman } from "./kesim.js";

export const KOMUT_SINIRI = 8000;     // Windows komut satırı 8191 harften uzununu kabul etmez
const sn = (t) => String(Number(t.toFixed(4)));
const govde = (ad) => ad.replace(/\.[^.]+$/, "");
export const yeniAd = (ad, uzanti) => `${govde(ad)}-kesilmis${uzanti}`;

/** Excel'in Türkçe sürümü doğrudan açsın diye noktalı virgüllü ve BOM'lu. */
export function csv(satir, parca) {
  const s = [["No", "Başlangıç", "Bitiş", "Süre (sn)", "Durum", "Kesilmiş videoda"]];
  satir.forEach((x, i) => s.push([i + 1, saat(x.bas, 2), saat(x.son, 2), (x.son - x.bas).toFixed(2).replace(".", ","), x.kes ? "kesildi" : "kaldı", x.kes ? saat(yeniZaman(parca, x.bas), 2) : ""]));
  return "\ufeff" + s.map((r) => r.join(";")).join("\r\n") + "\r\n";
}

/** trim + concat: her parça örnek hassasiyetinde kesilir, çok kesimde bile ses kaymaz. */
export function suzgec(parca, { goruntu, sesler }) {
  const s = [], uc = [];
  parca.forEach(([a, b], i) => {
    if (goruntu) { s.push(`[0:v:0]trim=${sn(a)}:${sn(b)},setpts=PTS-STARTPTS[v${i}]`); uc.push(`[v${i}]`); }
    for (let j = 0; j < sesler; j++) { s.push(`[0:a:${j}]atrim=${sn(a)}:${sn(b)},asetpts=PTS-STARTPTS[a${i}_${j}]`); uc.push(`[a${i}_${j}]`); }
  });
  const cikis = [goruntu && "[v]", ...Array.from({ length: sesler }, (_, j) => `[a${j}]`)].filter(Boolean);
  s.push(`${uc.join("")}concat=n=${parca.length}:v=${goruntu ? 1 : 0}:a=${sesler}${cikis.join("")}`);
  return { metin: s, cikis };
}

const kodla = (goruntu) => (goruntu ? "-c:v libx264 -crf 20 -preset medium -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart" : "-c:a aac -b:a 192k");

export function ffmpegKomutu(ad, parca, bilgi) {
  const { metin, cikis } = suzgec(parca, bilgi);
  return `ffmpeg -i "${ad}" -filter_complex "${metin.join(";")}" ${cikis.map((c) => `-map "${c}"`).join(" ")} ${kodla(bilgi.goruntu)} "${yeniAd(ad, bilgi.goruntu ? ".mp4" : ".m4a")}"`;
}

/**
 * Çok kesim komut satırına sığmaz. Bu .bat süzgeci geçici bir dosyaya yazar, FFmpeg oradan okur.
 * Videonun yanına konup çift tıklanır ya da video üstüne bırakılır.
 */
export function ffmpegBat(ad, parca, bilgi) {
  const { metin, cikis } = suzgec(parca, bilgi);
  const kacis = (x) => x.replace(/%/g, "%%");
  // Tek satır da 8191 harfi geçemez: son satırdaki uzun etiket dizisi bölünür, FFmpeg aradaki satır sonunu yok sayar
  const satir = metin.flatMap((m, i) => {
    const parcaMetin = m.match(/[^[]*(?:\[[^\]]*\][^[]*){1,40}/g) ?? [m];
    parcaMetin[parcaMetin.length - 1] += i < metin.length - 1 ? ";" : "";
    return parcaMetin;
  });
  const uzanti = bilgi.goruntu ? ".mp4" : ".m4a";
  return [
    "@echo off", "setlocal EnableExtensions DisableDelayedExpansion", "chcp 65001 >nul", 'cd /d "%~dp0"',
    `set "GIRDI=${kacis(ad)}"`, 'if not "%~1"=="" set "GIRDI=%~1"',
    'if not exist "%GIRDI%" (echo Video bulunamadi. Bu dosyayi videonun yanina koy ya da videoyu ustune birak.& pause & exit /b 1)',
    "where ffmpeg >nul 2>nul || (echo FFmpeg kurulu degil: https://ffmpeg.org/download.html& pause & exit /b 1)",
    'for %%F in ("%GIRDI%") do set "CIKTI=%%~dpnF-kesilmis' + uzanti + '"',
    'set "SUZGEC=%TEMP%\\sessizkes-%RANDOM%.txt"', '> "%SUZGEC%" (',
    ...satir.map((s) => `echo ${s}`), ")",
    "rem FFmpeg 7 ve sonrasi -/filter_complex, oncekiler -filter_complex_script ister",
    'set "SECENEK=-/filter_complex"',
    'ffmpeg -hide_banner -h full 2>nul | findstr /c:"-filter_complex_script" >nul && set "SECENEK=-filter_complex_script"',
    `ffmpeg -hide_banner -i "%GIRDI%" %SECENEK% "%SUZGEC%" ${cikis.map((c) => `-map "${c}"`).join(" ")} ${kodla(bilgi.goruntu)} "%CIKTI%"`,
    'set "SONUC=%ERRORLEVEL%"', 'del "%SUZGEC%" 2>nul', 'if "%SONUC%"=="0" (echo Bitti: "%CIKTI%") else (echo Olmadi, yukaridaki hataya bak.)',
    "if not defined SESSIZKES_SESSIZ pause", "exit /b %SONUC%", "",
  ].join("\r\n");
}

const xmlKacis = (x) => x.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/** 29,97 gibi kare hızları XML'de "30, ntsc" diye yazılır. */
export function zamanTabani(fps) {
  const tam = Math.round(fps);
  return { tam, ntsc: Math.abs(fps - tam) > 0.005 && Math.abs(fps - tam * 1000 / 1001) < 0.01 };
}

/** Final Cut Pro 7 XML: Premiere Pro ve DaVinci Resolve bunu zaman çizelgesi olarak açar. */
export function xml(ad, parca, { fps, ilk = 0, en, boy, sesler, kanal = 2, hiz = 48000, sure }) {
  const { tam, ntsc } = zamanTabani(fps), gercek = ntsc ? tam * 1000 / 1001 : tam;
  const kare = (t) => Math.max(0, Math.round((t - ilk) * gercek));
  const oran = `<rate><timebase>${tam}</timebase><ntsc>${ntsc ? "TRUE" : "FALSE"}</ntsc></rate>`;
  const adX = xmlKacis(ad), boyKare = kare(sure);
  const dosya = `<file id="dosya-1"><name>${adX}</name><pathurl>${xmlKacis(encodeURIComponent(ad))}</pathurl>${oran}<duration>${boyKare}</duration><media><video><samplecharacteristics>${oran}<width>${en}</width><height>${boy}</height></samplecharacteristics></video>${sesler ? `<audio><samplecharacteristics><depth>16</depth><samplerate>${hiz}</samplerate></samplecharacteristics><channelcount>${kanal}</channelcount></audio>` : ""}</media></file>`;
  let yer = 0;
  const p = parca.map(([a, b], i) => { const g = kare(a), c = kare(b), bas = yer; yer += c - g; return { i, g, c, bas, son: yer }; }).filter((x) => x.c > x.g);
  const izler = sesler ? Math.min(kanal, 2) : 0;
  const bag = (i) => [["v", "video", 1], ...Array.from({ length: izler }, (_, k) => [`a${k + 1}-`, "audio", k + 1])]
    .map(([o, tur, iz]) => `<link><linkclipref>${o}${i}</linkclipref><mediatype>${tur}</mediatype><trackindex>${iz}</trackindex><clipindex>${i + 1}</clipindex></link>`).join("");
  const klip = (x, no, on, ek) => `<clipitem id="${on}${no}"><name>${adX}</name><duration>${boyKare}</duration>${oran}<start>${x.bas}</start><end>${x.son}</end><in>${x.g}</in><out>${x.c}</out>${ek}${izler ? bag(no) : ""}</clipitem>`;
  const goruntu = p.map((x, no) => klip(x, no, "v", no ? '<file id="dosya-1"/>' : dosya)).join("\n");
  const ses = Array.from({ length: izler }, (_, k) => `<track>${p.map((x, no) => klip(x, no, `a${k + 1}-`, `<file id="dosya-1"/><sourcetrack><mediatype>audio</mediatype><trackindex>${k + 1}</trackindex></sourcetrack>`)).join("\n")}</track>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE xmeml>\n<xmeml version="4"><sequence id="sessizkes"><name>${xmlKacis(govde(ad))} (SessizKes)</name><duration>${yer}</duration>${oran}<media>\n<video><format><samplecharacteristics>${oran}<width>${en}</width><height>${boy}</height><pixelaspectratio>square</pixelaspectratio></samplecharacteristics></format><track>${goruntu}</track></video>\n${izler ? `<audio>${ses}</audio>\n` : ""}</media></sequence></xmeml>\n`;
}
