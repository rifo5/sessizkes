// Zaman çizelgesi. Ses dalgası kot kumaş, sessizlikler kesilip alınan parçalar, ek yerleri dikiş.
// "m" 0 iken asıl uzunluk, 1 iken kesikler kapanmış hâli çizilir. Arası, parçaların kayma hareketidir.
import { farkYaz, saat, sayi } from "./cekirdek/zaman.js";
import { KARE } from "./cekirdek/seviye.js";

const SERIT = 30;                    // üstteki mezuranın yüksekliği
const ADIMLAR = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200];
const HAREKET = 520;

export class Kumas {
  /** olay: { git(t), sec(satir), eeeSec(i), kenar(eski, yeni), elleKes(bas, son) } */
  constructor(tuval, genel, olay) {
    Object.assign(this, { tuval, genel, olay, d: null, m: 1, olcek: null, kay: 0, imlec: 0, secili: null, kesModu: false, tutulan: null });
    this.c = tuval.getContext("2d"); this.g = genel.getContext("2d");
    new ResizeObserver(() => this.iste()).observe(tuval);
    addEventListener("tema", () => { this.renk = null; this.iste(); });
    document.fonts?.ready.then(() => this.iste());
    this.dinle();
  }

  veri(d) { this.d = d; this.iste(); }
  sifirla() { this.olcek = null; this.kay = 0; this.secili = null; this.tutulan = null; }
  iste() { this.bekleyen ??= requestAnimationFrame(() => { this.bekleyen = null; this.ciz(); }); }

  get en() { return this.tuval.clientWidth || 1; }
  get enAzOlcek() { return this.en / Math.max(0.01, this.d.sure); }
  get px() { return Math.max(this.enAzOlcek, this.olcek ?? 0); }
  get yakin() { return this.px > this.enAzOlcek * 1.001; }

  kesikOnce(t) {
    let s = 0;
    for (const [a, b] of this.d.kesik) { if (a >= t) break; s += Math.min(b, t) - a; }
    return s;
  }
  /** Asıl zamandan ekrandaki x'e ve tersi. */
  x(t) { return (t - this.m * this.kesikOnce(t) - this.kay) * this.px; }
  t(x) {
    const p = x / this.px + this.kay;
    let once = 0;
    for (const [a, b] of this.d.kesik) {
      const pa = a - this.m * once, pb = pa + (b - a) * (1 - this.m);
      if (p < pa) break;
      if (p < pb) return a + (p - pa) / (1 - this.m);
      once += b - a;
    }
    return Math.min(this.d.sure, Math.max(0, p + this.m * once));
  }

  gorunum(kesik, aninda = false) {
    const hedef = kesik ? 1 : 0;
    cancelAnimationFrame(this.hareket);
    if (aninda || matchMedia("(prefers-reduced-motion: reduce)").matches) { this.m = hedef; this.sinirla(); return this.iste(); }
    const bas = this.m, t0 = performance.now(), sabitX = Math.min(this.en, Math.max(0, this.x(this.imlec)));
    const adim = () => {
      const o = Math.min(1, (performance.now() - t0) / HAREKET), y = o < 0.5 ? 4 * o ** 3 : 1 - (-2 * o + 2) ** 3 / 2;
      this.m = bas + (hedef - bas) * y;
      if (this.yakin) { this.kay = this.imlec - this.m * this.kesikOnce(this.imlec) - sabitX / this.px; this.sinirla(); }
      this.ciz();
      if (o < 1) this.hareket = requestAnimationFrame(adim);
    };
    adim();
  }

  sinirla() {
    const son = this.d.sure - this.m * this.kesikOnce(this.d.sure);
    this.kay = Math.max(0, Math.min(this.kay, son - this.en / this.px));
  }
  yakinlas(kat, x = null) {
    x ??= Math.min(this.en, Math.max(0, this.x(this.imlec)));
    const p = x / this.px + this.kay;
    const yeni = Math.min(400, this.px * kat);
    this.olcek = yeni <= this.enAzOlcek * 1.001 ? null : yeni;
    this.kay = p - x / this.px;
    this.sinirla(); this.iste();
  }
  tumu() { this.olcek = null; this.kay = 0; this.iste(); }
  /** Aralığı görünür kılar, gerekirse yakınlaşır. */
  goster(a, b) {
    if ((b - a) * this.px < 14) this.olcek = Math.min(120, 40 / Math.max(0.05, b - a));
    const x = this.x((a + b) / 2);
    if (this.yakin && (x < this.en * 0.12 || x > this.en * 0.88)) this.kay += (x - this.en / 2) / this.px;
    this.sinirla(); this.iste();
  }
  imlecKoy(t, izle) {
    this.imlec = t;
    if (izle && this.yakin && !this.surukle) {
      const x = this.x(t);
      if (x > this.en * 0.9 || x < 0) { this.kay += (x - this.en * 0.15) / this.px; this.sinirla(); }
    }
    this.iste();
  }

