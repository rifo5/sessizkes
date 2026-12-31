// Kesilmiş hâli, dosya hazırlamadan çalar. İki video öğesi vardır: biri çalarken öteki
// sıradaki parçanın başında bekler, ek yerinde yer değiştirirler. Böylece arada takılma olmaz.
import { yeniZaman } from "./cekirdek/kesim.js";

export class Oynatici {
  /** olay: { an(t), durum(caliyor), sorun() } */
  constructor(v1, v2, olay) {
    Object.assign(this, { v: v1, yedek: v2, olay, parca: [], atla: true, bitis: null, url: null });
    for (const v of [v1, v2]) {
      v.addEventListener("error", () => { if (this.url && v === this.v) olay.sorun(); });
      v.addEventListener("pause", () => { if (v === this.v && !this.gecis) this.dur(); });
      v.addEventListener("ended", () => { if (v === this.v) this.dur(); });
      v.addEventListener("seeked", () => { if (v === this.v) olay.an(this.zaman); });
    }
    // Sekme arkadayken de kesimler atlansın diye requestAnimationFrame yerine zamanlayıcı
    setInterval(() => this.bak(), 15);
  }

  yukle(dosya) {
    this.kapat();
    this.url = URL.createObjectURL(dosya);
    this.v.src = this.url; this.yedek.src = this.url;
  }
  kapat() {
    this.dur();
    if (!this.url) return;
    URL.revokeObjectURL(this.url);
    this.url = null;
    for (const v of [this.v, this.yedek]) { v.removeAttribute("src"); v.load(); }
  }

  get zaman() { return this.v.currentTime; }
  get caliyor() { return this.caliyorMu ?? false; }

  plan(parca, atla) { this.parca = parca; this.atla = atla; if (atla && !this.caliyor) { const t = this.duzelt(this.zaman); if (Math.abs(t - this.zaman) > 0.01) this.git(t); } this.hazirla(); }
  /** Kesilen yere düşen anı, sonraki parçanın başına taşır. */
  duzelt(t) {
    if (!this.atla) return t;
    for (const [a, b] of this.parca) if (t < b - 0.005) return Math.max(a, t);
    return this.parca.length ? this.parca.at(-1)[1] : t;
  }
  sira(t) { return this.parca.findIndex(([, b]) => t < b - 0.005); }

  git(t) {
    this.bitis = null;
    this.v.currentTime = this.duzelt(Math.max(0, t));
    this.hazirla();
    this.olay.an(this.v.currentTime);
  }
  hazirla() {
    if (!this.atla || !this.url) return;
    const sonraki = this.parca[this.sira(this.v.currentTime) + 1];
    if (sonraki && Math.abs(this.yedek.currentTime - sonraki[0]) > 0.002) this.yedek.currentTime = sonraki[0];
  }

  async oynat(bitis = null) {
    if (this.atla && this.parca.length && this.sira(this.zaman) < 0) this.git(0);
    else if (!this.atla && this.v.ended) this.git(0);
    this.bitis = bitis;
    this.caliyorMu = true;
    this.olay.durum(true);
    try { await this.v.play(); } catch { this.dur(); }
  }
  dur() {
    const once = this.caliyor;
    this.caliyorMu = false; this.bitis = null;
    this.v.pause(); this.yedek.pause();
    if (once) this.olay.durum(false);
  }

  /** Ek yerini dinletir: kesimden 1,5 sn önce başlar, 1,5 sn sonra durur. Süreler o anki görünüme göredir. */
  async dinle(bas, son, pay = 1.5) {
    if (this.atla) {
      const y = yeniZaman(this.parca, bas), top = this.parca.reduce((t, [a, b]) => t + b - a, 0);
      let t = Math.max(0, y - pay), k = t;
      for (const [a, b] of this.parca) { if (k < b - a) { t = a + k; break; } k -= b - a; }
      this.git(t);
      return this.oynat({ kesik: Math.min(top - 0.02, y + pay) });
    }
    this.git(Math.max(0, bas - Math.min(pay, 0.7)));
    return this.oynat({ asil: son + Math.min(pay, 0.7) });
  }

  bak() {
    if (!this.caliyor) return;
    const t = this.v.currentTime;
    if (this.bitis?.asil != null && t >= this.bitis.asil) return this.dur();
    if (this.atla && !this.v.seeking) {
      if (this.bitis?.kesik != null && yeniZaman(this.parca, t) >= this.bitis.kesik) return this.dur();
      const i = this.parca.findIndex(([a, b]) => t >= a - 0.05 && t < b - 0.012);
      if (i < 0) {
        const s = this.parca.findIndex(([a]) => a > t - 0.012);
        if (s < 0) return this.dur();
        this.gec(this.parca[s][0]);
      }
    }
    this.olay.an(this.v.currentTime);
  }

  gec(t) {
    const { v, yedek } = this;
    if (yedek.readyState >= 3 && !yedek.seeking && Math.abs(yedek.currentTime - t) < 0.05) {
      this.gecis = true;
      yedek.play().catch(() => {});
      this.v = yedek; this.yedek = v;
      yedek.classList.remove("arka"); v.classList.add("arka");
      v.pause();
      // "pause" olayı gecikmeli gelir, o sırada bizi durdurmasın
      setTimeout(() => { this.gecis = false; }, 0);
      this.hazirla();
    } else if (!v.seeking) { v.currentTime = t; }
  }
}
