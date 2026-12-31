// Sessizlik bulma, kesim planı ve süre yazımı. Sesler kodla üretilir, nerede konuşulduğu kesin bilinir.
import assert from "node:assert/strict";
import { test } from "node:test";
import { konusmaKur, zar } from "../araclar/ses.mjs";
import { BEYAZ, egri, tablo } from "../web/cekirdek/hdr.js";
import { SesDikici } from "../web/cekirdek/dikis.js";
import { EeeBulucu, eeeSec } from "../web/cekirdek/eee.js";
import { birlestir, cikar, eskiZaman, parcalar, satirlar, toplam, uygula, yeniZaman } from "../web/cekirdek/kesim.js";
import { DIP, Olcer, yerlestir } from "../web/cekirdek/seviye.js";
import { HAZIR, esikBul, konusma, sessizlikler } from "../web/cekirdek/sessiz.js";
import { boyutYaz, saat, saatOku, sayi, sureYaz } from "../web/cekirdek/zaman.js";

const olc = (ses, hiz) => { const o = new Olcer(hiz); o.ekle(ses); return o.bitir().seviye; };
const CUMLE = ["bugün kumaşı ölçüp keseceğiz", "önce mezurayı düz tut", "sonra tebeşirle işaretle", "makası yavaş kullan", "kenarları temiz bırak"];
const ders = (ek = {}) => konusmaKur([1.8, 0.3, 2.4, 0.9, 1.5, 0.25, 3, 1.1, 0.4, 2].map((b, i) => [CUMLE[i % 5], b]), { hiz: 16000, bas: 1, ...ek });
/** Kesimlerin söze ne kadar girdiği (sn). */
const sozKaybi = (kesim, yer) => kesim.reduce((t, [a, b]) => t + yer.reduce((s, y) => s + Math.max(0, Math.min(b, y.son) - Math.max(a, y.bas)), 0), 0);

test("uzun sessizlikleri bulur, kısa duraksamaya ve söze dokunmaz", () => {
  const { ses, yer, hiz } = ders(), { durum, kesim } = sessizlikler(olc(ses, hiz), HAZIR.dengeli, ses.length / hiz);
  assert.equal(durum, "tamam");
  // Baştaki 1 sn ile 0,7'den uzun yedi boşluk
  assert.equal(kesim.length, 8);
  assert.ok(sozKaybi(kesim, yer) < 0.01, `sözden ${sozKaybi(kesim, yer)} sn gitti`);
  assert.equal(kesim[0][0], 0);
  assert.equal(kesim.at(-1)[1], ses.length / hiz);
});

test("ayar sıkılaştıkça daha çok keser", () => {
  const { ses, hiz } = ders(), s = olc(ses, hiz), t = (a) => toplam(sessizlikler(s, a).kesim);
  assert.ok(t(HAZIR.rahat) < t(HAZIR.dengeli) && t(HAZIR.dengeli) < t(HAZIR.siki));
});

test("gürültülü odada da söze girmez", () => {
  for (const gurultu of [0.004, 0.01]) {
    const { ses, yer, hiz } = ders({ gurultu }), { durum, kesim } = sessizlikler(olc(ses, hiz), HAZIR.dengeli);
    assert.equal(durum, "tamam");
    assert.ok(kesim.length >= 6, `${gurultu}: ${kesim.length} kesim`);
    assert.ok(sozKaybi(kesim, yer) < 0.1, `${gurultu}: ${sozKaybi(kesim, yer)}`);
  }
});

test("gürültü ortada değişse de (klima açılır) eşik ona uyar", () => {
  const a = ders({ gurultu: 0.001 }), b = ders({ gurultu: 0.012, tohum: 9 }), ses = new Float32Array(a.ses.length + b.ses.length);
  ses.set(a.ses); ses.set(b.ses, a.ses.length);
  const kay = a.ses.length / a.hiz, { kesim } = sessizlikler(olc(ses, a.hiz), HAZIR.dengeli);
  assert.ok(kesim.filter(([x]) => x > kay).length >= 5);
  assert.ok(sozKaybi(kesim, [...a.yer, ...b.yer.map((y) => ({ bas: y.bas + kay, son: y.son + kay }))]) < 0.15);
});

test("mikrofonun kapalı kaldığı yer, gürültü ölçüsünü bozmaz", () => {
  const { ses, hiz } = ders({ gurultu: 0.008 }), uzun = new Float32Array(ses.length + 20 * hiz);
  uzun.set(ses, 20 * hiz);
  const { kesim } = sessizlikler(olc(uzun, hiz), HAZIR.dengeli);
  assert.ok(kesim[0][1] > 20 && kesim.length >= 6, JSON.stringify(kesim));
});