  renkler() {
    if (this.renk) return this.renk;
    const s = getComputedStyle(document.documentElement), al = (ad) => s.getPropertyValue(`--${ad}`).trim();
    const r = Object.fromEntries(["kot", "kot-koyu", "iplik", "dikis", "masa", "tebesir", "mezura", "mezura-yazi", "yazi", "kart"].map((k) => [k, al(k)]));
    // Çapraz dokuma. Döşeme ekran pikseline tam oturur, yoksa %125 ölçekte ek yerleri kare kare görünür
    const doku = document.createElement("canvas"), o = devicePixelRatio || 1, n = Math.max(3, Math.round(3 * o));
    doku.width = doku.height = n;
    const d = doku.getContext("2d");
    d.fillStyle = r.kot; d.fillRect(0, 0, n, n);
    d.fillStyle = "rgba(255,255,255,.1)";
    for (let i = 0; i < n; i++) d.fillRect(i, n - 1 - i, Math.max(1, Math.round(o)), 1);
    r.doku = this.c.createPattern(doku, "repeat");
    r.doku.setTransform(new DOMMatrix().scale(1 / o));
    return this.renk = r;
  }
  hazirla(tuval, c) {
    const o = devicePixelRatio || 1, en = tuval.clientWidth, boy = tuval.clientHeight;
    if (tuval.width !== Math.round(en * o) || tuval.height !== Math.round(boy * o)) { tuval.width = Math.round(en * o); tuval.height = Math.round(boy * o); this.renk = null; }
    c.setTransform(o, 0, 0, o, 0, 0);
    return [en, boy];
  }

