# CEPHE — Çok Oyunculu Taktik Nişancı

Tarayıcıda çalışan 3D çok oyunculu nişancı oyunu. Kurulum gerekmez; bilgisayar, Android ve iPhone tarayıcılarında oynanır.

## Oyna

**Ana adres:** https://cephe-phi.vercel.app (GitHub Pages adresi de aynı sunucuya bağlanır)


GitHub Pages bağlantısını aç ve ekrana bir kez dokun/tıkla → oyun tam ekrana geçer.

- **Android (Chrome, Samsung Internet, Firefox):** ilk dokunuşta tam ekran + yatay kilit.
- **iPhone:** Apple, Safari'de web sayfalarının tam ekran olmasına izin vermiyor. Tam ekran için Safari'de **Paylaş → Ana Ekrana Ekle**, sonra oyunu ana ekrandaki **CEPHE** simgesinden aç.
- **iPad / bilgisayar:** ilk tıklamada tam ekran. Sağ üstteki düğmeyle tam ekrandan çıkılabilir.

## Dosyalar

| Dosya | Açıklama |
|---|---|
| `index.html` | Oyunun kendisi |
| `three.module.js`, `Sky.js`, `GLTFLoader.js`, `SkeletonUtils.js`, `RoundedBoxGeometry.js`, `RoomEnvironment.js`, `BufferGeometryUtils.js`, `cannon-es.js` | three.js r160 ve cannon-es 0.20.0 (yerel kopya, CDN gerekmez) |
| `manifest.webmanifest`, `*.png` | Ana ekrana eklenebilir uygulama (PWA) ayarları |
| `soldier.glb` | Asker modeli ve animasyonları |
| `w_*.glb` | Ateşli silah ve patlayıcı modelleri (CC0) |
| `m_*.glb` | Yakın dövüş silahı modelleri (CC0) |
| `sw.js` | Önbellek: internet yokken antrenman modu açılır |

## Neler var

- **Gerçek silah modelleri (v4):** tüm silahlar açık kaynak (CC0) 3B modeller. Modeli olmayan silahlar çıkarıldı.
  - Tabancalar: Luger P08, Makarov PM, İşaret tabancası
  - SMG / pompalı: M3 Grease Gun, Suomi KP/-31, Pompalı tüfek
  - Tüfekler: AK-47, M4A1, Keskin nişancı tüfeği
  - Yakın dövüş (21): savaş bıçağı, hançer, mutfak bıçağı, kunai, pala, katana, yangın baltası, 2 tomahawk, savaş baltası, kürek, mızrak, cop, levye, bijon anahtarı, çekiç, paslı boru, çivili sopa, gürz, savaş çekici, balyoz
  - Patlayıcılar: el bombası, saplı el bombası, boru bombası, molotof, flaş, sis bombası, C4, kleymor, tanksavar mayını
- **v11 — araçlar ve hazır modeller:**
  - Araçlar elle modellendi (kod içinde): sedan, hatchback, pikap, minibüs, polis arabası (tepe lambalı), otobüs; jant, cam, far, stop lambası, tampon, ayna, plaka. Hurda (paslı) versiyonları da var.
  - Quaternius CC0 modelleri (`props/`): çam/karlı çam/palmiye ağaçları, kayalar, çalılar, yosunlu kütükler, sokak lambaları, trafik ışıkları, DUR ve park tabelaları, çadır, kamp ateşi, propan tüpleri, çöp kutuları, benzin bidonları, tank.
  - Tüm ağaç/kaya/çalı modelleri tek seferde çizilir (instancing); araçlar malzemeye göre birleştirilir. Telefonda harita dışı dekor ağaçları seyreltilir.
  - Askeri Üs'e ve Çöl'e siper olarak tank; Askeri Üs, Çöl, Liman ve Şehir'e araçlar; Orman Kampı'na çadırlar ve kamp ateşi; Şehir'e trafik ışıkları, tabelalar ve çöp kutuları eklendi. Hepsinin çarpışması var, botlar etrafından dolaşır.
