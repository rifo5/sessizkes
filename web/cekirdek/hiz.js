/** Çıkan videonun bit hızı. H.264 yeni kodeklerden daha çok yer ister; alt sınır, çok sıkıştırılmış kayıtta bozulmayı önler. */
export function hedefHiz({ kodek, hizi, en, boy, fps }, kalite) {
  const kat = { hevc: 1.7, vp9: 1.6, av1: 1.9, vp8: 1.1 }[kodek] ?? 1.15, taban = en * boy * Math.min(60, fps) * 0.045;
  return Math.round(Math.min(80e6, Math.max(taban, hizi * kat)) * (kalite === "kucuk" ? 0.5 : 1));
}