  ciz() {
    if (!this.d || !this.tuval.clientWidth) return;
    const { c, d, m } = this, [en, boy] = this.hazirla(this.tuval, c), r = this.renkler();
    const ust = SERIT + 10, alt = boy - 8, orta = (ust + alt) / 2, yari = (alt - ust) / 2 - 13;
    c.fillStyle = r.masa; c.fillRect(0, 0, en, boy);
    this.mezura(c, en, r);

    // Kesikler: masada kalan tebeşir izi
    if (m < 1) for (const [a, b] of d.kesik) {
      const x0 = this.x(a), x1 = this.x(b);
      if (x1 < 0 || x0 > en || x1 - x0 < 3) continue;
      c.globalAlpha = 1 - m; c.strokeStyle = r.tebesir; c.lineWidth = 1.4; c.setLineDash([5, 4]);
      c.strokeRect(x0 + 1.5, ust + 6, x1 - x0 - 3, alt - ust - 12); c.setLineDash([]);
      if (x1 - x0 > 46) { c.fillStyle = r.tebesir; c.font = "600 14px 'Instrument Sans', sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(`${sayi(b - a, 1)} sn`, (x0 + x1) / 2, orta); }
      c.globalAlpha = 1;
    }

    const parca = d.parca.map(([a, b]) => [this.x(a), this.x(b), a, b]).filter(([x0, x1]) => x1 > 0 && x0 < en);
    for (const [x0, x1, a, b] of parca) this.kumasParcasi(c, r, x0, x1, a, b, ust, alt, orta, yari, en);
    // Kalsın denen sessizlikler
    for (const s of d.satir) if (!s.kes) {
      const x0 = this.x(s.bas), x1 = this.x(s.son);
      if (x1 < 0 || x0 > en || x1 - x0 < 4) continue;
      c.strokeStyle = "rgba(255,255,255,.7)"; c.lineWidth = 1.2; c.setLineDash([3, 4]); c.strokeRect(x0 + 1, ust + 12, x1 - x0 - 2, alt - ust - 24); c.setLineDash([]);
    }
    // Ek yerleri: iki sıra dikiş
    if (m > 0.6) {
      c.globalAlpha = (m - 0.6) / 0.4; c.strokeStyle = r.dikis; c.lineWidth = 2; c.setLineDash([6, 4]);
      let onceki = -99;
      for (const [a, b] of d.kesik) {
        const x = this.x(a);
        if (x < 2 || x > en - 2 || x - onceki < 5 || a <= 0 || b >= d.sure) continue;
        onceki = x;
        const cift = this.px * 0.6 > 8 ? [-3, 3] : [0];
        for (const k of cift) { c.beginPath(); c.moveTo(x + k, ust + 2); c.lineTo(x + k, alt - 2); c.stroke(); }
      }
      c.setLineDash([]);
      // Masada boşalan yer: kazanılan süre
      const bos = this.x(d.sure), kazanc = this.kesikOnce(d.sure);
      if (en - bos > 120 && kazanc > 0.05) {
        c.fillStyle = r.tebesir; c.textAlign = "center"; c.textBaseline = "middle"; c.font = "600 18px 'Instrument Sans', sans-serif";
        c.fillText(`${farkYaz(this.d.sure, this.d.sure - kazanc)} kısaldı`, (bos + en) / 2, orta);
      }
      c.globalAlpha = 1;
    }
    this.secimiCiz(c, r, ust, alt);
    this.igneler(c, r, ust, alt, en);
    if (this.taslak) {
      const x0 = this.x(this.taslak[0]), x1 = this.x(this.taslak[1]);
      c.fillStyle = "rgba(229,138,60,.35)"; c.fillRect(x0, ust, x1 - x0, alt - ust); c.strokeStyle = r.dikis; c.lineWidth = 2; c.strokeRect(x0, ust, x1 - x0, alt - ust);
    }
    this.imleciCiz(c, r, alt, en);
    this.genelCiz(r);
  }

  mezura(c, en, r) {
    c.fillStyle = r.mezura; c.fillRect(0, 0, en, SERIT);
    c.fillStyle = "rgba(0,0,0,.16)"; c.fillRect(0, SERIT - 2, en, 2);
    const adim = ADIMLAR.find((a) => a * this.px >= 74) ?? 14400, alt = adim / (adim % 3 === 0 && adim > 10 ? 6 : 5);
    c.strokeStyle = c.fillStyle = r["mezura-yazi"]; c.lineWidth = 1.2; c.font = "600 13px 'Instrument Sans', sans-serif"; c.textAlign = "left"; c.textBaseline = "top";
    const ilk = Math.floor(this.kay / alt), son = Math.ceil((this.kay + en / this.px) / alt), kat = Math.round(adim / alt);
    c.beginPath();
    for (let i = ilk; i <= son; i++) {
      const x = Math.round((i * alt - this.kay) * this.px) + 0.5, buyuk = i % kat === 0;
      c.moveTo(x, SERIT - 2); c.lineTo(x, SERIT - (buyuk ? 26 : 9));
      const yazi = buyuk && saat(i * alt, adim < 1 ? 1 : 0);
      if (buyuk && x + 4 + c.measureText(yazi).width < en) c.fillText(yazi, x + 4, 3);
    }
    c.stroke();
  }

  kumasParcasi(c, r, x0, x1, a, b, ust, alt, orta, yari, en) {
    const sol = Math.max(-20, x0), sag = Math.min(en + 20, x1), en2 = sag - sol;
    c.save(); c.beginPath(); c.roundRect(sol, ust, Math.max(1, en2), alt - ust, en2 > 12 && this.m < 0.98 ? 3 : 0); c.clip();
    c.fillStyle = r.doku; c.fillRect(sol, ust, en2, alt - ust);
    c.fillStyle = "rgba(0,0,0,.2)"; c.fillRect(sol, alt - 3, en2, 3);
    // Dalga, iplik iplik
    const { tepe, enUst } = this.d, bas = Math.max(0, sol), son = Math.min(en, sag), calinan = this.imlec;
    for (const gecti of [true, false]) {
      c.beginPath();
      for (let x = Math.ceil(bas / 3) * 3; x < son; x += 3) {
        const t0 = a + (x - x0) / this.px, t1 = t0 + 3 / this.px;
        if ((t0 < calinan) !== gecti) continue;
        let i = Math.floor(t0 / KARE), e = 0;
        const j = Math.min(tepe.length, Math.max(i + 1, Math.ceil(Math.min(b, t1) / KARE)));
        for (; i < j; i++) if (tepe[i] > e) e = tepe[i];
        const h = Math.max(1, Math.min(1, e / enUst) ** 0.75 * yari);
        c.moveTo(x + 1, orta - h); c.lineTo(x + 1, orta + h);
      }
      c.strokeStyle = r.iplik; c.lineWidth = 2; c.globalAlpha = gecti ? 1 : 0.72; c.stroke(); c.globalAlpha = 1;
    }
    // Kenar dikişi
    c.strokeStyle = r.dikis; c.lineWidth = 1.6; c.setLineDash([7, 5]); c.lineDashOffset = -(((x0 % 12) + 12) % 12);
    c.beginPath(); c.moveTo(sol, ust + 6); c.lineTo(sag, ust + 6); c.moveTo(sol, alt - 7); c.lineTo(sag, alt - 7); c.stroke();
    c.setLineDash([]); c.lineDashOffset = 0;
    c.restore();
  }

  secimiCiz(c, r, ust, alt) {
    const s = this.secili;
    if (!s) return;
    const x0 = this.x(s.bas), x1 = this.x(s.son);
    c.strokeStyle = r.dikis; c.fillStyle = r.dikis; c.lineWidth = 3;
    if (x1 - x0 < 6) { c.fillStyle = "rgba(229,138,60,.4)"; c.fillRect(x0 - 8, ust, 16, alt - ust); return; }
    c.strokeRect(x0, ust + 1, x1 - x0, alt - ust - 2);
    if (s.kes && this.m < 0.02) for (const x of [x0, x1]) { c.beginPath(); c.roundRect(x - 6, (ust + alt) / 2 - 20, 12, 40, 6); c.fill(); c.strokeStyle = "#231203"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - 1.5, (ust + alt) / 2 - 8); c.lineTo(x - 1.5, (ust + alt) / 2 + 8); c.moveTo(x + 1.5, (ust + alt) / 2 - 8); c.lineTo(x + 1.5, (ust + alt) / 2 + 8); c.stroke(); c.strokeStyle = r.dikis; }
  }

