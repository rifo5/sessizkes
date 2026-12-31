# SessizKes

**10 dakika çektin, yarısında susuyorsun.** Videoyu buraya bırak: konuşmadığın yerleri bulur, keser, kalanı dikip bitmiş MP4 olarak geri verir.

Kayıt bir kot kumaş gibi açılır. Dalga senin sesin, delikler kesilecek yerler. Kesilmiş hâline geçince delikler kapanır, kumaş kısalır, ek yerleri turuncu dikişle görünür. İndirmeden önce kesilmiş hâlini izlersin.

Kurgu programı, FFmpeg ya da üyelik gerekmez. Video bilgisayarından çıkmaz, asıl dosyan değişmez.

![Delikli kot kumaş gibi duran 37 saniyelik ses, düğmeye basınca toplanıp 20 saniyeye iniyor, video sustuğu yerleri atlayarak oynuyor](docs/kullanim.gif)

## Başlat

[Node.js](https://nodejs.org) 20 ya da üstü ve güncel Chrome ya da Edge gerekir.

1. Bu sayfada **Code > Download ZIP** de ve klasörü çıkar.
2. `baslat.bat` dosyasına çift tıkla. Kurulacak paket yok, sayfa hemen açılır.
3. Videoyu ya da ses kaydını cebin üstüne bırak.

Yanında video yoksa **Örnekle dene** de. Örnekteki terzi de sesi de kodla üretildi, gerçek bir kayıt değildir.

## Neler yapıyor

- **Kendi bulur:** Eşiği sen ayarlamazsın. Odanın uğultusunu kayıttan ölçer, ortada klima açılsa da ona uyar.
- **Rahat, Dengeli, Sıkı:** Ders için rahat, Reels için sıkı. Süreyi ve sözün iki yanında kalan payı elle de değiştirebilirsin.
- **Son söz sende:** Her kesimin ek yerini dinle, beğenmediğine **Kalsın** de, ucundan tutup çek ya da saatini yaz. Öksürüğü **Elle kes** ile at. Hepsi geri alınır.
- **"Eee" avı:** Uzayan sesleri sarı iğneyle işaretler. Kendisi kesmez, dinleyip sen karar verirsin.
- **İki sesli kayıt:** OBS'te oyun ve mikrofon ayrıysa hangisini dinleyeceğini seç. İkisi de aynı yerden kesilir, çıkan dosyada ayrı kalır.
- **Kaldığın yer:** Aynı dosyayı yeniden açınca elle yaptığın kesimler durur.
- **Başka programda devam et:** Premiere ve DaVinci için XML, Excel için CSV, FFmpeg için çift tıklanan `.bat` ve hazır komut verir.

<p>
  <img src="docs/masaustu.png" alt="Açık temada video, delikli kumaş, kesim listesi ve ayarlar" width="72%">
  <img src="docs/telefon.png" alt="Dar ekranda koyu tema" width="22%">
</p>

### Klavye

| Tuş | Ne yapar |
|---|---|
| Boşluk | Oynatır, durdurur |
| ← → | 2 saniye sarar |
| Delete | Seçili kesimi geri alır |
| Ctrl+Z, Ctrl+Y | Geri alır, yineler |
| Esc | Seçimi bırakır |

Kumaşta yakınlaşmak için Ctrl tuşuna basıp fare tekerini çevir.

## Sözümü keser mi?

Bilgisayara okutulan 106 saniyelik Türkçe konuşmanın üstüne gürültü bindirip ölçtüm. İçinde kesilmesi gereken 17 sessizlik var, ayar **Dengeli**:

| Arka plan | Sözden kesilen | Bulunan sessizlik |
|---|---|---|
| Sessiz oda | %0 | 17 / 17 |
| Bilgisayar fanı, sesten 25 dB kısık | %0 | 17 / 17 |
| Bilgisayar fanı, 15 dB kısık | %0 | 17 / 17 |
| Mekanik klavye, 20 dB kısık | %0 | 17 / 17 |
| Arkada konuşanlar, 25 dB kısık | %0 | 14 / 17 |
| Arkada konuşanlar, 15 dB kısık | %0 | 4 / 17 |

Emin olamadığı yeri konuşma sayar. Arkada sürekli konuşulan bir kayıtta sözü kesmez ama sessizliği de bulamaz. Tabloyu `araclar/olc.mjs` üretir.

## Ne kadar sürer?

i5-12450H işlemcili, RTX 4050'li dizüstünde ölçüldü:

| Kayıt | Sessizlikleri bulma | Kesip MP4 yapma |
|---|---|---|
| 1080p, 10 dk 40 sn | 3 sn | 2 dk 45 sn |
| 360p, 1 saat | 15 sn | denenmedi |

HDR videoda her kare SDR'ye çevrildiği için kesmek uzar, 1080p'de videonun boyu kadar sürer.

## Dosyaların nereye gidiyor?

Hiçbir yere. Videoyu tarayıcının kendisi açar ve keser, `baslat.bat` yalnızca sayfayı verir. Sayfa kendi bilgisayarına (`127.0.0.1`) açılır, ağdaki başka cihazlar göremez. İnternete bağlanması [CSP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP) ile kapalıdır.

Tarayıcıda yalnızca son ayarların ve elle yaptığın kesimler saklanır. Tarayıcının site verilerini silince onlar da gider.

## Sınırları

- **Gerçek bir insanın kaydıyla denenmedi.** Ölçümler bilgisayar sesi ve üretilmiş gürültüyle yapıldı. Fısıltıyla biten cümlelerde ya da yankılı odada sonuç farklı olabilir. Söz kesildiğini duyarsan **Rahat**'a geç.
- **Premiere ve DaVinci Resolve'da açıp denemedim.** XML'i OpenTimelineIO doğru okudu. DaVinci videonun yerini sorarsa asıl dosyayı göster.
- Altta sürekli müzik varsa sessizlik bulunamaz. Müziği kestikten sonra ekle.
- "Eee" işareti yanılır, uzatarak söylediğin bir sözü de işaretleyebilir. Yalnızca kodla üretilmiş sesle denendi.
- Görüntü yeniden kodlanır. **Asıl kalitede** seçiliyken fark gözle zor seçilir ama dosya bire bir aynı değildir.
- iPhone'un HEVC ve HDR biçimi FFmpeg'in ürettiği dosyalarla denendi, telefondan çıkmış dosyayla denenmedi. HEVC'yi ekran kartın çözemiyorsa program bunu söyler. HDR normal renge çevrilir, tonlar biraz oynar.
- MP4, MOV, MKV, WebM, MP3, M4A, WAV, FLAC, OGG ve Opus denendi. AVI açılmaz, DTS sesi çözülmez.
- Altyazılar ve ikinci görüntü izi çıkan dosyaya geçmez.
- Telefondan açılmaz: tarayıcılar video kodlamaya evdeki ağdan açılan sayfada izin vermiyor. Pencereyi daraltırsan sayfa telefon boyuna uyar.
- Chrome 159 ve Edge 159'da, Windows 11'de denendi. Firefox ve Safari denenmedi.

## Nasıl çalışıyor

1. **`web/isci.js`** arka planda sesi çözer, her 10 milisaniyenin gürlüğünü ölçer. Sonra videoyu keser.
2. **`cekirdek/sessiz.js`** gürültü tabanını kaydın kendisinden bulur, eşiği onun üstüne kurar. 70 milisaniyeden kısa tıkları konuşma saymaz.
3. **`cekirdek/kesim.js`** sessizlikleri senin eklediklerinle birleştirir, kesimleri karelere oturtur. Ses ile görüntü bu yüzden kaymaz.
4. **`cekirdek/dikis.js`** ek yerlerinde sesi 10 milisaniye üst üste bindirir, tık sesi çıkmaz.
5. **`oynatici.js`** önizlemede iki video kullanır. Biri oynarken öteki sıradaki parçanın başında bekler.
6. **`kumas.js`** kumaşı çizer.

Çözme ve kodlama tarayıcının [WebCodecs](https://developer.mozilla.org/en-US/docs/Web/API/WebCodecs_API) özelliğiyle, dosya okuma ve yazma [Mediabunny](https://mediabunny.dev) ile yapılır ([lisansı](web/kutuphane/LICENSE.txt)). Arayüz çatısız JavaScript. Yazı tipleri Zilla Slab ve Instrument Sans ([lisansı](web/yazitipi/LICENSE.txt)).

## Geliştirme

```bash
npm install
npm test
```

59 test bir dakika kadar sürer ve kurulu Chrome'u ya da Edge'i kullanır. Yalnızca Edge için: `SESSIZKES_TARAYICI=msedge`. FFmpeg gerektiren testler, `SESSIZKES_FFMPEG` ile `ffmpeg.exe`'nin yeri verilmezse atlanır. Testlerdeki bütün ses ve görüntüler kodla üretilir.

`npm run ornek` örnek videoyu, `node araclar/goruntu-yap.mjs` bu sayfadaki görüntüleri yeniden üretir.

## Sırada ne var

- Birden çok videoyu sıraya koymak
- Sessizliği kesmek yerine hızlandırmak
- Kesilmiş videoya uyan altyazı dosyası
