// "Eee", "ııı", "mmm" şüphelilerini bulur. Konuşurken ağız durmadan şekil değiştirir,
// "eee" derken ise ses üçte bir saniyeden uzun süre aynı kalır. Aranan şey bu durağanlık.
// Yanılabilir, o yüzden kendiliğinden kesmez, yalnızca gösterir.
import { KARE, DIP } from "./seviye.js";

const N = 256, BANT = 16, ADIM_SN = 0.01;
const EN_AZ = 0.32, EN_COK = 3;      // saniye
const SAPMA = 3.2, GURLUK = 7;       // ses renginin ve gürlüğün oynayabileceği en çok dB
const PERIYOT = 0.55;                // 1: tam düzenli (ünlü), 0: gürültü

const COS = Float32Array.from({ length: N / 2 }, (_, i) => Math.cos(2 * Math.PI * i / N));
const SIN = Float32Array.from({ length: N / 2 }, (_, i) => Math.sin(2 * Math.PI * i / N));
const PENCERE = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1)));

function fft(re, im) {
  for (let i = 1, j = 0; i < N; i++) {
    let b = N >> 1;
    for (; j & b; b >>= 1) j ^= b;
    j ^= b;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let boy = 2; boy <= N; boy <<= 1) {
    const yari = boy >> 1, adim = N / boy;
    for (let i = 0; i < N; i += boy) for (let k = 0; k < yari; k++) {
      const c = COS[k * adim], s = SIN[k * adim], a = i + k, b = a + yari;
      const x = re[b] * c + im[b] * s, y = im[b] * c - re[b] * s;
      re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
    }
  }
}

/** Sesin perdesi ne kadar düzenli: 70-350 Hz arasında en iyi öz ilinti. */
function duzen(x, hiz) {
  let enIyi = 0;
  for (let g = Math.floor(hiz / 350); g <= Math.ceil(hiz / 70); g++) {
    let t = 0, a = 0, b = 0;
    for (let i = 0; i + g < x.length; i++) { t += x[i] * x[i + g]; a += x[i] * x[i]; b += x[i + g] * x[i + g]; }
    enIyi = Math.max(enIyi, t / Math.sqrt(a * b + 1e-12));
  }
  return enIyi;
}

export class EeeBulucu {
  constructor(hiz) {
    this.kat = Math.max(1, Math.round(hiz / 8000));
    this.hiz = hiz / this.kat;
    this.girisHiz = hiz;
    this.adim = Math.round(this.hiz * ADIM_SN);
    this.adaylar = [];
    this.kenar = Array.from({ length: BANT + 1 }, (_, i) => {
      const mel = (f) => 2595 * Math.log10(1 + f / 700), ust = mel(Math.min(3800, this.hiz / 2 - 50)), alt = mel(150);
      return Math.max(1, Math.round(700 * (10 ** ((alt + (ust - alt) * i / BANT) / 2595) - 1) / this.hiz * N));
    });
    for (let i = 1; i <= BANT; i++) this.kenar[i] = Math.max(this.kenar[i], this.kenar[i - 1] + 1);
    this.sifirla(0);
  }

  sifirla(zaman) {
    this.kapat?.();
    Object.assign(this, { bas: zaman, giren: 0, tampon: new Float32Array(N), dolu: 0, cikan: 0, artik: 0, artikSay: 0, kosu: null });
  }

  /** Tek kanallı örnekler ve başladıkları saniye. */
  ekle(x, zaman) {
    if (Math.abs(zaman - (this.bas + this.giren / this.girisHiz)) > 0.05) this.sifirla(zaman);
    this.giren += x.length;
    for (let i = 0; i < x.length; i++) {
      this.artik += x[i];
      if (++this.artikSay < this.kat) continue;
      this.tampon[this.dolu++] = this.artik / this.kat;
      this.artik = 0; this.artikSay = 0;
      if (this.dolu === N) {
        this.kareyiIsle();
        this.tampon.copyWithin(0, this.adim);
        this.dolu = N - this.adim;
        this.cikan += this.adim;
      }
    }
  }

  kareyiIsle() {
    const re = new Float32Array(N), im = new Float32Array(N);
    let guc = 0;
    for (let i = 0; i < N; i++) { guc += this.tampon[i] ** 2; re[i] = this.tampon[i] * PENCERE[i]; }
    const db = 10 * Math.log10(guc / N + 1e-12), t = this.bas + (this.cikan + N / 2) / this.hiz;
    if (db < DIP + 35) return this.kapat();
    fft(re, im);
    const renk = new Float32Array(BANT);
    let ort = 0;
    for (let b = 0; b < BANT; b++) {
      let g = 0;
      for (let k = this.kenar[b]; k < this.kenar[b + 1]; k++) g += re[k] ** 2 + im[k] ** 2;
      // En gür bandın 35 dB altı duyulmaz, oradaki oynama sayılmasın
      ort = Math.max(ort, renk[b] = g / (this.kenar[b + 1] - this.kenar[b]));
    }
    for (let b = 0; b < BANT; b++) renk[b] = 10 * Math.log10(renk[b] / (ort + 1e-12) + 10 ** -3.5);
    const k = this.kosu;
    if (k) {
      let d = 0;
      for (let b = 0; b < BANT; b++) d += (renk[b] - k.renk[b]) ** 2;
      if (Math.sqrt(d / BANT) < SAPMA && Math.abs(db - k.db) < GURLUK) {
        const w = 1 / Math.min(25, ++k.n);
        for (let b = 0; b < BANT; b++) k.renk[b] += (renk[b] - k.renk[b]) * w;
        k.db += (db - k.db) * w;
        k.son = t;
        if (k.n % 5 === 0) k.duzen.push(duzen(this.tampon, this.hiz));
        return;
      }
      this.kapat();
    }
    this.kosu = { bas: t, son: t, n: 1, renk, db, duzen: [] };
  }

  kapat() {
    const k = this.kosu;
    this.kosu = null;
    if (!k || k.son - k.bas < EN_AZ || k.son - k.bas > EN_COK) return;
    const d = k.duzen.sort((a, b) => a - b)[Math.floor(k.duzen.length / 2)] ?? 0;
    if (d > PERIYOT) this.adaylar.push([k.bas, k.son]);
  }

  bitir() { this.kapat(); return this.adaylar; }
}

/**
 * Kelime içinde uzayan ünlüyü eler: "eee"nin en az bir yanında duraksama olur.
 * Kesilecek aralığı, konuşmanın bittiği ya da başladığı yere kadar genişletir.
 */
export function eeeSec(adaylar, maske, bosluk = 0.12) {
  const n = maske.length, en = Math.round(bosluk / KARE), sonuc = [];
  for (const [a, b] of adaylar) {
    let x = Math.max(0, Math.round(a / KARE)), y = Math.min(n, Math.round(b / KARE));
    // Konuşma maskesinde bu sesin bulunduğu adanın kıyılarına bak
    const kiyi = Math.round(0.15 / KARE);
    let sol = x, sag = y;
    while (sol > 0 && x - sol < kiyi && maske[sol - 1]) sol--;
    while (sag < n && sag - y < kiyi && maske[sag]) sag++;
    const bos = (p, q) => { if (p < 0 || q > n) return true; for (let i = p; i < q; i++) if (maske[i]) return false; return true; };
    const solBos = bos(sol - en, sol), sagBos = bos(sag, sag + en);
    if (!solBos && !sagBos) continue;
    if (solBos) x = sol;
    if (sagBos) y = sag;
    sonuc.push([x * KARE, y * KARE]);
  }
  return sonuc;
}
