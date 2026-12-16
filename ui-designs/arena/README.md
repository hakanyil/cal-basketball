# Arena — CAL Basketball arayüz tasarımı

Mevcut sitenin (`static/`) aynı sayfalarını, aynı veriyi ve aynı hesapları kullanan, koyu mor zeminli, cam kartlı
ve her sayfasında three.js sahnesi olan bir tasarım önerisi. Bu klasör ana uygulamadan bağımsızdır: `static/` ve
`app/` içinde hiçbir dosyaya dokunmaz. Siteye alınması Hakan'a bırakılmıştır (bkz. "Siteye alma").

## Çalıştırma

Adım adım kurulum ve sorun giderme: [KURULUM.md](KURULUM.md).

1. Ana uygulamayı aç: kök klasörde `baslat.bat` → `http://127.0.0.1:8770`.
2. Bu klasörde `onizle.bat` → `http://127.0.0.1:8777`.

`preview_server.py` bu klasördeki dosyaları sunar ve `/api/` isteklerini ana uygulamaya iletir (gelecek maç
oluşturma, düzenleme ve silme dahil). Ana uygulama kapalıysa sayfalar "Sayfa yüklenemedi" gösterir: klasörde veri
kopyası ya da demo verisi yoktur, sayıların tamamı veritabanından gelir.

Portlar: ana uygulama 8770, `v1-cinema-scroll` 8775, `v2-multipage-site` 8776, Arena 8777.

## Tasarım fikri

- **Zemin:** `#0e0a1a`, sağ üstten mor bir ışıma (`radial-gradient`). Vurgu rengi kehribar `#ffb224`.
- **Cam kartlar:** kartlar yarı saydamdır (`rgba(30, 21, 52, 0.74)`) ve arkasını bulandırır (`backdrop-filter: blur(12px)`).
  Köşe yarıçapı 20 px, yumuşak gölge.
- **Arka plan:** her sayfada, içeriğin arkasında üzerinde site logosu olan beş basketbol topu yavaşça döner ve
  sayfa kaydırıldıkça yer değiştirir (opaklık 0,22; tıklamayı engellemez).
- **Takım renkleri veridir:** Siyah `#111`, Beyaz `#fff`. Tasarım bunları değiştirmez.
- **Yazı:** başlıklar Barlow Condensed, metin Inter (ikisi de `fonts/` içinde, dosya olarak).
- **Hareket:** sayfa açılışında bölümler sırayla yükselerek girer, çubuklar dolar, 3B sütunlar ve podyum yükselir.
  `prefers-reduced-motion` açıksa canlandırma oynamaz, 3B sahneler tek kare çizilir.

## Sayfalar

| Sayfa | Düzen | 3B sahne |
|-------|-------|----------|
| `index.html` (Ana sayfa) | Son maçın skoru ve özeti, haftanın oyuncusu, liderler, galibiyet oranı, geçmiş maçlar. Eski "Genel bakış" bu sayfayla birleşti; `genel.html` buraya yönlenir | Son maçın kadrosuyla 3B saha: oyuncu figürleri, isim etiketleri, paslaşan top. Sürükleyince döner |
| `maclar.html` | Üstte gelecek maç (saha, saat, diziliş, güç farkı), altında oynanan maçlar | Yalnızca arka plan topları |
| `mac.html` | Skor, maçın hikâyesi, skor akışı; altta sekmeler: Yıldızlar, Takımlar, Box score, İkililer (`?sekme=`). Sağda video, anahtar anlar, çeyrek filtresi | Çeyrek skorları 3B sütunlar olarak |
| `oyuncu.html` | Üstte oyuncu şeridi (çipler); sekmeler: Özet, Şut, Rekorlar, Maçlar (`?sekme=`) | Kaide: ortada oyuncu figürü (maç başı sayı), yanlarında ribaund ve asist blokları |
| `istatistik.html` | Kategori ve toplam/ortalama seçimi; ilk üç podyumda, kalanlar listede | 3B podyum: 2-1-3 sırasıyla basamaklar ve figürler |
| `karsilastir.html` | Oyuncu–oyuncu ve maç–maç | Oyuncu modunda iki figür; yükseklik maç başı sayıya göre |

Telefonda (900 px altı) bölümler alt sekme çubuğundadır; 3B sahneler dar ekrana göre kadrajlanır.

## Dosyalar