  /** "Eee" şüphelileri topluiğneyle işaretlenir. */
  igneler(c, r, ust, alt, en) {
    this.d.eee.forEach(([a, b]) => {
      const x0 = this.x(a), x1 = this.x(b), x = (x0 + x1) / 2;
      if (x < -10 || x > en + 10) return;
      c.fillStyle = "rgba(244,198,54,.28)"; c.fillRect(x0, ust, Math.max(2, x1 - x0), alt - ust);
      c.strokeStyle = "#eef1f4"; c.lineWidth = 2; c.beginPath(); c.moveTo(x, ust + 10); c.lineTo(x, ust + 40); c.stroke();
      c.fillStyle = r.mezura; c.strokeStyle = r["mezura-yazi"]; c.lineWidth = 1.5; c.beginPath(); c.arc(x, ust + 10, 7, 0, 7); c.fill(); c.stroke();
    });
  }

  imleciCiz(c, r, alt, en) {
    const yer = this.x(this.imlec);
    if (yer < -8 || yer > en + 8) return;
    const x = Math.min(en - 7, Math.max(7, yer));   // başta ve sonda iğnenin yarısı dışarıda kalmasın
    c.strokeStyle = r.masa; c.lineWidth = 5; c.beginPath(); c.moveTo(x, SERIT - 4); c.lineTo(x, alt + 4); c.stroke();
    c.strokeStyle = r.yazi; c.lineWidth = 2.2; c.beginPath(); c.moveTo(x, SERIT - 4); c.lineTo(x, alt + 4); c.stroke();
    // İğnenin gözü
    c.fillStyle = r.yazi; c.beginPath(); c.ellipse(x, SERIT - 5, 6, 11, 0, 0, 7); c.fill();
    c.fillStyle = r.mezura; c.beginPath(); c.ellipse(x, SERIT - 7, 2, 5, 0, 0, 7); c.fill();
  }

  /** Yakınlaşınca altta bütün kaydı gösteren ince şerit. */
  genelCiz(r) {
    this.genel.hidden = !this.yakin;
    if (!this.yakin) return;
    const g = this.g, [en, boy] = this.hazirla(this.genel, g), son = this.d.sure - this.m * this.kesikOnce(this.d.sure), k = en / this.d.sure;
    g.fillStyle = r.masa; g.fillRect(0, 0, en, boy);
    g.fillStyle = r.kot;
    for (const [a, b] of this.d.parca) { const x = (a - this.m * this.kesikOnce(a)) * k; g.fillRect(x, 4, Math.max(0.7, (b - a) * k), boy - 8); }
    g.strokeStyle = r.dikis; g.lineWidth = 2.5;
    const x0 = this.kay * k, w = Math.min(son, this.en / this.px) * k;
    g.strokeRect(x0 + 1.5, 1.5, Math.max(6, w - 3), boy - 3);
    g.fillStyle = r.yazi; g.fillRect((this.imlec - this.m * this.kesikOnce(this.imlec)) * k - 1, 0, 2, boy);
  }

