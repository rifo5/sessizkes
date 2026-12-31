// Kesim planı. Program sessizlikleri bulur, kullanıcı üstüne elle işlem ekler.
// İşlemler ayarlardan ayrı durur: ayar değişince sessizlikler yeniden bulunur, elle yapılanlar kaybolmaz.

/** Üst üste binen ya da değen aralıkları birleştirir. */
export function birlestir(liste) {
  const sonuc = [];
  for (const [a, b] of [...liste].sort((x, y) => x[0] - y[0])) {
    if (b <= a) continue;
    if (sonuc.length && a <= sonuc.at(-1)[1] + 1e-6) sonuc.at(-1)[1] = Math.max(sonuc.at(-1)[1], b);
    else sonuc.push([a, b]);
  }
  return sonuc;
}

export function cikar(liste, [a, b]) {
  return liste.flatMap(([x, y]) => (y <= a || x >= b ? [[x, y]] : [[x, Math.min(y, a)], [Math.max(x, b), y]].filter(([p, q]) => q - p > 1e-6)));
}

/** elle: sırayla uygulanan { tur: "kes" | "koru", bas, son } */
export function uygula(oto, elle, sure) {
  let k = birlestir(oto);
  for (const { tur, bas, son } of elle) k = tur === "kes" ? birlestir([...k, [bas, son]]) : cikar(k, [bas, son]);
  return k.map(([a, b]) => [Math.max(0, a), Math.min(sure, b)]).filter(([a, b]) => b - a >= 0.02);
}

/** Listede görünecek satırlar: kesilenler ve kullanıcının "kalsın" dediği sessizlikler. */
export function satirlar(oto, kesim) {
  const degen = ([a, b]) => kesim.some(([x, y]) => x < b && y > a);
  return [
    ...kesim.map(([bas, son]) => ({ bas, son, kes: true, elle: !oto.some(([x, y]) => x < son && y > bas) })),
    ...oto.filter((o) => !degen(o)).map(([bas, son]) => ({ bas, son, kes: false, elle: false })),
  ].sort((x, y) => x.bas - y.bas);
}

/**
 * Kalacak parçalar. kare verilirse ({ fps, ilk }) sınırlar görüntü karelerine oturur:
 * kesim içe doğru yuvarlanır, konuşmadan bir şey eksilmez.
 */
export function parcalar(kesim, sure, kare = null) {
  const adim = kare ? 1 / kare.fps : 0, ilk = kare?.ilk ?? 0;
  const yukari = (t) => (kare ? ilk + Math.ceil((t - ilk) * kare.fps - 1e-6) * adim : t);
  const asagi = (t) => (kare ? ilk + Math.floor((t - ilk) * kare.fps + 1e-6) * adim : t);
  const sonuc = [];
  let bas = 0;
  for (const [a, b] of kesim) {
    const x = a <= 1e-6 ? 0 : yukari(a), y = b >= sure - 1e-6 ? sure : asagi(b);
    if (y - x < Math.max(adim, 0.01) - 1e-9) continue;
    if (x - bas > Math.max(adim, 0.01) - 1e-9) sonuc.push([bas, x]);
    bas = y;
  }
  if (sure - bas > Math.max(adim, 0.01) - 1e-9) sonuc.push([bas, sure]);
  return sonuc;
}

export const toplam = (liste) => liste.reduce((t, [a, b]) => t + b - a, 0);

/** Asıl videodaki an, kesilmiş videoda nereye düşer? Kesilen yer, ek yerine düşer. */
export function yeniZaman(parca, t) {
  let once = 0;
  for (const [a, b] of parca) {
    if (t < a) return once;
    if (t < b) return once + t - a;
    once += b - a;
  }
  return once;
}

/** Kesilmiş videodaki an, asıl videoda nerededir? */
export function eskiZaman(parca, t) {
  for (const [a, b] of parca) {
    if (t < b - a) return a + Math.max(0, t);
    t -= b - a;
  }
  return parca.length ? parca.at(-1)[1] : 0;
}