```
arena/
├── README.md  onizle.bat  preview_server.py
├── index.html  genel.html  maclar.html  mac.html  oyuncu.html  istatistik.html  karsilastir.html
├── css/        ← base.css: renk değişkenleri, Arena kuralları, canlandırmalar; sayfa başına bir dosya
├── fonts/  img/
├── vendor/     ← echarts.min.js, three.module.min.js (r170); CDN yok
└── js/
    ├── theme-boot.js          ← html'e data-theme='arena' koyar (sayfa çizilmeden)
    ├── data.js  format.js …   ← ana siteyle aynı
    ├── stats/                 ← hesaplar; ana siteyle aynı (teams.js'te "önceki maçtan farklı böl" eklendi)
    ├── charts/                ← ECharts ayarları; renkleri CSS değişkenlerinden okur
    ├── components/
    │   ├── page.js            ← başlık, sonraki maç şeridi, 3B modülünün yüklenmesi, açılış canlandırması
    │   ├── scene3d.js         ← arka plan topları, podyum, sütunlar (three.js)
    │   └── court3d.js         ← ana sayfadaki 3B saha (three.js; açılamazsa SVG saha kalır)
    └── pages/                 ← her sayfanın giriş dosyası
```

Kurallar ana siteyle aynıdır: build adımı yok, ES modülleri, göreli adresler, hesaplar `js/stats/` içinde saf
fonksiyonlar, kullanıcıya görünen metin Türkçe.

## three.js sahneleri

`js/components/scene3d.js` üç şey dışa verir; hepsi kendi `<canvas>`'ını kurar, boyut değişimini ve görünürlüğü
izler (ekranda değilken çizmez):

- `startBackdrop()`: arka plan topları. Top dokusu tuvale çizilir: dikişler ve `img/logo-mark.png`.
- `startPodium3d(kutu, aria)` → `[{ name, value, height, team?, accent? }]` alan fonksiyon. İstatistik podyumu,
  oyuncu kaidesi ve karşılaştırma figürleri bununla çizilir.
- `startBars3d(kutu, aria)` → `[{ label, bars: [{ value, text, team?, accent? }] }]` alan fonksiyon. Maç
  sayfasındaki çeyrek sütunları.

Sayfalar bunları `page.js`'teki `scene3d(tür, eleman, aria)` ile çağırır: modül sonradan yüklenir, o ana kadar
gelen son veri saklanır. Boş liste verilirse sahne gizlenir.

Renkler CSS değişkenlerinden okunur (`--court`, `--court-line`, `--accent`, `--team-a`, `--team-b`, `--ring`).
Etiketler tuvale yazılıp sprite olarak basılır; sahne dönerken kutuların arkasında kalmasın diye derinlik sınaması
kapalıdır. WebGL bağlamı düşerse tuval kaldırılır; ana sayfada SVG saha geri gelir.

## Ana siteye göre farklar

Görünüm dışında şunlar değişti:

- **Ana sayfa + Genel bakış birleşti.** Menüde ilk bağlantı "Ana sayfa"dır.
- **Maç sayfası sekmeli:** Yıldızlar (öne çıkanlar), Takımlar, Box score, İkililer. Çeyrek filtresi yalnızca
  süzdüğü üç sekmede görünür; Yıldızlar bütün maçı gösterir.
- **Oyuncu sayfası:** açılır liste yerine oyuncu şeridi; içerik dört sekmede.
- **İstatistik:** ilk üç podyumda.
- **Telefon:** menü alt sekme çubuğunda.

Şu iki değişiklik ana sitede (`static/`) de vardır, tasarımdan bağımsızdır:

- Gelecek maç düzenleyicisinde "Dengeli takım oluştur" düğmesi.
- Maç sayfasında sağ sütunun, yapışkan "Sonraki maç" şeridinin altına girmesi düzeltmesi.

## Siteye alma

Sayfa adları, sorgu parametreleri, `js/stats/` ve `/api/data.json` biçimi aynı olduğu için bu klasör `static/`
yerine konabilir: `preview_server.py`, `onizle.bat` ve bu dosya dışındakiler kopyalanır. FastAPI tarafında
değişiklik gerekmez. `tests/` içindeki hesap testleri `js/stats/` üzerinden koştuğu için aynı kalır.

Başka temalarla yan yana yaşatılacaksa: bütün Arena kuralları `css/base.css` içinde `[data-theme='arena']`
seçicisiyle yazılıdır, 3B modül de yalnızca bu değer varken yüklenir (`page.js` → `with3d`). `theme-boot.js`
değeri sabit koyar; seçim eklenecekse değişecek tek yer orasıdır.

## Bilinen eksikler

- YouTube videosunun oynaması yalnızca kullanıcının tarayıcısında görüldü; otomatik testi yok.
- Gerçek telefonda performans ölçülmedi (masaüstünde ve 375 px genişlikte tarayıcıda denendi).
- Arka plan topları yer yer yazının arkasına denk gelir; kartsız alanlarda okunurluğu azaltabilir.
- Video üstündeki etiket, YouTube'un kendi başlığıyla üst üste biner.
- 3B çeyrek sütunları çeyrek filtresine bağlı değildir.
