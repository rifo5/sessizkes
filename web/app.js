import { eeeSec } from "./cekirdek/eee.js";
import { KOMUT_SINIRI, csv, ffmpegBat, ffmpegKomutu, xml, yeniAd } from "./cekirdek/disari.js";
import { hedefHiz } from "./cekirdek/hiz.js";
import { parcalar, satirlar, toplam, uygula, yeniZaman } from "./cekirdek/kesim.js";
import { HAZIR, konusma, sessizlikler } from "./cekirdek/sessiz.js";
import { tablo } from "./cekirdek/hdr.js";
import { boyutYaz, farkYaz, saat, sayi, sureYaz } from "./cekirdek/zaman.js";
import * as depo from "./depo.js";
import { Kumas } from "./kumas.js";
import { Liste, aralikOku } from "./liste.js";
import { Oynatici } from "./oynatici.js";

const $ = (id) => document.getElementById(id);
const govde = document.body;
const VARSAYILAN = { ...HAZIR.dengeli, hassas: 0 };

let d = null;                 // açık dosya: { dosya, ornek, bilgi, seviye, tepe, enUst, eeeHam, ayar, elle, iz, ... }
let isci = null, dikiyor = null, geri = [], ileri = [], seciliSatir = null;

/* ---------- Küçük yardımcılar ---------- */
let bildirimSaati, bildirimIsi = null;
/** ek: { dugme, is, sure }. Yeni bildirim eskisinin düğmesini de götürür. */
function bildir(yazi, ek = {}) {
  const [span, dugme] = $("bildirim").children;
  span.textContent = yazi;
  dugme.hidden = !ek.is;
  dugme.textContent = ek.dugme ?? "";
  bildirimIsi = ek.is ?? null;
  $("bildirim").classList.add("acik");
  clearTimeout(bildirimSaati);
  bildirimSaati = setTimeout(bildirimKapat, ek.sure ?? (ek.is ? 6000 : 4500));
}
function bildirimKapat() { bildirimIsi = null; $("bildirim").classList.remove("acik"); }
$("bildirim").lastElementChild.addEventListener("click", () => { const is = bildirimIsi; bildirimKapat(); is?.(); });
const oldu = (yazi) => bildir(yazi, { dugme: "Geri al", is: () => geriAl() });

function uyar(yazi, dugmeYazi, is) {
  const u = $("uyari");
  u.hidden = !yazi;
  if (!yazi) return;
  u.firstElementChild.textContent = yazi;
  u.lastElementChild.hidden = !dugmeYazi;
  u.lastElementChild.textContent = dugmeYazi ?? "";
  u.lastElementChild.onclick = is ?? null;
}
const ekran = (ad) => { govde.dataset.ekran = ad; };
function indirBlob(blob, ad) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = ad; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

/* ---------- Dosya açma ---------- */
function isciAc() {
  isci?.terminate();
  isci = new Worker("isci.js", { type: "module" });
  isci.onmessage = ({ data }) => isciden(data);
  isci.onerror = (e) => isciden({ tur: "hata", mesaj: "Beklemediğim bir sorun çıktı. Sayfayı yenileyip yeniden dene.", ayrinti: e.message });
}

function kapat() {
  if (dikiyor) { isci?.terminate(); isci = null; dikiyor.hedef = null; dikisBitti(); }
  oynatici.kapat();
  d = null; geri = []; ileri = []; seciliSatir = null;
  kumas.sifirla();
}

function dosyaAc(dosya, { ornek = false, iz = null } = {}) {
  if (dikiyor && !confirm("Video hâlâ hazırlanıyor. Yarıda bırakıp yeni dosyayı açayım mı?")) return;
  kapat();
  const eski = ornek ? null : depo.isOku(dosya);
  d = { dosya, ornek, ayar: eski?.ayar ?? (ornek ? null : depo.ayarOku()) ?? { ...VARSAYILAN }, elle: eski?.elle ?? [], iz: iz ?? eski?.iz ?? 0, kaldigi: Boolean(eski?.elle.length) };
  olcumBasla();
}
function olcumBasla() {
  $("olcum-ad").textContent = d.dosya.name;
  $("olcum-oran").value = 0;
  $("olcum-yazi").textContent = "Ses dinleniyor";
  ekran("olcum");
  isciAc();
  isci.postMessage({ tur: "olc", dosya: d.dosya, iz: d.iz });
}

