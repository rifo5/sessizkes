// Süreleri okur ve yazar. Ekranda hep Türkçe biçim: 1:02:03,4

/** 63.42 → "1:03,4". Saat yalnızca gerekince görünür. */
export function saat(t, basamak = 1) {
  const kat = 10 ** basamak;
  let n = Math.round(Math.max(0, t) * kat);
  const kesir = n % kat;
  n = Math.floor(n / kat);
  const sn = n % 60, dk = Math.floor(n / 60) % 60, sa = Math.floor(n / 3600);
  const iki = (x) => String(x).padStart(2, "0");
  return (sa ? `${sa}:${iki(dk)}` : `${dk}`) + `:${iki(sn)}` + (basamak ? `,${String(kesir).padStart(basamak, "0")}` : "");
}

/** 422 → "7 dk 2 sn" */
export function sureYaz(t) {
  if (t < 9.95) return `${sayi(t, 1)} sn`;
  const n = Math.round(t), sa = Math.floor(n / 3600), dk = Math.floor(n / 60) % 60, sn = n % 60;
  return [sa && `${sa} sa`, dk && `${dk} dk`, (sn && !sa) && `${sn} sn`].filter(Boolean).join(" ") || "0 sn";
}

/** Kazanılan süre. Yanında yazan yuvarlanmış iki süre arasındaki farkla aynı çıkar: 0:37 → 0:20, 17 sn. */
export const farkYaz = (once, sonra) => sureYaz(once - sonra < 9.95 ? once - sonra : Math.round(once) - Math.round(sonra));

/** 1.5 → "1,5", 2 → "2" */
export const sayi = (x, basamak = 2) => String(Number(x.toFixed(basamak))).replace(".", ",");

/** "1:02:03,4", "62,5" ya da "1.5" okur. Anlamadığına null döner. */
export function saatOku(yazi) {
  const p = String(yazi).trim().replace(/\s*(sn|saniye)$/i, "").replace(",", ".").split(":");
  if (p.length > 3 || !/^\d+(\.\d*)?$/.test(p.at(-1)) || !p.slice(0, -1).every((x) => /^\d+$/.test(x))) return null;
  if (p.length > 1 && Number(p.at(-1)) >= 60) return null;
  if (p.length > 2 && Number(p[1]) >= 60) return null;
  return p.reduce((t, x) => t * 60 + Number(x), 0);
}

export function boyutYaz(bayt) {
  if (bayt < 1024 * 1024) return `${Math.max(1, Math.round(bayt / 1024))} KB`;
  const mb = bayt / 1024 / 1024;
  return mb < 1024 ? `${sayi(mb, mb < 10 ? 1 : 0)} MB` : `${sayi(mb / 1024, 1)} GB`;
}
