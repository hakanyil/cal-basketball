# Basket İstatistik Sitesi — Claude Code Bağlamı

## 1. Amaç

Arkadaş grubunun haftalık basket maçlarının istatistiklerini gösteren web sitesi.
Veriyi, kardeş proje olan kayıt tool'u üretir:
`C:\Users\hkany\Desktop\python\basketball_stats` (şeması: `db/schema.sql`, bağlamı: `CLAUDE.md`).

- Bu site istatistik verisini **yalnızca okur**. Maç ve olay girişi kayıt tool'unda yapılır.
  Tek istisna gelecek maç planıdır (V-4): yerel sitede oluşturulur, sitenin kendi tablolarına yazılır.
- Önce yerelde çalışır. Sonraki hedef internette yayınlamaktır.
- Kayıt tool'unun koduna ve şemasına, kullanıcı istemeden dokunulmaz.

---

## 2. Kararlar

**Kullanıcıyla netleşti**

| #   | Konu         | Karar                                                                      |
|-----|--------------|----------------------------------------------------------------------------|
| W-1 | Teknoloji    | FastAPI + build adımsız HTML/CSS/vanilla JS (ES modülleri) + ECharts         |
| W-2 | Yayın        | Önce yerel, sonra internet                                                 |
| W-3 | İstatistikler | Eldeki veriden hesaplanabilen genel basketbol istatistikleri (Bölüm 5)     |
| W-4 | React        | Şimdi yok. İleride geçilebilmesi için Bölüm 3'teki kurallara uyulur         |
| W-5 | Görsel tasarım | `Siyah Beyaz basketbol istatistikleri.html`: siyah zemin, turuncu vurgu (`#E8642A`), telefon ve masaüstü düzeni. Sayılar tasarımdaki örneklerden değil DB'den gelir |

**Varsayılan olarak seçildi** (kullanıcı değiştirebilir)