function isciden(m) {
  if (m.tur === "bilgi" && d) d.bilgi = m.bilgi;
  else if (m.tur === "ilerleme") dikiyor ? dikisIlerle(m) : olcumIlerle(m.oran);
  else if (m.tur === "olculdu" && d) olculdu(m);
  else if (m.tur === "bitti") dikisOldu(m);
  else if (m.tur === "iptal") { bosKalaniSil(dikiyor?.hedef); dikisBitti(); }
  else if (m.tur === "hata") {
    if (m.ayrinti) console.warn(m.ayrinti);
    if (dikiyor) { bosKalaniSil(dikiyor.hedef); dikisBitti(); sonucYaz(m.mesaj, true); return; }
    kapat(); ekran("bos"); bildir(m.mesaj);
  }
}
function olcumIlerle(oran) {
  $("olcum-oran").value = oran;
  $("olcum-yazi").textContent = `Ses dinleniyor, %${Math.round(oran * 100)}`;
}

function olculdu({ seviye, tepe, eee }) {
  const sirali = Uint8Array.from(tepe).sort();
  Object.assign(d, { seviye, tepe, eeeHam: eee, iz: d.bilgi.iz, sure: d.bilgi.sure, enUst: Math.max(6, sirali[Math.floor(sirali.length * 0.995)] ?? 6) });
  const g = d.bilgi.goruntu;
  d.kare = g?.sabit ? { fps: g.fps, ilk: g.ilk } : null;
  govde.classList.toggle("sesli", !g);
  $("ekran").style.setProperty("--oran", g ? `${g.en} / ${g.boy}` : "auto");
  $("ekran-yok").hidden = Boolean(g);
  $("ekran").classList.toggle("hdr", Boolean(g?.hdr));
  $("ekran-yok").textContent = g ? "" : "Ses kaydı";
  $("indir-yazi").textContent = g ? "MP4 indir" : "M4A indir";
  $("kalite").hidden = !g;
  $("v-xml").hidden = !g;
  $("sonuc").hidden = true;
  izleriYaz();
  elleKapat();
  $("elle-bas").value = $("elle-son").value = "";
  document.querySelector('[name="gorunum"][value="kesik"]').checked = true;
  document.title = `${d.dosya.name} · SessizKes`;
  ekran("tezgah");
  scrollTo(0, 0);
  oynatici.yukle(d.dosya);
  kumas.imlecKoy(0);
  hesapla();
  // Önce asıl boyunu göster, sonra kesikleri kapat: ne olduğu gözle görülsün
  kumas.gorunum(false, true);
  setTimeout(() => { if (d) kumas.gorunum(kesikMi()); }, 650);
  if (d.ornek) uyar("Örnek video. Çizim de ses de kodla üretildi, burada yaptıkların saklanmaz.", "Örneği kapat", () => { kapat(); bosaDon(); });
  else if (d.kaldigi) uyar("Bu dosyada daha önce elle yaptığın kesimler duruyor.", "Onları sil, baştan başla", () => { yap(() => { d.elle = []; }); uyar(null); });
  else durumUyarisi();
}
function bosaDon() { uyar(null); ekran("bos"); govde.classList.remove("sesli"); document.title = "SessizKes"; }

function izleriYaz() {
  const s = d.bilgi.sesler;
  $("iz-satir").hidden = s.length < 2;
  $("iz").replaceChildren(...s.map((x, i) => { const o = new Option(x.ad || `${i + 1}. ses`, i, false, i === d.iz); o.disabled = !x.cozulur; return o; }));
}
$("iz").addEventListener("change", (e) => { d.iz = Number(e.target.value); d.elle = []; geri = []; ileri = []; sakla(); oynatici.kapat(); olcumBasla(); });

/* ---------- Hesap ve çizim ---------- */
const kesikMi = () => document.querySelector('[name="gorunum"]:checked').value === "kesik";

