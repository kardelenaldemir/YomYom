# YomYom

YomYom, gerçek adım verisini sevimli bir karakter gelişimi ve oyun içi ödüllerle birleştiren Expo/React Native yürüyüş uygulamasıdır. Genel alışkanlık listesi içermez; bütün ana mekanikler kullanıcının güvenilir hareket/sağlık kaynağından gelen adımlarına bağlıdır.

## Ürün kapsamı

- Gerçek adım izni, sensör uygunluğu ve canlı ön plan takibi
- 2.000–10.000 veya özel günlük adım hedefi
- Gün kapanışında çalışan, −7 ile +7 arasında 15 aşamalı YomYom beden gelişimi
- Bedene bağlı 15 varyantlı katmanlı kıyafet sistemi ve 13 animasyon durumu
- Her 500 adım, hedef eşikleri ve seriler için idempotent brokoli ödülleri
- Kostüm mağazası; satın almadan prova, döndürme/yakınlaştırma, uyumluluk kuralları ve kombin kaydetme
- Günlük/haftalık istatistikler, hedef takvimi ve başarımlar
- Destekleyici yerel bildirimler ve sessiz saat tercihleri
- AsyncStorage ile kalıcı/offline oyun verisi ve SecureStore oturum adaptörü
- Türkçe odaklı onboarding, profil, gizlilik ve hesap silme akışları

## Teknoloji

- Expo SDK 57, React Native 0.86, React 19.2
- Expo Router
- TypeScript strict
- Zustand persist
- Expo Sensors Pedometer
- Expo Notifications ve SecureStore
- Vitest

## Çalıştırma

```bash
npm install
npm start
```

Expo arayüzünde Android için `a`, web için `w` kullanılabilir. iOS yerel derlemesi macOS/Xcode gerektirir.

Geliştirme modunda ana ekrandaki `+500 adım` düğmesi gerçek ödül motoruna mock bir kümülatif adım okuması gönderir. Böylece emülatörde brokoli, hedef bonusu, kondisyon puanı ve karakter tepkileri sensör gerektirmeden denenebilir. Bu kontrol production derlemelerinde görünmez.

Gardırop ekranındaki beden önizleme düğmeleri kayıtlı karakteri değiştirmeden 15 beden aşamasının ve kıyafet varyantlarının tamamını gösterir. Satın alınmamış ürünler denenebilir fakat kombinasyona kaydedilemez.

Kalite kontrolleri:

```bash
npm run typecheck
npm run lint
npm test
npm run export:web
npx expo-doctor
```

## Native derleme

`app.json` içinde Android `ACTIVITY_RECOGNITION`, iOS Motion açıklaması, bildirim kanalı ve `com.yomyom.app` kimlikleri yapılandırılmıştır. Production Android AAB:

```bash
eas build --platform android --profile production
```

İlk EAS çalıştırmasında Expo projesi, imzalama anahtarı ve mağaza kimliklerinin gerçek hesapta ayrıca doğrulanması gerekir.

## Adım verisi davranışı

- iOS: Core Motion gün toplamı ve en fazla son yedi günlük geçmiş okunur.
- Android: Expo Pedometer ön planda canlı veri verir. Uygulama kapalıyken tam gün/geçmiş verisi için `HealthConnectStepAdapter` arayüzüne gerçek bir native Health Connect paketi bağlanmalıdır.
- Adımlar elle düzenlenemez. Düşük/eski sensör yanıtları toplamı geriye çekmez.
- Ödüller kullanıcı, tarih, aralık ve bonus anahtarıyla tekilleştirilir; aynı adımlar ikinci kez ödüllendirilmez.
- Kapanan her gün `kullanıcı:tarih` anahtarıyla en fazla bir kez beden ilerlemesine işlenir. Hedefin tam %100'ü başarıdır; %99 başarısız sayılır. Güvenilir veri yoksa gün `unknown` kaydedilir ve beden değişmez.
- Yeni kullanıcı aşama `0` ile başlar. Başarılı gün `+1`, kaçırılan gün `−1` uygular; değer her zaman `−7...+7` aralığında tutulur.

Ayrıntılı fiziksel cihaz ve platform notları [docs/NATIVE_SETUP.md](docs/NATIVE_SETUP.md) içindedir.
Karakter modeli, gün kapanışı, katman sırası ve Firebase adaptörü [docs/CHARACTER_SYSTEM.md](docs/CHARACTER_SYSTEM.md) içinde açıklanmıştır.

## Mimari

- `src/app`: Expo Router ekranları
- `src/components/yomyom`: ortak tasarım sistemi ve kod-native karakter
- `src/domain`: saf adım, ödül, seri, gelişim ve istatistik motorları
- `src/stores`: kalıcı Zustand store'ları
- `src/services`: sensör, bildirim, ağ ve güvenli oturum adaptörleri
- `tests`: kritik oyun kuralları testleri

Backend kullanılacaksa `setAuthProvider`, `setOfflineStepSyncHandler` ve Android için `setHealthConnectStepAdapter` üzerinden dış servisler bağlanır. Varsayılan geliştirme profili yerel/offline çalışır.
