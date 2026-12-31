// Gerçek Chrome'da kullanıcı gibi: aç, ayarla, kesimleri değiştir, yanlış bilgi gir, telefonda bak.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { zar, wav } from "../araclar/ses.mjs";
import { dosya, hazirBekle, kapat, konusmaWav, metin, ornekAc, satirlar, sayfaAc, ver } from "./yardim.mjs";

after(kapat);
const etiket = async (s) => (await metin(s, "#etiket")).replace(/\s+/g, " ");
const bildirim = (s) => s.textContent("#bildirim span");

test("örnek: açılır, sessizlikleri bulur, örnek olduğunu söyler, saklanmaz", async () => {
  const { s, sorunlar, pencere } = await sayfaAc();
  await ornekAc(s);
  assert.match(await etiket(s), /^0:37 0:20 17 sn kısaldı, 10 kesim$/);
  assert.equal((await satirlar(s)).length, 10);
  assert.match(await metin(s, "#uyari"), /Örnek video/);
  assert.match(await metin(s, "#eee"), /2 yerde “eee” olabilir/);
  await s.click("#eee button");
  assert.ok(await s.isHidden("#eee"));
  await s.click('[name="hazir"][value="siki"]');
  assert.deepEqual(await s.evaluate(() => Object.keys(localStorage)), []);
  await s.click("#uyari button");
  assert.equal(await s.getAttribute("body", "data-ekran"), "bos");
  assert.deepEqual(sorunlar, []);
  await pencere.close();
});

test("ayarlar kesimi değiştirir, geri al ve yinele çalışır", async () => {
  const { s, sorunlar, pencere } = await sayfaAc();
  await ornekAc(s);
  const ilk = await etiket(s);
  await s.click('.uclu label:has([value="rahat"])');
  const rahat = await etiket(s);
  assert.notEqual(rahat, ilk);
  await s.focus("#a-enAz");
  for (let i = 0; i < 9; i++) await s.keyboard.press("ArrowRight");
  assert.equal(await metin(s, "#o-enAz"), "2,1 sn");
  assert.equal(await s.locator('[name="hazir"]:checked').count(), 0);
  const uzun = await etiket(s);
  await s.keyboard.press("Control+z");
  assert.equal(await metin(s, "#o-enAz"), "2 sn");
  while (await s.isEnabled("#geri")) await s.click("#geri");
  assert.equal(await etiket(s), ilk);
  assert.ok(await s.isChecked('[name="hazir"][value="dengeli"]'));
  while (await s.isEnabled("#ileri")) await s.click("#ileri");
  assert.equal(await etiket(s), uzun);
  assert.deepEqual(sorunlar, []);
  await pencere.close();
});

test("listeden: kalsın de, geri kes, süreyi düzenle, yanlış yazınca uyarır", async () => {
  const { s, sorunlar, pencere } = await sayfaAc();
  await ornekAc(s);
  const ucuncu = s.locator("#liste .satir").nth(2);
  await ucuncu.locator(".karar").click();
  assert.equal((await satirlar(s))[2].karar, "Kes");
  assert.match(await etiket(s), /9 kesim/);
  assert.match(await metin(s, "#liste-ozet"), /9 kesim, 1 sessizlik kaldı/);
  await s.click("#bildirim button");
  assert.match(await etiket(s), /10 kesim/);

  await ucuncu.locator(".aralik").click();
  const [bas, son] = [ucuncu.locator(".duzen input").nth(0), ucuncu.locator(".duzen input").nth(1)];
  for (const [b, e, hata] of [["abc", "10", /Başı anlamadım/], ["8", "", /Sonu anlamadım/], ["9", "8", /Son, baştan sonra/], ["8", "99", /geçemez/], ["50", "60", /önce olmalı/]]) {
    await bas.fill(b); await son.fill(e); await son.press("Enter");
    assert.match(await ucuncu.locator(".hata").innerText(), hata);
  }
  assert.match(await etiket(s), /10 kesim/);
  await bas.fill("0:08,5"); await son.fill("9"); await son.press("Enter");
  assert.equal((await satirlar(s))[2].aralik, "0:08,5 – 0:09,0");
  await s.keyboard.press("Escape");
  assert.equal(await s.locator(".satir.secili").count(), 0);
  assert.deepEqual(sorunlar, []);
  await pencere.close();
});