function hesapla() {
  const s = sessizlikler(d.seviye, d.ayar, d.sure);
  d.durum = s.durum;
  d.oto = s.kesim;
  d.kesim = uygula(d.oto, d.elle, d.sure);
  d.parca = parcalar(d.kesim, d.sure, d.kare);
  d.satir = satirlar(d.oto, d.kesim);
  const degen = ([a, b]) => d.kesim.some(([x, y]) => x < b - 0.02 && y > a + 0.02), kalsin = ([a, b]) => d.elle.some((e) => e.tur === "koru" && e.bas <= a + 0.05 && e.son >= b - 0.05);
  d.eee = s.esik ? eeeSec(d.eeeHam, konusma(d.seviye, s.esik)).filter((e) => !degen(e) && !kalsin(e)) : [];
  let t = 0;
  d.kesik = [];
  for (const [a, b] of d.parca) { if (a > t) d.kesik.push([t, a]); t = b; }
  if (d.sure > t) d.kesik.push([t, d.sure]);
  if (seciliSatir) seciliSatir = d.satir.find((x) => x.bas < seciliSatir.son && x.son > seciliSatir.bas) ?? null;
  goster();
}

function goster() {
  const kalan = toplam(d.parca), adet = d.satir.filter((s) => s.kes).length, bos = !d.parca.length;
  $("e-once").textContent = saat(d.sure, 0);
  $("e-sonra").textContent = saat(kalan, 0);
  $("e-alt").textContent = bos ? "Hepsi kesildi, geriye bir şey kalmadı" : adet ? `${farkYaz(d.sure, kalan)} kısaldı, ${adet} kesim` : "Bu ayarla kesecek yer çıkmadı";
  for (const [k, birim] of [["enAz", " sn"], ["pay", " sn"], ["hassas", ""]]) {
    const g = $(`a-${k}`), v = d.ayar[k];
    if (Number(g.value) !== v) g.value = v;
    g.style.setProperty("--dolu", `${((Math.min(g.max, v) - g.min) / (g.max - g.min)) * 100}%`);
    $(`o-${k}`).textContent = k === "hassas" ? (v ? `${v > 0 ? "+" : "−"}${Math.abs(v)} dB` : "orta") : sayi(v) + birim;
  }
  for (const r of document.querySelectorAll('[name="hazir"]')) r.checked = HAZIR[r.value].enAz === d.ayar.enAz && HAZIR[r.value].pay === d.ayar.pay && !d.ayar.hassas;
  $("geri").disabled = !geri.length; $("ileri").disabled = !ileri.length;
  $("indir").disabled = bos || Boolean(dikiyor);
  for (const id of ["v-xml", "v-bat", "kopyala"]) $(id).disabled = bos;
  $("v-csv").disabled = !d.satir.length;

  kumas.secili = seciliSatir;
  kumas.veri(d);
  oynatici.plan(d.parca, kesikMi());
  const kaldi = d.satir.length - adet;
  $("liste-ozet").textContent = [adet && `${adet} kesim`, kaldi && `${kaldi} sessizlik kaldı`].filter(Boolean).join(", ");
  liste.ciz(d.satir, seciliSatir, d.durum === "tamam" ? "Bu ayarla kesecek sessizlik yok. “Sıkı”yı dene ya da makasla kendin kes." : "Kendiliğinden bulunan sessizlik yok. Makasla kendin kesebilirsin.");
  $("eee").hidden = !d.eee.length;
  $("eee").firstElementChild.textContent = `${d.eee.length} yerde “eee” olabilir. Kumaştaki sarı iğnelere dokunup dinle, yanılabilirim.`;
  boylariYaz(kalan);
  komutYaz();
  zamanYaz(oynatici.zaman);
}
function durumUyarisi() {
  uyar({ duz: "Arka plan neredeyse konuşma kadar gür, sessizliği ayırt edemedim. Yanlış yer kesmemek için hiçbir şeye dokunmadım.", sessiz: "Bu kayıtta ses yok denecek kadar kısık." }[d.durum] ?? null);
}
function boylariYaz(kalan) {
  const g = d.bilgi.goruntu;
  if (!g) return;
  const ses = d.bilgi.sesler.length * 190e3;
  $("k-asil").textContent = `en çok ${boyutYaz((hedefHiz(g, "asil") + ses) * kalan / 8)}`;
  $("k-kucuk").textContent = `en çok ${boyutYaz((hedefHiz(g, "kucuk") + ses) * kalan / 8)}`;
}

