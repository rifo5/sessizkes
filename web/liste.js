// Kesim listesi. Satıra dokununca açılır, baş ve son elle yazılabilir.
import { saat, saatOku, sayi } from "./cekirdek/zaman.js";

const el = (ad, sinif, ...ic) => { const e = document.createElement(ad); if (sinif) e.className = sinif; e.append(...ic); return e; };
const dugme = (yazi, sinif, is) => { const b = el("button", sinif, yazi); b.type = "button"; b.addEventListener("click", (o) => { o.stopPropagation(); is(b); }); return b; };
const simge = (ad) => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), u = document.createElementNS("http://www.w3.org/2000/svg", "use"); u.setAttribute("href", `#i-${ad}`); s.append(u); return s; };

/** Yazılan aralığı denetler: { bas, son } ya da { hata, alan } */
export function aralikOku(basYazi, sonYazi, sure) {
  const bas = saatOku(basYazi), son = saatOku(sonYazi);
  if (bas == null) return { hata: "Başı anlamadım. 12,5 ya da 1:02,5 gibi yaz.", alan: 0 };
  if (son == null) return { hata: "Sonu anlamadım. 12,5 ya da 1:02,5 gibi yaz.", alan: 1 };
  if (bas >= sure) return { hata: `Kayıt ${saat(sure)} sürüyor, baş bundan önce olmalı.`, alan: 0 };
  if (son > sure + 0.06) return { hata: `Kayıt ${saat(sure)} sürüyor, son bunu geçemez.`, alan: 1 };
  if (son - bas < 0.05) return { hata: "Son, baştan sonra olmalı.", alan: 1 };
  return { bas, son: Math.min(son, sure) };
}

export class Liste {
  /** olay: { sec, dinle, karar, duzenle } */
  constructor(kok, olay) { Object.assign(this, { kok, olay, imza: "", secili: null }); }

  ciz(satirlar, secili, bosYazi) {
    const imza = JSON.stringify([satirlar, secili, bosYazi]);
    if (imza === this.imza) return;
    // Seçim yazmanın ortasındayken liste yenilenirse yazılan kaybolmasın
    this.imza = imza;
    const yukari = this.kok.scrollTop, odak = document.activeElement?.closest?.(".satir")?.dataset.no, odakSinif = document.activeElement?.className;
    this.kok.replaceChildren(...satirlar.map((s, i) => this.satir(s, i, secili && Math.abs(secili.bas - s.bas) < 1e-6 && Math.abs(secili.son - s.son) < 1e-6)));
    if (!satirlar.length) this.kok.append(el("li", "liste-bos", bosYazi));
    this.kok.scrollTop = yukari;
    if (odak != null && this.kok.children[odak]) { const y = [...this.kok.children[odak].querySelectorAll("button")].find((b) => b.className === odakSinif); y?.focus({ preventScroll: true }); }
  }

  satir(s, i, secili) {
    const { olay } = this, li = el("li", `satir${s.kes ? "" : " kaldi"}${secili ? " secili" : ""}`);
    li.dataset.no = i;
    const dinle = dugme(simge("oynat"), "dinle", () => olay.dinle(s));
    dinle.setAttribute("aria-label", s.kes ? `${saat(s.bas)} ek yerini dinle` : `${saat(s.bas)} sessizliğini dinle`);
    const aralik = el("span", "aralik", `${saat(s.bas)} – ${saat(s.son)}`);
    if (s.elle) aralik.append(el("small", "", "elle"));
    const karar = dugme(s.kes ? "Kalsın" : "Kes", "karar", () => olay.karar(s));
    karar.setAttribute("aria-label", `${saat(s.bas)} – ${saat(s.son)}: ${s.kes ? "kalsın" : "kes"}`);
    li.append(dinle, aralik, el("span", "boy", `${sayi(s.son - s.bas, 1)} sn`), karar);
    li.addEventListener("click", (e) => { if (!e.target.closest(".duzen")) olay.sec(secili ? null : s); });
    if (secili && s.kes) li.append(this.duzen(s));
    return li;
  }

  duzen(s) {
    const f = el("form", "duzen"), alan = [s.bas, s.son].map((t) => { const i = document.createElement("input"); i.value = saat(t, 2); i.inputMode = "decimal"; i.autocomplete = "off"; return i; });
    const hata = el("p", "hata"), uygula = el("button", "", "Uygula");
    hata.setAttribute("role", "alert");
    f.append(el("label", "", "Baş ", alan[0]), el("label", "", "Son ", alan[1]), uygula, hata);
    f.addEventListener("submit", (e) => {
      e.preventDefault();
      const r = aralikOku(alan[0].value, alan[1].value, this.olay.sure());
      hata.textContent = r.hata ?? "";
      if (r.hata) return alan[r.alan].focus();
      this.olay.duzenle(s, r);
    });
    return f;
  }

  /** Satırı listenin içinde görünür kılar. Sayfa kaymaz: kumaşa dokunan kişi kumaşa bakıyordur. */
  goster(i) {
    const { kok } = this, li = kok.children[i];
    if (!li) return;
    const ust = li.offsetTop - kok.offsetTop, alt = ust + li.offsetHeight;
    if (ust < kok.scrollTop) kok.scrollTop = ust; else if (alt > kok.scrollTop + kok.clientHeight) kok.scrollTop = alt - kok.clientHeight;
  }
}
