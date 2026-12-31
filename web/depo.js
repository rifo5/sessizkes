// Ayarları ve dosya başına yapılan kesimleri tarayıcıda saklar. Videonun kendisi saklanmaz.
import { SINIR } from "./cekirdek/sessiz.js";

const EN_COK = 30;
const oku = (ad) => { try { return JSON.parse(localStorage.getItem(`sessizkes.${ad}`)); } catch { return null; } };
const yaz = (ad, veri) => { try { localStorage.setItem(`sessizkes.${ad}`, JSON.stringify(veri)); } catch { /* dolu ya da kapalı */ } };

export const anahtar = (d) => `${d.name}|${d.size}|${d.lastModified}`;
const sayiMi = (x) => typeof x === "number" && Number.isFinite(x);
export function ayarDogrula(a) {
  if (!a || !Object.keys(SINIR).every((k) => sayiMi(a[k]) && a[k] >= SINIR[k][0] && a[k] <= SINIR[k][1])) return null;
  return { enAz: a.enAz, pay: a.pay, hassas: a.hassas };
}
export const ayarOku = () => ayarDogrula(oku("ayar"));
export const ayarYaz = (a) => yaz("ayar", a);

export function isOku(dosya) {
  const k = oku("isler")?.[anahtar(dosya)], ayar = ayarDogrula(k?.ayar);
  if (!ayar || !Array.isArray(k.elle)) return null;
  return { ayar, iz: sayiMi(k.iz) ? k.iz : 0, elle: k.elle.filter((e) => ["kes", "koru"].includes(e?.tur) && sayiMi(e.bas) && sayiMi(e.son) && e.son > e.bas) };
}
export function isYaz(dosya, { ayar, elle, iz }) {
  const isler = oku("isler") ?? {}, k = anahtar(dosya);
  delete isler[k];
  if (elle.length || iz) isler[k] = { ayar, elle, iz };
  yaz("isler", Object.fromEntries(Object.entries(isler).slice(-EN_COK)));
}