test("elle kes: yazarak ve kumaşta sürükleyerek, sil tuşuyla geri alınır", async () => {
  const { s, sorunlar, pencere } = await sayfaAc();
  await ornekAc(s);
  await s.click('.ikili label:has([value="asil"])');
  await s.waitForTimeout(700);
  await s.click("#elle");
  await s.fill("#elle-bas", "3"); await s.fill("#elle-son", "2"); await s.click("#elle-form button");
  assert.match(await metin(s, "#elle-hata"), /baştan sonra/);
  await s.fill("#elle-bas", "2"); await s.fill("#elle-son", "2,5"); await s.click("#elle-form button");
  assert.deepEqual((await satirlar(s)).filter((x) => x.elle).map((x) => x.aralik), ["0:02,0 – 0:02,5"]);

  const k = await s.locator("#kumas").boundingBox(), x = (t) => k.x + t / 36.5 * k.width;
  let y = k.y + 110;
  await s.mouse.move(x(17), y); await s.mouse.down(); await s.mouse.move(x(18), y, { steps: 5 }); await s.mouse.up();
  const elle = (await satirlar(s)).filter((r) => r.elle);
  assert.equal(elle.length, 2);
  assert.match(elle[1].aralik, /^0:1[67],\d – 0:1[78],\d$/);
  await s.keyboard.press("Escape");
  assert.ok(await s.isHidden("#elle-form"));
  y = (await s.locator("#kumas").boundingBox()).y + 110;   // form kapanınca kumaş yukarı çıkar

  // Kesiğe dokununca seçilir, kenarından çekilir, Sil ile kalsın denir
  const kay = await s.evaluate(() => scrollY);
  await s.mouse.click(x(9), y);
  assert.equal(await s.evaluate(() => scrollY), kay, "sayfa kaydı");
  assert.equal(await s.locator(".satir.secili").count(), 1);
  const once = (await satirlar(s)).length, secili = () => metin(s, ".satir.secili .aralik"), eski = await secili();
  const [b] = eski.split(" – ").map((z) => { const [d, n] = z.split(":"); return d * 60 + Number(n.replace(",", ".")); });
  await s.mouse.move(x(b), y); await s.mouse.down(); await s.mouse.move(x(b + 1), y, { steps: 6 }); await s.mouse.up();
  assert.notEqual(await secili(), eski);
  assert.equal((await satirlar(s)).length, once);
  await s.focus("#kumas"); await s.keyboard.press("Delete");
  assert.equal(await bildirim(s), "Bu sessizlik kalacak");
  assert.deepEqual(sorunlar, []);
  await pencere.close();
});

test("önizleme kesilen yerleri atlar, ek yerini dinletip durur", async () => {
  const { s, sorunlar, pencere } = await sayfaAc();
  await ornekAc(s);
  const izle = (ms) => s.evaluate(async (ms) => {
    const z = [], son = performance.now() + ms;
    while (performance.now() < son) { const v = document.querySelector(".ekran video:not(.arka)"); if (!v.paused && !v.seeking) z.push(v.currentTime); await new Promise((r) => setTimeout(r, 10)); }
    return z;
  }, ms);
  await s.click("#oynat");
  const z = await izle(5500);
  assert.ok(z.length > 50 && z.at(-1) > 7, `ulaştığı yer ${z.at(-1)}`);
  // 4,02-5,60 arası kesik: içinde en çok bir anlık taşma olabilir
  assert.equal(z.filter((t) => t > 4.12 && t < 5.5).length, 0);
  assert.equal(await s.getAttribute("#oynat", "aria-label"), "Durdur");
  await s.click("#oynat");
  await s.locator("#liste .satir .dinle").nth(4).click();
  await s.waitForTimeout(600);
  assert.equal(await s.getAttribute("#oynat", "aria-label"), "Durdur");
  await s.waitForFunction(() => document.querySelector("#oynat").getAttribute("aria-label") === "Oynat", null, { timeout: 6000 });
  assert.deepEqual(sorunlar, []);
  await pencere.close();
});

test("yanlış dosyalar: ne olduğunu söyler, sayfa çalışmaya devam eder", async () => {
  const { s, sorunlar, pencere } = await sayfaAc(), r = zar(2), hiz = 16000;
  for (const [ad, bayt, mesaj] of [["not.txt", "merhaba", /tanımadım/], ["bos.mp4", "", /tanımadım/], ["bozuk.mp4", Buffer.from(Array.from({ length: 5000 }, () => r() * 255)), /tanımadım/]]) {
    await ver(s, dosya(ad, bayt));
    await s.waitForFunction((m) => new RegExp(m).test(document.querySelector("#bildirim.acik span")?.textContent ?? ""), mesaj.source);
    assert.equal(await s.getAttribute("body", "data-ekran"), "bos");
    await s.evaluate(() => document.querySelector("#bildirim").classList.remove("acik"));
  }
  await ver(s, dosya("muzik.wav", wav([Float32Array.from({ length: hiz * 8 }, () => (r() - 0.5) * 0.4)], hiz)));
  await hazirBekle(s);
  assert.match(await metin(s, "#uyari"), /ayırt edemedim/);
  assert.match(await etiket(s), /kesecek yer çıkmadı/);
  await ver(s, dosya("sessiz.wav", wav([new Float32Array(hiz * 4)], hiz)));
  await s.waitForFunction(() => /ses yok denecek/.test(document.querySelector("#uyari").textContent));
  // Hepsi kesilince indirme kapanır
  await s.click("#elle"); await s.fill("#elle-bas", "0"); await s.fill("#elle-son", "4"); await s.click("#elle-form button");
  assert.match(await etiket(s), /geriye bir şey kalmadı/);
  assert.ok(await s.isDisabled("#indir"));
  assert.deepEqual(sorunlar, []);
  await pencere.close();
});

