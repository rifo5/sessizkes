// Tema sayfa çizilmeden uygulanır, açılışta parlama olmaz.
(() => {
  const ADLAR = { oto: "Otomatik", acik: "Açık", koyu: "Koyu" }, koyu = matchMedia("(prefers-color-scheme: dark)");
  let secim = "oto";
  try { secim = localStorage.getItem("sessizkes.tema") ?? "oto"; } catch { /* saklanamıyor */ }
  if (!ADLAR[secim]) secim = "oto";
  const uygula = () => {
    document.documentElement.dataset.tema = secim === "oto" ? (koyu.matches ? "koyu" : "acik") : secim;
    dispatchEvent(new Event("tema"));
  };
  uygula();
  koyu.addEventListener("change", uygula);
  addEventListener("DOMContentLoaded", () => {
    const ad = document.getElementById("tema-ad"), dugme = document.getElementById("tema");
    const yaz = () => { ad.textContent = ADLAR[secim]; dugme.setAttribute("aria-label", `Tema: ${ADLAR[secim]}`); };
    yaz();
    dugme.addEventListener("click", () => {
      const s = Object.keys(ADLAR);
      secim = s[(s.indexOf(secim) + 1) % s.length];
      try { localStorage.setItem("sessizkes.tema", secim); } catch { /* saklanamıyor */ }
      yaz(); uygula();
    });
  });
})();