test("müzik gibi hiç susmayan kayıtta ve boş kayıtta kesmez, nedenini söyler", () => {
  const r = zar(1), hiz = 16000, duz = Float32Array.from({ length: hiz * 20 }, () => (r() - 0.5) * 0.4);
  assert.deepEqual([sessizlikler(olc(duz, hiz), HAZIR.siki).durum, sessizlikler(olc(duz, hiz), HAZIR.siki).kesim], ["duz", []]);
  assert.equal(sessizlikler(olc(new Float32Array(hiz * 5), hiz), HAZIR.siki).durum, "sessiz");
});

test("tek fare tıkı sessizliği bölmez", () => {
  const { ses, yer, hiz } = ders(), once = sessizlikler(olc(ses, hiz), HAZIR.dengeli).kesim.length;
  const i = Math.round((yer[2].son + 1.2) * hiz);
  for (let k = 0; k < hiz * 0.02; k++) ses[i + k] += Math.sin(k) * 0.2;
  assert.equal(sessizlikler(olc(ses, hiz), HAZIR.dengeli).kesim.length, once);
});

test("hassasiyet eşiği kaydırır ama konuşmanın üstüne çıkarmaz", () => {
  const { ses, hiz } = ders(), s = olc(ses, hiz), e = [-12, 0, 12].map((h) => esikBul(s, h));
  assert.ok(e[0].esik[100] < e[1].esik[100] && e[1].esik[100] < e[2].esik[100]);
  assert.ok(Math.max(...e[2].esik) <= e[2].ust - 4 + 1e-3);
});

test("ölçer: kare sayısı tutar, 50 Hz uğultu süzülür, geç başlayan ses kaymaz", () => {
  for (const hiz of [8000, 22050, 44100, 48000]) assert.equal(olc(new Float32Array(hiz * 3), hiz).length, 300);
  const hiz = 48000, sin = (f) => Float32Array.from({ length: hiz }, (_, i) => Math.sin(2 * Math.PI * f * i / hiz));
  assert.ok(olc(sin(1000), hiz)[50] - olc(sin(50), hiz)[50] > 10);
  const o = new Olcer(hiz);
  yerlestir(o, 0.5, sin(1000));
  const s = o.bitir().seviye;
  assert.equal(s.length, 150);
  assert.ok(s[48] === DIP && s[52] > -10);
});

test("“eee”yi bulur, düz konuşmayı işaretlemez", () => {
  const bul = (cumleler) => {
    const { ses, yer, hiz } = konusmaKur(cumleler, { hiz: 48000, bas: 0.5 }), e = new EeeBulucu(hiz);
    for (let i = 0; i < ses.length; i += 1024) e.ekle(ses.subarray(i, i + 1024), i / hiz);
    const s = olc(ses, hiz);
    return { yer, bulunan: eeeSec(e.bitir(), konusma(s, esikBul(s).esik)) };
  };
  const { yer, bulunan } = bul([["bugün kumaşı keseceğiz", 0.8], ["eeee", 0.7], ["önce mezurayı düz tut", 0.6], ["ıııı", 0.9], ["makası al", 1]]);
  assert.equal(bulunan.length, 2);
  for (const [i, k] of [[0, 1], [1, 3]]) assert.ok(Math.abs(bulunan[i][0] - yer[k].bas) < 0.1 && Math.abs(bulunan[i][1] - yer[k].son) < 0.1);
  assert.deepEqual(bul(CUMLE.map((c) => [c, 0.6])).bulunan, []);
});

test("elle yapılan kesim ve koruma, ayar değişince kaybolmaz", () => {
  const elle = [{ tur: "koru", bas: 2, son: 4 }, { tur: "kes", bas: 10, son: 11 }];
  assert.deepEqual(uygula([[2, 4], [6, 7]], elle, 20), [[6, 7], [10, 11]]);
  assert.deepEqual(uygula([[1.8, 4.2], [5, 7.5]], elle, 20), [[1.8, 2], [4, 4.2], [5, 7.5], [10, 11]]);
  assert.deepEqual(uygula([], [{ tur: "kes", bas: -1, son: 50 }], 20), [[0, 20]]);
});

test("aralık birleştirme ve çıkarma", () => {
  assert.deepEqual(birlestir([[5, 6], [1, 3], [2, 4], [4, 4.5], [9, 9]]), [[1, 4.5], [5, 6]]);
  assert.deepEqual(cikar([[1, 5], [7, 8]], [2, 3]), [[1, 2], [3, 5], [7, 8]]);
});

test("liste: kalsın denen sessizlik görünür kalır, elle kesilen işaretlenir", () => {
  const oto = [[2, 4], [6, 7]], s = satirlar(oto, uygula(oto, [{ tur: "koru", bas: 2, son: 4 }, { tur: "kes", bas: 10, son: 11 }], 20));
  assert.deepEqual(s.map((x) => [x.bas, x.kes, x.elle]), [[2, false, false], [6, true, false], [10, true, true]]);
});

