# Arena — kolay kurulum

Arena, sitenin kendi verisini kullanan ayrı bir önizlemedir. Asıl siteye (`static/`, `app/`) dokunmaz; istenince
klasör silinir, başka hiçbir şey değişmez.

## Gerekenler

- Sitenin zaten çalıştığı bilgisayar (Python, `.venv`, `.env`, PostgreSQL açık). Ek paket kurulmaz:
  önizleme sunucusu yalnızca Python'un standart kütüphanesini kullanır.
- WebGL açık bir tarayıcı (güncel Chrome, Edge, Firefox).

## Adımlar

1. Dalı al:

   ```
   git fetch origin
   git switch feature/ui-designs
   ```

   (PR merge edildiyse `main` yeterlidir.)

2. Siteyi aç: kök klasörde `baslat.bat`. `http://127.0.0.1:8770` açılmalı.

3. Arena'yı aç: `ui-designs\arena\onizle.bat`. Tarayıcıda `http://127.0.0.1:8777` açılır.

İki pencere de açık kalmalıdır. Kapatmak için pencerede `Ctrl+C`.

## Olmadıysa

| Belirti | Neden | Çözüm |
|---------|-------|-------|
| "Sayfa yüklenemedi" | Asıl site (8770) kapalı | 2. adımı yap, sayfayı yenile |
| `onizle.bat` hemen kapanıyor | 8777 başka programda | `preview_server.py` içinde `PORT` değerini değiştir |
| 3B saha yok, düz çizim var | WebGL kapalı ya da düştü | Tarayıcıda donanım hızlandırmayı aç; sayfa SVG sahayla çalışmaya devam eder |
| Gelecek maç bölümü boş | Asıl sitede gelecek maç özelliği yok | *Gelecek maç* PR'ı merge edilmiş bir dalda çalıştır |

## Telefondan bakmak

`preview_server.py` yalnızca `127.0.0.1` dinler; telefondan açılmaz. Telefon görünümü için tarayıcıda
geliştirici araçlarından dar ekran seçilir (900 px altı telefon düzenidir).

Tasarımın ayrıntısı ve siteye alma adımları: [README.md](README.md).