test("aynı dosya yeniden açılınca elle yapılanlar ve ayarlar durur, silinince gider", async () => {
  const { s, sorunlar, pencere } = await sayfaAc(), yol = dosya("ders & 1.wav", konusmaWav());
  await ver(s, yol); await hazirBekle(s);
  assert.equal(await s.title(), "ders & 1.wav · SessizKes");
  await s.click('.uclu label:has([value="rahat"])');
  await s.locator("#liste .satir .karar").first().click();
  const once = await satirlar(s), e = await etiket(s);
  await s.reload(); await s.waitForSelector("body[data-hazir]");
  await ver(s, yol); await hazirBekle(s);
  assert.deepEqual(await satirlar(s), once);
  assert.equal(await etiket(s), e);
  assert.match(await metin(s, "#uyari"), /daha önce elle yaptığın/);
  await s.click("#uyari button");
  assert.ok((await satirlar(s)).every((x) => x.karar === "Kalsın"));
  assert.deepEqual(sorunlar, []);
  await pencere.close();
});

test("bozulmuş kayıt sayfayı düşürmez", async () => {
  const { s, sorunlar, pencere } = await sayfaAc(), yol = dosya("a.wav", konusmaWav());
  await s.evaluate(() => { localStorage.setItem("sessizkes.ayar", '{"enAz":"x"}'); localStorage.setItem("sessizkes.isler", "[[["); localStorage.setItem("sessizkes.tema", "mor"); });
  await s.reload(); await s.waitForSelector("body[data-hazir]");
  await ver(s, yol); await hazirBekle(s);
  assert.equal(await metin(s, "#o-enAz"), "0,7 sn");
  assert.deepEqual(sorunlar, []);
  await pencere.close();
});

for (const [ad, ayar] of [["telefon", { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true }], ["tablet", { viewport: { width: 820, height: 1100 }, hasTouch: true }], ["dar pencere", { viewport: { width: 1000, height: 700 } }]]) {
  test(`${ad}: hiçbir şey taşmaz, dokunulacak yerler yeterince büyük, yazılar okunur`, async () => {
    for (const colorScheme of ["light", "dark"]) {
      const { s, sorunlar, pencere } = await sayfaAc({ ...ayar, colorScheme });
      const denetle = async () => s.evaluate(() => {
        const sorun = [], en = document.documentElement.clientWidth;
        if (document.documentElement.scrollWidth > en) sorun.push(`yatay kayma ${document.documentElement.scrollWidth}`);
        const isik = (c) => { const [r, g, b] = c.map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
        const renk = (y) => { const m = y.match(/[\d.]+/g)?.map(Number); return m && { c: m.slice(0, 3), a: m[3] ?? 1 }; };
        for (const e of document.querySelectorAll("button, h1, h2, p, label > span, output, small, .aralik, .boy, strong")) {
          const k = e.getBoundingClientRect();
          if (!k.width || getComputedStyle(e).visibility === "hidden" || e.closest("#bildirim, #birak")) continue;
          if (k.right > en + 1 || k.left < -1) sorun.push(`taşan: ${e.textContent.trim().slice(0, 30)}`);
          if (e.tagName === "BUTTON" && (k.height < 30 || k.width < 30)) sorun.push(`küçük düğme: ${e.id || e.textContent}`);
          if (!e.textContent.trim() || e.disabled || e.closest(":disabled, .cep, .etiket")) continue;
          let z = e, arka;
          while (z && !(arka = renk(getComputedStyle(z).backgroundColor))?.a) z = z.parentElement;
          if (!arka || arka.a < 1) continue;
          const a = isik(renk(getComputedStyle(e).color).c), b = isik(arka.c), oran = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
          if (oran < 4.5) sorun.push(`soluk yazı ${oran.toFixed(1)}: ${e.textContent.trim().slice(0, 30)}`);
        }
        return [...new Set(sorun)];
      });
      assert.deepEqual(await denetle(), []);
      await ornekAc(s);
      await s.locator("#liste .satir .aralik").nth(1).click();
      await s.click("#elle");
      assert.deepEqual(await denetle(), [], colorScheme);
      assert.deepEqual(sorunlar, []);
      await pencere.close();
    }
  });
}

test("tema düğmesi seçimi hatırlar", async () => {
  const { s, pencere } = await sayfaAc({ colorScheme: "light" });
  await s.click("#tema"); await s.click("#tema");
  assert.equal(await metin(s, "#tema-ad"), "Koyu");
  await s.reload();
  assert.equal(await s.getAttribute("html", "data-tema"), "koyu");
  await pencere.close();
});
