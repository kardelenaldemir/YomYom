# YomYom Google Play yayın kontrolü

## Kod dışında tamamlanması gereken zorunlu adımlar

### 1. Hesap silme fonksiyonunu yayınla

Fonksiyon kaynak kodu `supabase/functions/delete-account/index.ts` içindedir.
Supabase erişim tokenı olan bir terminalde:

```bash
npx supabase login
npx supabase functions deploy delete-account --project-ref <project-ref>
```

Ardından giriş yapmış bir test hesabıyla uygulama içinden ve webdeki
`/account-deletion` rotasından silme denenmelidir. Başarılı istekten sonra aynı
hesapla tekrar giriş yapılamamalıdır.

### 2. Yasal sayfaları herkese açık HTTPS adresinde yayınla

Web export şu iki public rotayı üretir:

- `/privacy`
- `/account-deletion`

Alan adı hazır olunca production EAS ortamına aşağıdaki değerleri ekle:

```bash
eas env:set production --name EXPO_PUBLIC_PRIVACY_POLICY_URL --value https://yomyom.expo.app/privacy --visibility plaintext
eas env:set production --name EXPO_PUBLIC_ACCOUNT_DELETION_URL --value https://yomyom.expo.app/account-deletion --visibility plaintext
eas env:set production --name EXPO_PUBLIC_SUPPORT_EMAIL --value <takip-edilen-adres> --visibility plaintext
```

Bu adresler giriş gerektirmeden açılmalı, coğrafi olarak kısıtlanmamalı ve PDF
olmamalıdır. `npm run release:check` üç değeri ve temel uygulama kimliklerini
kontrol eder.

### 3. Play Console beyanları

- Data Safety: hesap yönetimi için e-posta Supabase'e iletilir. Adım, hedef,
  başarım ve yürüyüş geçmişi uygulama tarafından cihaz dışına gönderilmez.
- Health Apps Declaration: `Activity and fitness` seçilir ve yalnızca
  `android.permission.health.READ_STEPS` gerekçelendirilir.
- Gizlilik politikası URL'sine public `/privacy` adresi girilir.
- Hesap silme URL'sine public `/account-deletion` adresi girilir.
- Reklam beyanı: uygulamada reklam SDK'sı veya reklam gösterimi yoktur.
- Mağaza açıklamasına uygulamanın tıbbi cihaz olmadığı ve tıbbi tavsiye
  sunmadığı yazılır.
- İçerik derecelendirme, hedef kitle, uygulama erişimi ve geliştirici iletişim
  alanları gerçek bilgilerle tamamlanır.

## Üretim paketi

EAS projesi `@kardelen0057/yomyom` hesabına bağlıdır. Supabase URL ve anon key
production EAS ortamında tanımlıdır. Dış servis adımları tamamlandıktan sonra:

```bash
npm run release:check
eas build --platform android --profile production
```

EAS tarafından imzalanan AAB iç test kanalına yüklenir. Temiz kurulumda kayıt,
e-posta onayı, şifre sıfırlama, Health Connect izin ver/reddet/geri çek,
bildirim izin ver/reddet/yeniden başlatma ve hesap silme akışları fiziksel
cihazda son kez denenir.