test("parçalar görüntü karesine oturur ve kesim hiç büyümez", () => {
  const r = zar(4), kare = { fps: 30000 / 1001, ilk: 0.02 };
  for (let k = 0; k < 200; k++) {
    const kesim = birlestir(Array.from({ length: 8 }, () => { const a = r() * 55; return [a, a + r() * 4]; })), p = parcalar(kesim, 60, kare);
    for (const [a, b] of p) for (const t of [a, b]) if (t > 0 && t < 60) { const n = (t - 0.02) * kare.fps; assert.ok(Math.abs(n - Math.round(n)) < 1e-6); }
    const atilan = birlestir(p.flatMap(([a, b], i) => [[i ? p[i - 1][1] : 0, a], ...(i === p.length - 1 ? [[b, 60]] : [])]));
    for (const [a, b] of atilan) assert.ok(kesim.some(([x, y]) => x <= a + 1 / 29 && y >= b - 1 / 29), `${a}-${b}`);
  }
  assert.deepEqual(parcalar([[0, 5]], 5), []);
  assert.deepEqual(parcalar([], 5), [[0, 5]]);
});

test("eski ve yeni zaman birbirinin tersi", () => {
  const p = [[1, 3], [5, 6], [8, 10]];
  assert.deepEqual([0, 2, 4, 5.5, 9].map((t) => yeniZaman(p, t)), [0, 1, 2, 2.5, 4]);
  for (const t of [0.1, 1.9, 2.4, 4.7]) assert.ok(Math.abs(yeniZaman(p, eskiZaman(p, t)) - t) < 1e-9);
});

test("ek yerinde tık çıkmaz, ses uzunluğu parçalarla aynı kalır", async () => {
  const hiz = 48000, kaynak = Float32Array.from({ length: hiz * 4 }, (_, i) => 0.5 * Math.sin(2 * Math.PI * 220 * i / hiz)), cikan = [];
  const d = new SesDikici(1, hiz, (p) => { cikan.push(...p[0]); });
  const oku = async function* (a, b) { for (let i = a; i < b; i += 1000) { const x = new Float32Array(Math.min(1000, b - i)); x.set(kaynak.subarray(i, i + x.length)); yield [x]; } };
  const p = [[0, 1.0013], [1.7, 2.20077], [2.9, 2.901], [3, 4]];
  for (let i = 0; i < p.length; i++) await d.parca(...p[i], i === p.length - 1, oku);
  assert.equal(cikan.length, Math.round(toplam(p) * hiz));
  // 220 Hz sinüste komşu iki örnek en çok 0,0144 oynar. Düz ek yerinde bu 0,5'i bulurdu.
  let enCok = 0;
  for (let i = 1; i < cikan.length; i++) enCok = Math.max(enCok, Math.abs(cikan[i] - cikan[i - 1]));
  assert.ok(enCok < 0.03, `en büyük sıçrama ${enCok}`);
});

test("süre yazımı ve okuması", () => {
  assert.deepEqual([saat(63.42), saat(3723.96), saat(59.96), saat(5, 0), saat(12.345, 2)], ["1:03,4", "1:02:04,0", "1:00,0", "0:05", "0:12,35"]);
  assert.deepEqual([sureYaz(3.42), sureYaz(422), sureYaz(3700), sureYaz(60), sureYaz(0)], ["3,4 sn", "7 dk 2 sn", "1 sa 1 dk", "1 dk", "0 sn"]);
  assert.deepEqual(["1:02:03,4", "62,5", " 1.5 sn", "0:07"].map(saatOku), [3723.4, 62.5, 1.5, 7]);
  for (const x of ["", "abc", "1:75", "-3", "1:2:3:4", "1,2,3", "1:70:00", ":5"]) assert.equal(saatOku(x), null, x);
  assert.deepEqual([sayi(0.7), sayi(2), boyutYaz(500), boyutYaz(1.5e6), boyutYaz(3.2e9)], ["0,7", "2", "1 KB", "1,4 MB", "3 GB"]);
});

test("HDR eğrisi: beyazı yerine getirir, parlak yeri yakmaz, sırayı bozmaz", () => {
  const t = tablo(256);
  assert.deepEqual([t[0], t[255]], [0, 1]);
  for (let i = 1; i < 256; i++) assert.ok(t[i] >= t[i - 1] && t[i] - t[i - 1] < 0.0062);
  assert.ok(egri(BEYAZ) > 0.9 && egri(BEYAZ) < 0.95);
  assert.ok(Math.abs(egri(BEYAZ * 0.5) - 0.5) < 1e-9);
  // Tarayıcı bir gün kısmayı bırakırsa düzeltme de kendiliğinden durur
  assert.equal(egri(0.6, 1), 0.6);
});
