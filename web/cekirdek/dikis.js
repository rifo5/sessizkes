// Sesin ek yerlerini birleştirir. Parçalar uç uca konursa "tık" duyulur,
// bu yüzden biten parçanın 10 milisaniyesi başlayanın altında sönerek devam eder.
export const GECIS = 0.01;

export class SesDikici {
  /** yaz(planlar, örnekSayısı): sıradaki ses parçasını alır */
  constructor(kanal, hiz, yaz) {
    Object.assign(this, { kanal, hiz, yaz, kuyruk: null });
    this.x = Math.round(GECIS * hiz);
    this.cikan = 0;
  }

  /** Bir parçayı ekler. oku(baş, son): [baş, son) örneklerini sırayla veren üreteç. */
  async parca(bas, son, sonuncu, oku) {
    const { hiz, kanal, x } = this;
    const s = Math.round(bas * hiz);
    // Yuvarlama artıkları birikmesin: uzunluk, çıkıştaki yere göre bulunur
    this.sure = (this.sure ?? 0) + (son - bas);
    const boy = Math.round(this.sure * hiz) - this.cikan;
    const onceki = this.kuyruk;
    const giris = (i) => (onceki && i < x ? Math.sin((i + 0.5) / x * Math.PI / 2) : 1);
    // Parça geçişten kısaysa öncekinin sönmesi bu parçada bitmez, bir sonrakine devreder
    const kuyruk = sonuncu ? null : Array.from({ length: kanal }, (_, k) => { const y = new Float32Array(x); if (onceki && boy < x) y.set(onceki[k].subarray(boy)); return y; });
    let yer = 0;
    for await (const planlar of oku(s, s + boy + (sonuncu ? 0 : x))) {
      const n = planlar[0].length, ana = Math.max(0, Math.min(n, boy - yer));
      for (let k = 0; k < kanal; k++) {
        const p = planlar[k];
        if (onceki) for (let i = 0; i < ana && yer + i < x; i++) p[i] = p[i] * giris(yer + i) + onceki[k][yer + i];
        if (kuyruk) for (let i = ana; i < n; i++) {
          const j = yer + i - boy;
          kuyruk[k][j] += p[i] * giris(yer + i) * Math.cos((j + 0.5) / x * Math.PI / 2);
        }
      }
      if (ana) await this.yaz(planlar.map((p) => p.subarray(0, ana)), ana);
      yer += n;
    }
    this.cikan += boy;
    this.kuyruk = kuyruk;
  }
}