let bekleyenHesap = 0;
const sonraHesapla = () => { bekleyenHesap ||= requestAnimationFrame(() => { bekleyenHesap = 0; if (d) hesapla(); }); };
const kopya = () => JSON.stringify({ ayar: d.ayar, elle: d.elle });
function sakla() { if (d && !d.ornek) { depo.ayarYaz(d.ayar); depo.isYaz(d.dosya, d); } }
/** Geri alınabilen her değişiklik buradan geçer. */
function yap(is) {
  const once = kopya();
  is();
  if (kopya() === once) return;
  geri.push(once); ileri = [];
  if (geri.length > 200) geri.shift();
  sonucuKaldir(); hesapla(); sakla();
}
function donus(nereden, nereye) {
  if (!d || !nereden.length) return;
  nereye.push(kopya());
  Object.assign(d, JSON.parse(nereden.pop()));
  sonucuKaldir(); hesapla(); sakla();
}
const geriAl = () => donus(geri, ileri), yinele = () => donus(ileri, geri);
function sonucuKaldir() { if (!dikiyor) $("sonuc").hidden = true; }

/* ---------- Önizleme ---------- */
const oynatici = new Oynatici($("v1"), $("v2"), {
  an: (t) => { if (d) { kumas.imlecKoy(t, oynatici.caliyor); zamanYaz(t); } },
  durum: (c) => { $("oynat").setAttribute("aria-label", c ? "Durdur" : "Oynat"); $("oynat").querySelector("use").setAttribute("href", c ? "#i-dur" : "#i-oynat"); },
  sorun: () => { if (!d) return; $("ekran-yok").hidden = false; $("ekran-yok").textContent = "Tarayıcı bu dosyayı oynatamıyor. Kesimler yine de bulundu, indirebilir ya da listeyi alabilirsin."; },
});
function zamanYaz(t) {
  if (!d?.parca) return;
  const kesik = kesikMi(), top = kesik ? toplam(d.parca) : d.sure, simdi = Math.min(top, kesik ? yeniZaman(d.parca, t) : t);
  const k = document.createElement("small");
  k.textContent = ` / ${saat(top)}`;
  $("zaman").replaceChildren(saat(simdi), k);
}
$("oynat").addEventListener("click", () => (oynatici.caliyor ? oynatici.dur() : oynatici.oynat()));
for (const r of document.querySelectorAll('[name="gorunum"]')) r.addEventListener("change", () => { if (!d) return; oynatici.dur(); oynatici.plan(d.parca, kesikMi()); kumas.gorunum(kesikMi()); zamanYaz(oynatici.zaman); });

/* ---------- Çizelge ve liste ---------- */
const kumas = new Kumas($("kumas"), $("genel"), {
  git: (t) => { oynatici.git(t); if (seciliSatir) sec(null); },
  sec: (s) => { sec(s, false); const i = d.satir.findIndex((x) => x.bas === s.bas); if (i >= 0) liste.goster(i); },
  eeeSec: (i) => { const e = d.eee[i]; oynatici.git(Math.max(0, e[0] - 0.8)); oynatici.oynat(kesikMi() ? { kesik: yeniZaman(d.parca, e[1]) + 0.6 } : { asil: e[1] + 0.6 }); eeeSor(e); },
  kenar: (eski, yeni) => degistir(eski, yeni),
  elleKes: (bas, son) => { yap(() => d.elle.push({ tur: "kes", bas, son })); oldu(`${sayi(son - bas, 1)} sn kesildi`); },
});
const liste = new Liste($("liste"), {
  sure: () => d.sure,
  sec: (s) => { sec(s); if (s) { oynatici.git(s.bas); kumas.goster(s.bas, s.son); } },
  dinle: (s) => { sec(s); kumas.goster(s.bas, s.son); oynatici.dinle(s.bas, s.son); },
  karar: (s) => { yap(() => d.elle.push({ tur: s.kes ? "koru" : "kes", bas: s.bas, son: s.son })); oldu(s.kes ? "Bu sessizlik kalacak" : "Kesildi"); },
  duzenle: (s, yeni) => { degistir(s, yeni); oldu("Kesim değişti"); },
});
function sec(s, tazele = true) {
  seciliSatir = s; kumas.secili = s && { ...s }; kumas.iste();
  if (tazele || s) goster();
}
function degistir(eski, yeni) {
  seciliSatir = { ...eski, ...yeni };
  yap(() => { d.elle.push({ tur: "koru", bas: eski.bas, son: eski.son }, { tur: "kes", bas: yeni.bas, son: yeni.son }); });
}
const eeeSor = ([bas, son]) => bildir(`${saat(bas)} “eee” mi? Dinle.`, { dugme: "Kes", sure: 9000, is: () => { yap(() => d.elle.push({ tur: "kes", bas, son })); oldu("Kesildi"); } });
$("eee").lastElementChild.addEventListener("click", () => { const n = d.eee.length; yap(() => { for (const [bas, son] of d.eee) d.elle.push({ tur: "kes", bas, son }); }); oldu(`${n} yer kesildi`); });

