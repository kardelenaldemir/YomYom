# YomYom

YomYom, güvenilir hareket ve sağlık kaynaklarından gelen gerçek adımları takip eden Expo/React Native yürüyüş uygulamasıdır. Uygulama günlük hedeflere, yürüyüş serilerine, istatistiklere ve başarımlara odaklanır.

## Özellikler

- Expo SDK 57 ve Expo Router tabanlı Android, iOS ve web uygulaması
- Cihaz adım sensörü ile canlı adım takibi
- Health Connect ve HealthKit geçmiş okuma adaptörleri
- Günlük adım hedefi, yaklaşık mesafe ve aktif süre hesapları
- Günlük ve haftalık yürüyüş serileri
- Toplam adım, hedef tamamlama ve zaman dilimi istatistikleri
- Yürüyüş kilometre taşları için başarımlar
- Yerel bildirimler ve sessiz saat tercihleri
- Çevrimdışı adım kayıt kuyruğu ve güvenli oturum saklama
- Türkçe ve İngilizce dil tercihi ile tema ayarları

## Gereksinimler

Expo SDK 57 en az Node.js 22.13.x kullanır.

```bash
npm install
npm run typecheck
npm test
npm run lint
```

Geliştirme sunucusu:

```bash
npm start
```

Platform kısayolları:

```bash
npm run android
npm run ios
npm run web
```

## Test adımları

Geliştirme modunda ana ekrandaki `+500 adım` düğmesi sensör gerektirmeden kümülatif bir test okuması ekler. Bu kontrol production derlemelerinde görünmez.

## Yerel ve native kurulum

`app.json` içinde Android `ACTIVITY_RECOGNITION` izni, hareket açıklaması, bildirim kanalı ve uygulama kimlikleri tanımlıdır. Platform ayrıntıları için [native kurulum belgesine](docs/NATIVE_SETUP.md) bakın.

Production Android AAB:

```bash
npm install -g eas-cli
eas login
eas build --platform android --profile production
```

İlk EAS çalıştırmasında Expo projesi, imzalama anahtarı ve mağaza kimliklerinin gerçek hesapta ayrıca doğrulanması gerekir.

## Proje yapısı

- `src/app`: Expo Router rotaları
- `src/components/yomyom`: ortak arayüz bileşenleri
- `src/domain`: adım, seri, başarım ve istatistik kuralları
- `src/stores`: kalıcı Zustand mağazaları
- `src/services`: sensör, bildirim, ağ ve oturum adaptörleri
- `src/hooks`: canlı adım takibi yaşam döngüsü
- `tests`: domain ve senkronizasyon testleri
