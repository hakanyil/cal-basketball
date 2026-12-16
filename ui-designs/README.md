# CAL Basketball — 3B UI/UX Tasarım Taslakları

İki farklı 3B tasarım yaklaşımı burada birbirinden ve ana uygulamadan (`static/`, `app/`) tamamen bağımsız olarak saklanır. Her ikisi de ana uygulama `127.0.0.1:8770`'te açıkken canlı veritabanını (`/api/data.json`) otomatik okur; kapalıysa yerleşik demo verisiyle çalışır.

## 1. `v1-cinema-scroll/` (Port `8775`)
- **Konsept:** Sosyal medya / Awwwards tarzı tam ekran sabit 3B sahne, kaydırmayla (scroll) 6 sinematik kamera geçişi.
- **Başlatma:** `v1-cinema-scroll\onizle.bat` → `http://127.0.0.1:8775`

## 2. `v2-multipage-site/` (Port `8776`)
- **Konsept:** Mevcut sitenin 5 sekmeli yapısını ve kullanıcı alışkanlığını koruyan, her sayfasında kendi etkileşimli 3B vitrinini barındıran tam 6 sayfalık web sitesi (`index.html`, `maclar.html`, `mac.html`, `oyuncu.html`, `istatistik.html`, `karsilastir.html`).
- **Başlatma:** `v2-multipage-site\onizle.bat` → `http://127.0.0.1:8776`

## 3. `arena/` (Port `8777`)
- **Konsept:** Mevcut sitenin birebir sayfaları ve hesapları; koyu mor zemin, cam kartlar, her sayfada three.js sahnesi (ana sayfada 3B saha, istatistikte podyum, oyuncuda kaide, maçta çeyrek sütunları, arkada logolu toplar). Demo verisi yoktur: ana uygulama açık olmalıdır.
- **Başlatma:** `arena\onizle.bat` → `http://127.0.0.1:8777`
- **Ayrıntı:** `arena/README.md`

> İki taslağın portları farklı olduğu için ikisini aynı anda açıp yan yana kıyaslayabilirsin.