- **v10 — telefon düzeni:**
  - HEMEN CANLAN düğmesi telefonda çalışmıyordu (görünmez bakış katmanı dokunuşu yutuyordu): düzeltildi.
  - Ölüm ekranı kompakt: tek kart, 3 kutu (hasar / kalan can / elindeki), sayaç ve düğme yan yana. Ölüyken gereksiz tuşlar ve eşya çubuğu gizlenir.
  - Öldürme akışı telefonda skorun altında ortada (sağ üst tuşlara girmiyor), en fazla 3 satır.
  - Sağlık/zırh/para/mermi göstergesi ekran boyutuna göre ölçekleniyor; EĞİL tuşuyla çakışmıyor.
  - 4 farklı telefon/tablet boyutunda otomatik çakışma testi: çakışma yok.
- **v9 — Vercel oyun sunucusu:**
  - Çok oyunculu artık kendi WebSocket sunucumuz üzerinden çalışır (`api/ws.js`, Vercel Functions). Firebase yalnızca yedek: sunucuya ulaşılamazsa oyun otomatik Firebase'e geçer.
  - Sunucu odaları kendisi yönetir: oyuncusu kalmayan oda 90 sn sonra kapanır, eski olaylar ve hayalet oyuncular temizlenir.
  - Vercel bağlantıları 5 dakikada bir yeniler; oyun bunu 6 sn'lik tolerans ile sessizce yeniden bağlanarak atlatır (oyuncu odadan düşmez).
  - Redis (Vercel Marketplace → Upstash) bağlanırsa: odalar kalıcı olur ve birden çok sunucu örneği birbirini görür. Ortam değişkeni: `REDIS_URL` (veya `KV_URL`). Redis yoksa tek örnek, bellek içi çalışır.
  - Durum: `/api/ws?health`
- **v8:**
  - 3 yeni harita: **LİMAN** (gün batımı, vinçler, konteyner labirenti), **ORMAN KAMPI** (çam ormanı, kulübeler, iki kule), **ŞEHİR** (girilebilir binalar, arabalar, otobüs).
  - Her haritada fizik, online dahil: kasalar vurunca/patlamada/itince hareket eder ve odadaki herkeste aynı yere gider. Variller online'da da patlar.
  - Bombalar: her türden sadece 1 tane, ama hepsini aynı anda taşıyabilirsin. Eşya çubuğu ikiye bölündü: silahlar | bombalar; her bomba kendi kutusunda, dokunarak seçilir.
  - Ölünce katili 3. şahıs kamerayla arkadan izlersin: elindeki silah ve hareketleri görünür.
  - Tuşlar her cihazda ekrana göre aynı oranda büyür/küçülür (küçük telefon, büyük telefon, tablet). Gereksiz FLAŞ/DEĞİŞ tuşları kaldırıldı.
  - Kaydırma çubukları, kaydırıcılar, onay kutuları ve seçim kutuları oyunun temasına göre yeniden tasarlandı.
  - Ağ: konum 15 Hz, diğer oyuncular için hareket tahmini (daha akıcı). Boş odalar 90 sn sonra otomatik silinir.
  - Vercel'e hazır (`vercel.json`).
- **v7:**
  - Birinci şahısta el ve kol yok: sadece silah, doğrudan göz önünde.
  - Ölüm ekranı: seni kimin öldürdüğü, hangi silahla, sana kaç isabet ve ne kadar hasar verdiği (kafa vuruşları dahil), mesafe, kalan canı ve o an ne yaptığı (ateş ediyor, şarjör değiştiriyor, devriye geziyor...). 10 saniye katili izlersin; **HEMEN CANLAN** butonu (bilgisayarda BOŞLUK) ile beklemeden doğarsın.
  - Antrenmanda botların gereksiz sohbet mesajları kaldırıldı (sadece telsiz emirlerine kısa cevap).
  - Bot isimleri: BOT 1, BOT 2 ... (gerçek insan ismi yok).