  bul(x, y) {
    const pay = this.dokunma ? 20 : 10, s = this.secili;
    if (s?.kes && this.m < 0.02 && y > SERIT) for (const uc of ["bas", "son"]) if (Math.abs(this.x(s[uc]) - x) < pay) return { tur: "kenar", uc };
    if (y > SERIT) {
      const i = this.d.eee.findIndex(([a, b]) => x > Math.min(this.x(a), (this.x(a) + this.x(b)) / 2 - 9) && x < Math.max(this.x(b), (this.x(a) + this.x(b)) / 2 + 9));
      if (i >= 0) return { tur: "eee", i };
      let enIyi = null, uzaklik = this.m > 0.5 ? pay : 3;
      for (const st of this.d.satir) {
        const a = this.x(st.bas), b = this.x(st.son), u = x < a ? a - x : x > b ? x - b : 0;
        if (u < uzaklik) { uzaklik = u; enIyi = st; }
      }
      if (enIyi) return { tur: "satir", satir: enIyi };
    }
    return { tur: "bos" };
  }

  dinle() {
    const { tuval, genel, olay } = this, yer = (e) => { const k = tuval.getBoundingClientRect(); return [e.clientX - k.left, e.clientY - k.top]; };
    tuval.addEventListener("pointerdown", (e) => {
      if (!this.d || e.button) return;
      this.dokunma = e.pointerType !== "mouse";
      const [x, y] = yer(e), h = this.bul(x, y);
      this.surukle = { x, y, kay: this.kay, h, oynadi: false, t: this.t(x) };
      if (this.kesModu) this.taslak = [this.t(x), this.t(x)];
      else if (h.tur === "kenar") this.tutulan = { ...this.secili };
      tuval.setPointerCapture(e.pointerId);
    });
    tuval.addEventListener("pointermove", (e) => {
      if (!this.d) return;
      const [x, y] = yer(e), s = this.surukle;
      if (!s) { tuval.classList.toggle("kenar", this.bul(x, y).tur === "kenar"); return; }
      if (Math.abs(x - s.x) > 4) s.oynadi = true;
      if (this.kesModu) { const t = this.t(Math.min(this.en, Math.max(0, x))); this.taslak = [Math.min(s.t, t), Math.max(s.t, t)]; }
      else if (s.h.tur === "kenar" && s.oynadi) {
        const { secili: k } = this, t = this.t(Math.min(this.en, Math.max(0, x)));
        if (s.h.uc === "bas") k.bas = Math.min(t, k.son - 0.05); else k.son = Math.max(t, k.bas + 0.05);
        olay.kenarOynuyor?.(k);
      } else if (s.oynadi && this.yakin) { this.kay = s.kay - (x - s.x) / this.px; this.sinirla(); }
      else if (s.oynadi && !this.dokunma) olay.git(this.t(x));
      this.iste();
    });
    const birak = (e) => {
      const s = this.surukle;
      this.surukle = null;
      if (!s || !this.d) return;
      if (e.type === "pointercancel") { this.taslak = null; if (this.tutulan) this.secili = this.tutulan; this.tutulan = null; return this.iste(); }
      if (this.kesModu) { const t = this.taslak; this.taslak = null; if (s.oynadi && t[1] - t[0] >= 0.05) olay.elleKes(...t); }
      else if (s.h.tur === "kenar") { const eski = this.tutulan; this.tutulan = null; if (s.oynadi) olay.kenar(eski, { ...this.secili }); }
      else if (!s.oynadi) {
        if (s.h.tur === "satir") olay.sec(s.h.satir);
        else if (s.h.tur === "eee") olay.eeeSec(s.h.i);
        else olay.git(this.t(s.x));
      }
      this.iste();
    };
    tuval.addEventListener("pointerup", birak);
    tuval.addEventListener("pointercancel", birak);
    tuval.addEventListener("wheel", (e) => {
      if (!this.d) return;
      if (e.ctrlKey) { e.preventDefault(); this.yakinlas(Math.exp(-e.deltaY * 0.0035), yer(e)[0]); }
      else if (this.yakin && (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY))) { e.preventDefault(); this.kay += (e.deltaX || e.deltaY) / this.px; this.sinirla(); this.iste(); }
    }, { passive: false });
    const genelGit = (e) => { const k = genel.getBoundingClientRect(); this.kay = (e.clientX - k.left) / k.width * this.d.sure - this.en / this.px / 2; this.sinirla(); this.iste(); };
    genel.addEventListener("pointerdown", (e) => { genel.setPointerCapture(e.pointerId); genelGit(e); });
    genel.addEventListener("pointermove", (e) => { if (e.buttons) genelGit(e); });
  }
}
