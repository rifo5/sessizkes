// Sesi 10 milisaniyelik karelere böler. Her kare için iki sayı tutar:
//   seviye: konuşmayı ayırmak için gürlük (dB, 100 Hz altındaki uğultu süzülür)
//   tepe:   dalgayı çizmek için en yüksek değer (0-255)
export const KARE = 0.01;
export const DIP = -90;

export class Olcer {
  constructor(hiz) {
    this.hiz = hiz;
    this.konum = 0;                 // şimdiye dek işlenen örnek
    this.toplam = 0; this.sayi = 0; this.enUst = 0;
    this.sinir = Math.round(hiz * KARE);
    this.seviye = []; this.tepe = [];
    // İkinci derece Butterworth yüksek geçiren süzgeç
    const w = 2 * Math.PI * 100 / hiz, c = Math.cos(w), a = Math.sin(w) / Math.SQRT2, a0 = 1 + a;
    this.k = [(1 + c) / 2 / a0, -(1 + c) / a0, (1 + c) / 2 / a0, -2 * c / a0, (1 - a) / a0];
    this.z1 = 0; this.z2 = 0;
  }

  /** Tek kanallı örnekleri işler. */
  ekle(x) {
    const [b0, b1, b2, a1, a2] = this.k;
    let { z1, z2, toplam, sayi, enUst, konum, sinir } = this;
    for (let i = 0; i < x.length; i++) {
      const v = x[i], y = b0 * v + z1;
      z1 = b1 * v - a1 * y + z2;
      z2 = b2 * v - a2 * y;
      toplam += y * y; sayi++;
      const m = v < 0 ? -v : v;
      if (m > enUst) enUst = m;
      if (++konum >= sinir) {
        this.seviye.push(Math.max(DIP, 10 * Math.log10(toplam / sayi + 1e-12)));
        this.tepe.push(Math.min(255, Math.round(enUst * 255)));
        toplam = 0; sayi = 0; enUst = 0;
        sinir = Math.round((this.seviye.length + 1) * this.hiz * KARE);
      }
    }
    Object.assign(this, { z1, z2, toplam, sayi, enUst, konum, sinir });
  }

  /** Sesin başlamadığı ya da koptuğu yerleri sessizlikle doldurur. */
  bosluk(n) {
    for (const bos = new Float32Array(Math.min(n, 48000)); n > 0; n -= bos.length) this.ekle(n < bos.length ? bos.subarray(0, n) : bos);
  }

  bitir() {
    if (this.sayi) { this.seviye.push(Math.max(DIP, 10 * Math.log10(this.toplam / this.sayi + 1e-12))); this.tepe.push(Math.min(255, Math.round(this.enUst * 255))); }
    return { seviye: Float32Array.from(this.seviye), tepe: Uint8Array.from(this.tepe) };
  }
}

/** Örnekleri zaman damgasına göre yerine koyar: geç başlayan ya da arada kopan ses kaymaz. */
export function yerlestir(olcer, zaman, x) {
  const olmali = Math.round(zaman * olcer.hiz), fark = olmali - olcer.konum, pay = olcer.hiz * 0.003;
  if (fark > pay) olcer.bosluk(fark);
  olcer.ekle(fark < -pay ? x.subarray(Math.min(x.length, -fark)) : x);
}
