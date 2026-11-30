# CEPHE — Çok Oyunculu Taktik Nişancı

Tarayıcıda çalışan 3D çok oyunculu nişancı oyunu. Kurulum gerekmez; bilgisayar, Android ve iPhone tarayıcılarında oynanır.

## Oyna

GitHub Pages bağlantısını aç ve ekrana bir kez dokun/tıkla → oyun tam ekrana geçer.

- **Android (Chrome, Samsung Internet, Firefox):** ilk dokunuşta tam ekran + yatay kilit.
- **iPhone:** Apple, Safari'de web sayfalarının tam ekran olmasına izin vermiyor. Tam ekran için Safari'de **Paylaş → Ana Ekrana Ekle**, sonra oyunu ana ekrandaki **CEPHE** simgesinden aç.
- **iPad / bilgisayar:** ilk tıklamada tam ekran. Sağ üstteki düğmeyle tam ekrandan çıkılabilir.

## Dosyalar

| Dosya | Açıklama |
|---|---|
| `index.html` | Oyunun kendisi |
| `three.module.js`, `Sky.js`, `cannon-es.js` | three.js r160 ve cannon-es 0.20.0 (yerel kopya, CDN gerekmez) |
| `manifest.webmanifest`, `*.png` | Ana ekrana eklenebilir uygulama (PWA) ayarları |
| `sw.js` | Önbellek: internet yokken antrenman modu açılır |

Çok oyunculu mod Firebase Realtime Database üzerinden çalışır.