$("yakin").addEventListener("click", () => kumas.yakinlas(1.8));
$("uzak").addEventListener("click", () => kumas.yakinlas(1 / 1.8));
$("tumu").addEventListener("click", () => kumas.tumu());
$("geri").addEventListener("click", geriAl);
$("ileri").addEventListener("click", yinele);

function elleKapat() { $("elle").setAttribute("aria-expanded", "false"); $("elle-form").hidden = true; $("elle-hata").textContent = ""; kumas.kesModu = false; $("kumas").classList.remove("kes"); }
$("elle").addEventListener("click", () => {
  if (!$("elle-form").hidden) return elleKapat();
  $("elle").setAttribute("aria-expanded", "true");
  $("elle-form").hidden = false; kumas.kesModu = true; $("kumas").classList.add("kes");
  const t = Math.min(oynatici.zaman, Math.max(0, d.sure - 1));
  $("elle-bas").value = saat(t, 2); $("elle-son").value = saat(Math.min(d.sure, t + 1), 2);
});
$("elle-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const r = aralikOku($("elle-bas").value, $("elle-son").value, d.sure);
  $("elle-hata").textContent = r.hata ?? "";
  if (r.hata) return $(r.alan ? "elle-son" : "elle-bas").focus();
  yap(() => d.elle.push({ tur: "kes", bas: r.bas, son: r.son }));
  oldu(`${sayi(r.son - r.bas, 1)} sn kesildi`);
});

/* ---------- Ayarlar ---------- */
for (const k of ["enAz", "pay", "hassas"]) {
  const g = $(`a-${k}`);
  let once = null;
  g.addEventListener("input", () => { once ??= kopya(); d.ayar = { ...d.ayar, [k]: Number(g.value) }; sonucuKaldir(); sonraHesapla(); });
  g.addEventListener("change", () => { if (once && once !== kopya()) { geri.push(once); ileri = []; } once = null; hesapla(); sakla(); });
}
for (const r of document.querySelectorAll('[name="hazir"]')) r.addEventListener("change", () => yap(() => { d.ayar = { ...HAZIR[r.value], hassas: 0 }; }));

/* ---------- Dikip indirme ---------- */
const sonucYaz = (yazi, kotu = false) => { $("sonuc").textContent = yazi; $("sonuc").classList.toggle("kotu", kotu); $("sonuc").hidden = false; };

