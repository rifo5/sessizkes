// Sessizliği bulur. Sabit bir eşik işe yaramaz, her odanın uğultusu başka:
// eşik kaydın kendi gürültüsünden hesaplanır ve kayıt boyunca onu izler.
import { DIP, KARE } from "./seviye.js";

const BLOK = 500;                 // gürültü tabanı 5 saniyelik parçalarda ölçülür
const KOMSU = 4, EN_DAR = 3;      // iki yandaki dörder parçaya da bakılır, uçlarda en az üçüne
const TIK = 7;                    // 70 ms'den kısa ses (fare, klavye) konuşma sayılmaz
const EN_DERIN = 31;              // gür konuşmanın bu kadar altı her zaman sessizdir (dB)
const YUKSEKLIK = [0.15, 3.5, 8]; // eşiğin gürültüden yüksekliği: aralığın oranı, en az, en çok (dB)
const EN_KISA_KESIM = 0.1;

/** Hazır ayarlar: kaç saniyeden uzun sessizlik kesilsin, konuşmanın iki yanında ne kadar kalsın. */
export const HAZIR = {
  rahat: { enAz: 1.2, pay: 0.25 },
  dengeli: { enAz: 0.7, pay: 0.15 },
  siki: { enAz: 0.4, pay: 0.08 },
};
export const SINIR = { enAz: [0.2, 5], pay: [0, 0.6], hassas: [-12, 12] };

function yuzdelik(dizi, oran) {
  if (!dizi.length) return NaN;
  const s = Float32Array.from(dizi).sort();
  return s[Math.min(s.length - 1, Math.floor(oran * s.length))];
}

/** Pahalı hesabı diziyle birlikte saklar: süre ayarı kaydırılırken saatlik kayıt baştan taranmasın. */
const birKez = (is) => { const eski = new WeakMap(); return (dizi, ...ek) => { if (!eski.has(dizi)) eski.set(dizi, is(dizi, ...ek)); return eski.get(dizi); }; };

/** Kaydın gürlüğü ve 5 saniyelik parçaların gürültü tabanı. */
const tabanBul = birKez((seviye) => {
  const n = seviye.length;
  const sesli = seviye.filter((x) => x > DIP + 8);
  const ust = yuzdelik(sesli, 0.97);
  if (!sesli.length || ust < -65) return { durum: "sessiz", ust: null };

  const blok = [];
  for (let i = 0; i < n; i += BLOK) blok.push([i, Math.min(n, i + BLOK)]);
  if (blok.length > 1 && blok.at(-1)[1] - blok.at(-1)[0] < BLOK / 2) { const son = blok.pop(); blok.at(-1)[1] = son[1]; }
  // Gürültü kapısı olan kayıtta (Discord, OBS) duraksamalar tam sıfırdır, o zaman taban da sıfırdır.
  // Kapı yoksa tam sıfır, mikrofonun kapalı kaldığı yerdir ve gürültü ölçüsünü bozmamalı.
  const sifir = blok.map(([a, b]) => seviye.subarray(a, b).reduce((t, x) => t + (x <= DIP + 8), 0) / (b - a));
  const kapili = sifir.filter((s) => s > 0.1 && s < 0.95).length > blok.length * 0.3;
  const ham = blok.map(([a, b]) => {
    const p = seviye.subarray(a, b);
    return yuzdelik(kapili ? p : p.filter((x) => x > DIP + 8), 0.1);
  });
  const enAz = (a, b) => { const k = ham.slice(Math.max(0, a), b).filter((x) => !Number.isNaN(x)); return k.length ? Math.min(...k) : NaN; };
  // Klima açılınca gürültü basamak gibi yükselir. Önceki ve sonraki 25 saniyeye ayrı ayrı bakıp yüksek olanı
  // almak basamağın yerini bulur. Pencere dosyanın uçlarında da en az 15 saniyedir: kısa bir yerde hiç
  // susulmamışsa konuşmanın kendisi gürültü sanılmasın.
  const m = ham.length;
  const taban = ham.map((_, i) => Math.max(enAz(i - KOMSU, Math.max(i + 1, EN_DAR)), enAz(Math.min(i, m - EN_DAR), i + KOMSU + 1)) || enAz(i - KOMSU, i + KOMSU + 1));
  const bilinen = taban.filter((x) => !Number.isNaN(x));
  const yedek = yuzdelik(bilinen, 0.5);
  for (let i = 0; i < taban.length; i++) if (Number.isNaN(taban[i])) taban[i] = yedek;
  // Baştan sona aynı gürlük: müzik ya da çok gürültülü kayıt
  if (ust - yuzdelik(bilinen, 0.1) < 9) return { durum: "duz", ust };
  return { durum: "tamam", ust, taban, orta: blok.map(([a, b]) => (a + b) / 2) };
});