| #   | Konu             | Karar                                                                  |
|-----|------------------|------------------------------------------------------------------------|
| V-1 | Yayın biçimi     | Salt okunur statik kopya. PostgreSQL internete açılmaz                   |
| V-2 | Bitmemiş maçlar  | Maç sayfasında görünür; ortalama, sıralama ve rekorlara katılmaz         |
| V-3 | Port             | `127.0.0.1:8770` (8765 kayıt tool'unun, 8766 başka bir programın)        |
| V-4 | Gelecek maç      | Yerelde oluşturulur, düzenlenir (15 Aralık 2026). Sitenin kendi tabloları; yayında yalnızca görünür. Sonraki maç şeridi her sayfanın en üstünde yapışkan; sayaç saniyeli, takvim yaprağı rakamlı |

**Yayın (12 Aralık 2026):** linki bilen herkes girer, giriş kontrolü yoktur
(`index.html` yalnızca karşılama sayfasıdır). Arama motorlarına kapalıdır
(`_headers`). Alan adı alınmaz; Cloudflare Workers (statik dosyalar),
proje adı `cal-basketball`, `….workers.dev` adresi, panelden **New deployment**
ile elle yükleme.

---

## 3. Mimari

```
PostgreSQL ──(salt okunur)──> FastAPI ──> /api/data.json ──> tarayıcı: stats → charts/components → sayfa
```

Veri küçüktür (maç başına ~300 olay, yılda ~15 bin). Bu yüzden ham veri tek JSON
olarak yüklenir, bütün hesaplar ve filtreler tarayıcıda çalışır.

**Uyulacak kurallar** (React'e geçişi ve statik yayını mümkün kılar):

1. FastAPI yalnızca JSON ve statik dosya sunar, HTML üretmez. Tek yazma, planlanan maç
   uçlarıdır (`/api/planned-games`): yalnızca yerel adresten (`127.0.0.1`, `localhost`) çağrılır.
2. Hesaplar `static/js/stats/` altındadır: saf fonksiyonlar, DOM'a ve ECharts'a dokunmaz.
3. Her grafik ve kart ayrı bir fonksiyondur. Grafik fonksiyonları ECharts `option` nesnesi döndürür.
4. Bir istatistiğin formülü tek yerde tanımlanır, sayfalarda tekrar yazılmaz.
5. Bütün adresler görelidir ve sayfalar sorgu parametresi kullanır (`mac.html?id=1`).
   Böylece `static/` ile `api/data.json` kopyalanınca site sunucusuz da çalışır.
6. ECharts projeye dosya olarak eklenir, CDN'den yüklenmez.

**Klasör yapısı**

```
basketball_web/
├── CLAUDE.md
├── requirements.txt
├── .env / .env.example     ← DB bağlantısı; .env git'e girmez
├── baslat.bat
├── yayinla.bat             ← statik kopyayı `yayin/` klasörüne üretir (git'e girmez)
├── db/gelecek_mac.sql      ← sitenin kendi tabloları (planlanan maç); açılışta kendiliğinden kurulur
├── app/
│   ├── main.py             ← /api/data.json + statik dosyalar
│   ├── config.py
│   ├── export.py           ← statik kopya
│   └── db.py               ← salt okunur bağlantı, ham verinin okunması; planlanan maç yazma
├── static/
│   ├── index.html  genel.html  maclar.html  mac.html  oyuncu.html  istatistik.html  karsilastir.html
│   ├── css/  fonts/  img/
│   ├── vendor/echarts.min.js
│   └── js/
│       ├── data.js         ← veriyi yükler
│       ├── stats/          ← hesaplar
│       ├── charts/         ← ECharts ayarları
│       ├── components/     ← kart, tablo, filtre
│       └── pages/          ← her sayfanın giriş dosyası
└── tests/
```

**Çalıştırma:** `baslat.bat` → `http://127.0.0.1:8770`

**Yayınlama:** `yayinla.bat` → `yayin/` klasörü Cloudflare'e yüklenir.

**Test:** `.venv\Scripts\python -m pytest` (DB açık olmalı; hesap testi kurulu Edge'i
kullanır, `requirements-dev.txt` gerekir).

---

## 4. Veri

Tablolar: `players`, `games`, `game_players`, `events`. Takımlar `A` / `B` koduyla
tutulur; görünen isimler `games.team_a_name` / `team_b_name` (varsayılan Siyah / Beyaz).

Sitenin kendi tabloları (`db/gelecek_mac.sql`): `planned_games` (saha, `starts_at`) ve
`planned_game_players` (oyuncu, takım, maça özel pozisyon 1–5 ve kaptan; takım başına en çok bir kaptan). Sahanın Google Maps bağlantısı
(`maps_url`) isteğe bağlıdır; yalnızca Google Maps adresleri kabul edilir, yoksa saha adıyla arama açılır. Kayıt tool'unun tablolarına dokunmaz. Planlanan maç,
başlangıcından 3 saat sonra listeden düşer. `data.json`'daki `editable: true` yalnızca yerel
sunucudan gelir; yayın kopyasında yoktur ve oluştur/düzenle düğmeleri gizlenir.

Olay türleri: `fg2_made`, `fg2_miss`, `fg3_made`, `fg3_miss`, `assist`,
`off_rebound`, `def_rebound`, `steal`, `turnover`, `block`.

**Dikkat edilecekler**

- **Olaylar `video_time_sec` ile sıralanır**, eşitlikte `id` ile. `created_at` veya `id`
  tek başına maç sırasını vermez, çünkü bazı olaylar sonradan eklenebiliyor.
- `video_time_sec` ve `quarter` `NULL` olabilir. Süresi olmayan olay toplamlara katılır;
  skor akışına ve eşleştirmeye katılmaz. Böyle olay varsa sayfada belirtilir.
- `video_time_sec` oyun saati değil **video** süresidir, çeyrek aralarını da içerir.
- `quarter` 5 ve üzeri uzatmadır.
- `players.active = false` olan oyuncuların geçmiş istatistikleri gösterilmeye devam eder.
- Bağlantı `default_transaction_read_only=on` ile açılır. Yazma bağlantısı yalnızca `db.py`'deki
  planlanan maç fonksiyonlarında açılır.

---

## 5. İstatistikler

Kısaltmalar: FGM/FGA = toplam isabet/deneme, 3PM/3PA = 3'lük isabet/deneme,
ORB/DRB = hücum/savunma ribaundu, TOV = top kaybı.
Payda 0 ise değer `null` olur ve "–" gösterilir, 0 yazılmaz.
Birden çok maçın yüzdesi toplamlardan hesaplanır, maç yüzdelerinin ortalaması alınmaz.

### 5.1 Oyuncu

| Grup    | İstatistik              | Tanım                                                                  |
|---------|-------------------------|------------------------------------------------------------------------|
| Temel   | PTS, REB (ORB/DRB), AST, STL, BLK, TOV | Toplam ve maç ortalaması (kadroda olduğu maç sayısına bölünür) |
| Şut     | 2P%, 3P%, FG%           | isabet / deneme                                                        |
| Şut     | eFG%                    | (FGM + 0.5 × 3PM) / FGA                                                |
| Şut     | Şut başına sayı         | PTS / FGA                                                              |
| Şut     | 3'lük deneme oranı      | 3PA / FGA                                                              |
| Verim   | EFF                     | PTS + REB + AST + STL + BLK − (FGA − FGM) − TOV                        |
| Verim   | Game Score (yaklaşık)   | PTS + 0.4×FGM − 0.7×FGA + 0.7×ORB + 0.3×DRB + STL + 0.7×AST + 0.7×BLK − TOV |
| Verim   | AST/TOV                 | AST / TOV                                                              |
| Pay     | Sayı, şut, asist payı   | oyuncunun değeri / oynadığı maçlarda takımının toplamı                    |
| Başarı  | Double / triple-double  | PTS, REB, AST, STL, BLK içinden 2 / 3 tanesi ≥ 10                       |
| Başarı  | Kişisel rekorlar        | Her temel istatistikte tek maçın en yükseği                             |
| Başarı  | Galibiyet oranı         | galibiyet / biten maç                                                  |

### 5.2 Takım ve maç

| İstatistik              | Tanım                                                                         |
|-------------------------|-------------------------------------------------------------------------------|
| Pozisyon (tahmini)      | Takım için FGA − ORB + TOV; maçta iki takımın ortalaması kullanılır             |
| Hücum verimliliği       | 100 × PTS / pozisyon                                                          |
| Top kaybı oranı         | TOV / (FGA + TOV)                                                             |
| Hücum ribaundu oranı    | ORB / (ORB + rakip DRB)                                                       |
| Asistli basket oranı    | AST / FGM                                                                     |
| Skor akışı              | İsabetlerin süre sırasıyla birikimli toplamı                                    |
| Seri                    | Bir takımın, rakip sayı atmadan üst üste attığı sayı                            |
| En büyük fark           | Her takım için ayrı, skor ve süresiyle                                         |
| Liderlik değişimi       | Öndeki takımın değişmesi; aradaki beraberlik tek başına sayılmaz                 |
| Çeyrek skorları         | İsabetlerin `quarter` değerine göre toplamı                                     |

### 5.3 İkili ilişkiler

DB'de bu bağlantılar kayıtlı değildir, video süresinden çıkarılır.

- **Kim kime asist yaptı:** asist ↔ aynı takımdan başka bir oyuncunun isabeti.
- **Kim kimden top çaldı:** top çalma ↔ rakibin top kaybı.

Kural: süre farkı en fazla 5 saniye. En yakın çiftten başlanır, her olay en çok bir
kez eşleşir. Eşleşmeyenler tahmin edilmez, sayısı belirtilir.
İlk maçta 28/28 asist ve 34/34 top çalma eşleşti.

### 5.4 Hesaplanamayanlar

Verisi kaydedilmediği için siteye eklenmez:
- Sahada kalma süresi gerektirenler: +/-, dakika başına değerler, PER, USG%.
- Serbest atış ve faul istatistikleri. Game Score bu yüzden yaklaşıktır. TS% de
  eFG% ile aynı çıkacağı için gösterilmez.
- Şut haritası (atışın yeri kaydedilmiyor).

### 5.5 Doğrulama değerleri

9 Aralık 2026 maçının (`game_id = 1`) DB'den hesaplanan değerleri. Hesap kodu bunlarla
test edilir. Maç kayıt tool'unda düzeltilirse bu değerler de yenilenmelidir.

| Takım     | Skor | Çeyrekler     | FGM/FGA | eFG% | ORB (ORB%)  | TOV (TOV%)  | AST (AST/FGM) | Hücum ver. |
|-----------|------|---------------|---------|------|-------------|-------------|---------------|------------|
| A (Siyah) | 61   | 18, 15, 8, 20 | 28/85   | 35.9 | 21 (50.0)   | 16 (15.8)   | 18 (64.3)     | 79.2       |
| B (Beyaz) | 49   | 13, 8, 14, 14 | 24/58   | 42.2 | 10 (43.5)   | 26 (31.0)   | 10 (41.7)     | 63.6       |

Pozisyon: A 80, B 74, ortalama 77. Liderlik değişimi: 1. En büyük fark: A 13 (48-35), B 2 (0-2).
En uzun seri: B 10-0 (3. çeyrek).

| Oyuncu   | Takım | PTS | REB | eFG% | EFF | Game Score |
|----------|-------|-----|-----|------|-----|------------|
| Bartu    | A     | 25  | 5   | 40.3 | 7   | 6.9        |
| BatuG    | A     | 16  | 16  | 34.8 | 21  | 15.2       |
| Deniz    | B     | 24  | 12  | 63.2 | 31  | 21.0       |
| Serdar   | B     | 2   | 7   | 9.1  | −5  | −5.5       |

---

## 6. Sayfalar

| Sayfa         | İçerik                                                                          |
|---------------|---------------------------------------------------------------------------------|
| Giriş         | Karşılama ekranı (`index.html`)                                                  |
| Genel bakış   | Son maç, haftanın oyuncusu (son maçın en verimlisi), liderler, son maçlar         |
| Maçlar        | Bütün maçlar yeniden eskiye: tarih, skor, iki takımın kadrosu, maçın sayı, asist, ribaund, top çalma, blok ve EFF liderleri |
| Maç           | Skor, box score, skor akışı, çeyrekler, takım karşılaştırması, asist ve top çalma ilişkileri, olaydan videoya geçiş |
| Oyuncu        | Ortalamalar, form ve gelişim grafiği (son 3 maç), şut, rekorlar, takım arkadaşları, maç listesi |
| İstatistik    | Kategoriye göre sıralama; toplam / ortalama seçimi                                |
| Karşılaştırma | Oyuncu–oyuncu ve maç–maç                                                        |

Maçlar sayfasının en üstünde **gelecek maç** bölümü vardır: saha, saat, sahada diziliş (pozisyona,
yoksa güce göre; kaptanlar takım adının altında), Siyah/Beyaz kadro ve güç farkı. Yerelde oluştur/düzenle:
2×5 sürüklenebilir kart (pozisyon, kaptan), altında havuz (maçta olmayanlar), Dengele (maç başı Game
Score'a göre tam arama), Dengeli takım oluştur (sıfırdan kurar; takımlar boşsa son maça gelenlerle, son maçın
takımlarından farklı en dengeli bölüşüm). Her sayfanın üstünde sonraki maç şeridi ve sayaç vardır (V-4).

DB'de az maç var (Aralık 2026'da 4). Her sayfa tek maçla da anlamlı görünmelidir. Oyuncu
sayfasındaki gelişim grafiği, tasarıma uyularak tek maçta da gelecek maçların boş
yerleriyle gösterilir.

---

## 7. Yol Haritası

Her adım bitince çalıştığı doğrulanır ve işaretlenir.

- [x] **1. Görsel kararlar:** tema, renkler, sayfa düzenleri (kullanıcıyla)
- [x] **2. İskelet:** FastAPI, salt okunur DB bağlantısı, `/api/data.json`
- [x] **3. Hesaplar:** `stats/` modülleri, Bölüm 5.5 ile test
- [ ] **4. Maç sayfası** (yazıldı; YouTube videosunun oynaması ve ana atlaması gerçek
  tarayıcıda denenmedi. Klip sırası sahte oynatıcıyla doğrulandı)
- [x] **5. Oyuncu sayfası**
- [x] **6. İstatistik ve Genel bakış sayfaları**
- [x] **7. Karşılaştırma sayfası**
- [x] **8. Yayın:** statik kopya, erişim kararı ve ilk yükleme (12 Aralık 2026)
- [x] **9. Gelecek maç:** yerelde oluşturma, dengeli takım önerisi, ana ekran sayacı (15 Aralık 2026)

---

## 8. Kod Kuralları

- Kullanıcıya görünen her metin Türkçe; kod ve değişken isimleri İngilizce.
- Sayılar Türkçe biçimde gösterilir (`%42,2`), tarihler `9 Aralık 2026` biçiminde.
- Şifreler yalnızca `.env` içinde durur, koda veya bu dosyaya yazılmaz.
- SQL her zaman parametrelidir.
- Python'da tip ipuçları kullanılır. Gereksiz soyutlama yapılmaz.