async function indir() {
  const goruntu = Boolean(d.bilgi.goruntu), ad = (d.ornek ? "ORNEK-" : "") + yeniAd(d.dosya.name, goruntu ? ".mp4" : ".m4a");
  let hedef = null;
  // Doğrudan diske yazılırsa saatlik video da belleği doldurmaz
  if (window.showSaveFilePicker) {
    try {
      hedef = await showSaveFilePicker({ suggestedName: ad, types: [goruntu ? { description: "MP4 video", accept: { "video/mp4": [".mp4"] } } : { description: "M4A ses", accept: { "audio/mp4": [".m4a"] } }] });
      if (await ayniDosyaMi(hedef)) return sonucYaz("Asıl videonun üstüne yazmam. Başka bir ad seç.", true);
    } catch (h) { if (h.name === "AbortError") return; hedef = null; }
  }
  if (!d) return;
  oynatici.dur();
  dikiyor = { ad: hedef?.name ?? ad, hedef };
  $("sonuc").hidden = true; $("is").hidden = false; $("indir").disabled = true;
  $("is-oran").value = 0; $("is-yazi").textContent = "Hazırlanıyor";
  isci.postMessage({ tur: "dik", dosya: d.dosya, parca: d.parca, kalite: document.querySelector('[name="kalite"]:checked').value, hedef });
}
/** Seçilen yer asıl dosyanın kendisiyse üstüne yazmak onu yok eder. */
async function ayniDosyaMi(hedef) {
  try { const f = await hedef.getFile(); return f.size > 0 && f.name === d.dosya.name && f.size === d.dosya.size && f.lastModified === d.dosya.lastModified; } catch { return false; }
}
/** Kaydetme penceresi seçilen yerde boş bir dosya açar. Vazgeçilirse o kalmasın; dolu dosyaya dokunulmaz. */
async function bosKalaniSil(hedef) { try { if (hedef && !(await hedef.getFile()).size) await hedef.remove(); } catch { /* silinemiyorsa kalsın */ } }
function dikisIlerle({ oran, hiz }) {
  const kalan = hiz > 0 ? (1 - oran) * toplam(d.parca) / hiz : 0;
  $("is-oran").value = oran;
  $("is-yazi").textContent = `%${Math.floor(oran * 100)}${oran > 0.04 && kalan > 1 ? `, ${sureYaz(Math.ceil(kalan)).replace(/,\d/, "")} kaldı` : ""}`;
}
function dikisBitti() { dikiyor = null; $("is").hidden = true; $("is-iptal").disabled = false; if (d?.parca) $("indir").disabled = !d.parca.length; }
function dikisOldu({ blob, boyut, sure, gecen }) {
  const { ad } = dikiyor;
  dikisBitti();
  if (blob) indirBlob(blob, ad);
  sonucYaz(`${ad} hazır: ${sureYaz(sure)}, ${boyutYaz(boyut)}. ${sureYaz(gecen)} sürdü.`);
}
$("indir").addEventListener("click", indir);
$("is-iptal").addEventListener("click", () => { $("is-iptal").disabled = true; $("is-yazi").textContent = "Durduruluyor"; isci.postMessage({ tur: "iptal" }); });
addEventListener("beforeunload", (e) => { if (dikiyor) e.preventDefault(); });

/* ---------- Başka programlar ---------- */
const bilgiFf = () => ({ goruntu: Boolean(d.bilgi.goruntu), sesler: d.bilgi.sesler.length });
function komutYaz() {
  const komut = d.parca.length ? ffmpegKomutu(d.dosya.name, d.parca, bilgiFf()) : "", sigar = komut.length <= KOMUT_SINIRI;
  $("komut-kutu").hidden = !sigar;
  $("komut").value = sigar ? komut : "";
  $("komut-not").textContent = sigar ? "Komutu videonun olduğu klasörde çalıştır. .bat dosyasını videonun yanına koyup çift tıklaman da yeter." : `${d.parca.length} parça komut satırına sığmıyor. .bat dosyasını videonun yanına koyup çift tıkla.`;
}
const adla = (uzanti) => (d.ornek ? "ORNEK-" : "") + yeniAd(d.dosya.name, uzanti).replace("-kesilmis", "-kesimler");
$("v-csv").addEventListener("click", () => indirBlob(new Blob([csv(d.satir, d.parca)], { type: "text/csv" }), adla(".csv")));
$("v-bat").addEventListener("click", () => indirBlob(new Blob([ffmpegBat(d.dosya.name, d.parca, bilgiFf())], { type: "application/octet-stream" }), adla(".bat")));
$("v-xml").addEventListener("click", () => {
  const g = d.bilgi.goruntu, s = d.bilgi.sesler[0];
  indirBlob(new Blob([xml(d.dosya.name, d.parca, { fps: g.fps, ilk: g.ilk, en: g.en, boy: g.boy, sesler: d.bilgi.sesler.length, kanal: s.kanal, hiz: s.hiz, sure: d.sure })], { type: "application/xml" }), adla(".xml"));
  bildir("Program videoyu sorarsa asıl dosyanı göster");
});
$("kopyala").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText($("komut").value); bildir("Komut kopyalandı"); } catch { $("komut").select(); bildir("Kopyalayamadım, seçili metni Ctrl+C ile al"); }
});