const esikler = new WeakMap();
/** Kare başına eşik. "durum" ayırt edilemeyen kaydı söyler: "sessiz", "duz" ya da "tamam". */
export function esikBul(seviye, hassas = 0) {
  const { durum, ust, taban, orta } = tabanBul(seviye);
  if (durum !== "tamam") return { durum, ust, esik: null };
  if (esikler.get(seviye)?.hassas === hassas) return { durum, ust, esik: esikler.get(seviye).esik };
  const n = seviye.length, esik = new Float32Array(n);
  for (let i = 0, j = 0; i < n; i++) {
    while (j < orta.length - 2 && i > orta[j + 1]) j++;
    let t = taban[j];
    if (orta.length > 1) t += (taban[j + 1] - taban[j]) * Math.min(1, Math.max(0, (i - orta[j]) / (orta[j + 1] - orta[j])));
    const e = t + Math.min(YUKSEKLIK[2], Math.max(YUKSEKLIK[1], (ust - t) * YUKSEKLIK[0]));
    esik[i] = Math.min(ust - 4, Math.min(ust - 8, Math.max(ust - EN_DERIN, e)) + hassas);
  }
  esikler.set(seviye, { hassas, esik });
  return { durum, ust, esik };
}

/** 1 olan aralıkları [baş, son) olarak verir. */
export function kosular(maske, deger = 1) {
  const sonuc = [];
  for (let i = 0, bas = -1; i <= maske.length; i++) {
    const v = i < maske.length && maske[i] === deger;
    if (v && bas < 0) bas = i;
    else if (!v && bas >= 0) { sonuc.push([bas, i]); bas = -1; }
  }
  return sonuc;
}

/** Kare başına konuşma var mı. */
export const konusma = (seviye, esik) => maskeBul(esik, seviye);
const maskeBul = birKez((esik, seviye) => {
  const n = seviye.length, maske = new Uint8Array(n);
  const guc = new Float32Array(n + 2);
  for (let i = 0; i < n; i++) guc[i + 1] = 10 ** (seviye[i] / 10);
  guc[0] = guc[1]; guc[n + 1] = guc[n];
  for (let i = 0; i < n; i++) maske[i] = 10 * Math.log10((guc[i] + guc[i + 1] + guc[i + 2]) / 3) > esik[i] ? 1 : 0;
  for (const [a, b] of kosular(maske)) if (b - a < TIK) maske.fill(0, a, b);
  return maske;
});

/**
 * Kesilecek aralıkları saniye olarak verir: [[baş, son], ...]
 * Sessizliğin konuşmaya değen uçlarında "pay" kadar bırakılır, dosyanın başında ve sonunda bırakılmaz.
 */
export function sessizlikler(seviye, { enAz, pay, hassas = 0 }, sure = seviye.length * KARE) {
  const { durum, ust, esik } = esikBul(seviye, hassas);
  if (!esik) return { durum, ust, esik, kesim: [] };
  const n = seviye.length, kesim = [];
  for (const [a, b] of kosular(konusma(seviye, esik), 0)) {
    if ((b - a) * KARE < enAz - 1e-9) continue;
    const bas = a === 0 ? 0 : a * KARE + pay, son = b === n ? sure : b * KARE - pay;
    if (son - bas >= EN_KISA_KESIM) kesim.push([bas, son]);
  }
  return { durum, ust, esik, kesim };
}