- **v6:**
  - Birinci şahıs silahlar gerçek boyutta ve doğru yerde: kabzayı tutan el ve sol kol ekranda görünüyor.
  - Zorluk yeniden ayarlandı: kolay gerçekten kolay (botlar geç fark eder, az isabet ettirir, daha az hasar verir).
  - Mobil: büyük tuşlar, sadece dolu silah kutuları, nişan yardımı ve otomatik ateş (ayarlardan kapatılabilir).
  - Koşu: joystick sonuna kadar ileri itilince koşar (halka turuncu yanar; eğilmeyi ve nişanı kapatır). Joystick bölgesindeki KOŞ/EĞİL tuşları yanlışlıkla basılıyordu: KOŞ kaldırıldı, EĞİL yukarı taşındı.
  - Eller (v6.3): askerin kendi modelindeki gerçek eller ve kamuflajlı kollar, her silahta (tabanca, tüfek, pompalı, keskin nişancı, yakın dövüş, bombalar). Parmaklar kabzayı sarıyor, başparmak silahın yanında, sol el tüfeklerde el kundağının altında. Şarjör değişiminde eller de hareket ediyor.
  - Otomatik ateş varsayılan KAPALI; Duraklat menüsündeki tuşla ya da Ayarlardan açılır.
- **v5:**
  - Gerçekçi el tutuşu: birinci şahısta parmaklar kabzayı ve el kundağını kavrıyor; askerlerin eli silahın gerçek kabza ve el kundağı noktalarında.
  - Esc: bir kez basınca menü, basılı tutunca tam ekrandan çıkış.
  - Haritalar denetlendi: çakışan / havada kalan bloklar, doğuş noktasına düşen ağaçlar, yanlış lamba ve kum torbaları düzeltildi.
  - Antrenman: zorluk (kolay / normal / zor / uzman), iki takım eşit sayıda. Botlar da $800 ve tabancayla başlar, para kazanıp silah ve zırh alır.
  - Sohbet: geçmiş, takım/herkes geçişi (Tab), telsiz komutları (Z + 1–8; takım botları emirlere uyar), mobilde hızlı mesajlar, antrenmanda botlar cevap verir.
- **Yükleme ekranı:** tüm modeller oyun açılmadan önce yüklenir; oyuna girince bekleme olmaz.

- **Gerçekçi asker modelleri:** iskeletli, animasyonlu askerler (bekleme, yürüme, koşma, çömelme, nişan alma); silahı iki eliyle tutar.
- **Akıllı botlar:** haritada yol bularak dolaşır, duvarın arkasını görmez, silah sesine yönelir, vurulunca saldırgana döner.
- **Gerçekçi ses:** silah sesinde basınç dalgası + yankı, uzaktaki atışlar boğuk ve gecikmeli, zemine göre ayak sesi, mermi isabet / sekme / vızıltı sesleri, rüzgâr.
- **Arazi:** duvar dışında tepeler, rüzgârda sallanan çimenler, kayalar, gürültüyle şekillenmiş dağlar, yeni çam ağaçları.

Çok oyunculu mod Vercel üzerindeki WebSocket sunucusu (`api/ws.js`) ile çalışır; ulaşılamazsa Firebase Realtime Database'e düşer.

Asker modeli: three.js örneklerindeki `Soldier.glb` (Mixamo).

Silah modelleri: [cc0-guns-explosives-pack-glb](https://github.com/BoQsc/cc0-guns-explosives-pack-glb) ve [cc0-melee-weapons-pack-glb](https://github.com/BoQsc/cc0-melee-weapons-pack-glb) — CC0 1.0 (kamu malı). Dokular web için küçültüldü. Kütüphaneler: three.js (MIT), cannon-es (MIT).