/* ---------- Dosya seçme ve bırakma ---------- */
$("sec").addEventListener("click", () => $("girdi").click());
$("ac").addEventListener("click", () => $("girdi").click());
$("girdi").addEventListener("change", (e) => { const f = [...e.target.files]; e.target.value = ""; if (f.length) dosyaAc(f[0]); });
$("olcum-iptal").addEventListener("click", () => { isci?.terminate(); isci = null; kapat(); bosaDon(); });
$("ornek").addEventListener("click", async () => {
  $("ornek").disabled = true;
  try {
    const y = await fetch("ornek.mp4");
    if (!y.ok) throw new Error(y.status);
    dosyaAc(new File([await y.blob()], "kopan-dugme.mp4", { type: "video/mp4", lastModified: 0 }), { ornek: true });
  } catch { bildir("Örneği açamadım. baslat.bat penceresi kapandıysa yeniden aç."); }
  $("ornek").disabled = false;
});
let ustte = 0;
const dosyali = (e) => e.dataTransfer?.types.includes("Files");
addEventListener("dragenter", (e) => { if (dosyali(e)) { ustte++; $("birak").classList.add("acik"); $("cep").classList.add("uzerinde"); } });
addEventListener("dragleave", (e) => { if (dosyali(e) && --ustte <= 0) { ustte = 0; $("birak").classList.remove("acik"); $("cep").classList.remove("uzerinde"); } });
addEventListener("dragover", (e) => { if (dosyali(e)) e.preventDefault(); });
addEventListener("drop", (e) => {
  if (!dosyali(e)) return;
  e.preventDefault();
  ustte = 0; $("birak").classList.remove("acik"); $("cep").classList.remove("uzerinde");
  const f = [...e.dataTransfer.files];
  if (!f.length) return;
  dosyaAc(f[0]);
  if (f.length > 1) bildir(`Tek seferde bir dosya. ${f[0].name} açıldı.`);
});

/* ---------- Klavye ---------- */
addEventListener("keydown", (e) => {
  if (!d?.parca || govde.dataset.ekran !== "tezgah" || e.altKey) return;
  const yazida = e.target.matches("input:not([type]), textarea, select"), tus = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && !yazida && (tus === "z" || tus === "y")) { e.preventDefault(); return tus === "y" || e.shiftKey ? yinele() : geriAl(); }
  if (e.ctrlKey || e.metaKey || yazida) return;
  if (e.target.matches('input[type="range"], input[type="radio"]') && /^arrow/.test(tus)) return;
  if (tus === " " && !e.target.closest("button")) { e.preventDefault(); oynatici.caliyor ? oynatici.dur() : oynatici.oynat(); }
  else if (tus === "arrowleft" || tus === "arrowright") { e.preventDefault(); const y = tus === "arrowright" ? 2 : -2; git(y); }
  else if ((tus === "delete" || tus === "backspace") && seciliSatir) { e.preventDefault(); const s = seciliSatir; yap(() => d.elle.push({ tur: s.kes ? "koru" : "kes", bas: s.bas, son: s.son })); oldu(s.kes ? "Bu sessizlik kalacak" : "Kesildi"); }
  else if (tus === "escape") { if (!$("elle-form").hidden) elleKapat(); else sec(null); }
});
/** Görünen süreye göre sarar: kesilmiş hâlde kesikler sayılmaz. */
function git(y) {
  if (!kesikMi()) return oynatici.git(Math.min(d.sure - 0.05, oynatici.zaman + y));
  let t = Math.max(0, yeniZaman(d.parca, oynatici.zaman) + y);
  for (const [a, b] of d.parca) { if (t < b - a) return oynatici.git(a + t); t -= b - a; }
}

if (!("VideoEncoder" in window) || !("AudioDecoder" in window)) bildir("Bu tarayıcı videoyu işleyemez. Güncel Chrome ya da Edge ile aç.");
for (const f of document.querySelectorAll("#hdr feComponentTransfer > *")) f.setAttribute("tableValues", tablo(33).map((v) => v.toFixed(4)).join(" "));
govde.dataset.hazir = "1";
