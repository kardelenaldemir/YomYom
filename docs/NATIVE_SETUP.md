# YomYom native kurulum ve platform sınırları

Bu katman Expo SDK 57.0.0 API'lerine göre hazırlanmıştır:

- [Expo Pedometer 57](https://docs.expo.dev/versions/v57.0.0/sdk/pedometer/)
- [Expo Notifications 57](https://docs.expo.dev/versions/v57.0.0/sdk/notifications/)
- [Expo app config 57](https://docs.expo.dev/versions/v57.0.0/config/app/)

## Native build ayarları

`app.json`, üretim kimliklerini `com.yomyom.app` olarak, Android
`ACTIVITY_RECOGNITION` iznini ve iOS Motion açıklamasını içerir. Sensör ve
bildirim config plugin'leri bir native binary oluşturulurken
uygulanır. Config değişikliklerinden sonra Expo Go'yu yeniden başlatmak yeterli
değildir; EAS Build veya yerel prebuild ile yeni binary alınmalıdır.

`eas build --platform android --profile production` komutu production
profilinden Play Store'a uygun AAB üretir. İlk EAS çalıştırmasında Expo hesabı,
proje bağlantısı ve Android imzalama anahtarı ayrıca yapılandırılır. Paket ve
bundle kimliklerinin mağaza hesaplarında gerçekten boşta olduğu yayın öncesi
doğrulanmalıdır.

## Önerilen izin akışı

Uygulama açılır açılmaz izin istemeyin. Önce şu açıklamayı onboarding ekranında
gösterin:

> Günlük adım sayını otomatik takip edebilmek için hareket ve fitness
> verilerine erişmemiz gerekiyor.

Ardından:

1. `getStepTrackingCapability()` ile izin ve sensör durumunu sessizce okuyun.
2. Kullanıcı açıkça devam ederse `requestStepPermission()` çağırın.
3. Android'de bir Health Connect adaptörü kayıtlıysa, ayrı açıklamanın ardından
   `requestHealthConnectPermission()` çağırın.
4. Reddedilen ve `canAskAgain: false` olan izin için sistem ayarlarına yönlendiren
   bir UI gösterin. Servis kendi kendine ayarları açmaz.

`useStepTracking()` bu akışı otomatik başlatmaz. Hook'un
`requestPermission()` metodu yalnızca kullanıcının izin düğmesine bağlanmalıdır.
UI veya store'a adım sayısını değiştiren bir metot verilmez.

## Store integration (single recommended flow)

Register the provider once at the root, then let the same root-level
`useStepTracking` subscription push trusted cumulative snapshots to the store.
Do not start a second Pedometer watcher in a screen or store action.

```ts
const provider = useMemo(() => createExpoStepDataProvider(), []);

useEffect(() => {
  useStepStore.getState().setDataProvider(provider);
  return () => useStepStore.getState().setDataProvider(null);
}, [provider]);

useStepTracking({
  onUpdate: (nativeSnapshot) => {
    if (
      nativeSnapshot.status !== 'tracking' ||
      nativeSnapshot.source === 'unavailable'
    ) {
      return;
    }

    useStepStore.getState().synchronizeSteps(
      toStoreStepReading(nativeSnapshot),
    );
  },
});
```

The provider owns permission checks and historical reads; the hook owns the
single foreground subscription. If a Health Connect adapter is registered and
the onboarding copy explains its separate permission, create the provider with
`{ requestHealthConnect: true }`.
## Adım kaynağı davranışları

### iOS

`expo-sensors/Pedometer`, Core Motion kullanır. Gün başından şu ana kadar olan
değer `getStepCountAsync()` ile alınır; uygulama ön plandayken yeni adımlar
abonelikten eklenir. Uygulama arka plandan döndüğünde geçmiş sorgusu toplamı
yeniden otoriter kaynaktan kurar ve çift sayımı önler.

Apple/Expo yalnızca son yedi günlük pedometre geçmişini sunar. 30 günlük
istatistik için günlük `DailyStepRecord` değerleri uygulamanın veri katmanında
kalıcılaştırılmalıdır. Bu sürüm doğrudan HealthKit entegrasyonu içermez.

### Android

Expo Pedometer aboneliği yalnızca uygulama ön plandayken güncelleme verir ve
geçmiş sorgulamaz. Health Connect adaptörü yoksa `useStepTracking()` sadece o
uygulama oturumunda ön planda gözlenen adımları biriktirir ve
`isCompleteDayCount: false` döndürür. Arka planda, uygulama kapalıyken veya
telefon yeniden başlatılırken atılan adımlar uydurulmaz.

Tam gün ve geçmiş verisi `react-native-health-connect` adaptörüyle okunur.
`Steps` kümülatif bir kayıt olduğu için ham kayıtlar tek tek toplanmaz;
`aggregateRecord` kullanılır. Böylece telefon ve saat gibi birden fazla veri
kaynağı Health Connect'teki kullanıcı önceliğine göre tekilleştirilir. Health
Connect native kod gerektirdiği için development/production build ile fiziksel
cihazda test edilir.

Health Connect izin ekranındaki gizlilik bağlantısı
`with-health-connect-privacy-route` config plugin'i aracılığıyla herkese açık
`yomyom://privacy` rotasına yönlendirilir. Config değişikliğinden sonra yeni
native binary alınmalıdır.

### Gün, saat dilimi ve saat değişiklikleri

Gün anahtarları UTC değil cihazın yerel takvimine göre üretilir. Hook:

- her sensör olayında gün anahtarını kontrol eder,
- uygulama tekrar aktif olduğunda otoriter toplamı yeniler,
- uygulama açık ve hareketsizken dakikada bir gün/saat dilimi değişimini kontrol
  eder.

iOS ve Health Connect toplamları yenilemede kaynaktan tekrar okunur. Android
foreground fallback önceki günün toplamını yeni güne taşımaz. Veri/store katmanı
aynı tarih ve adım aralığının tekrar işlenmesini engellemelidir.

## Bildirimler

`configureLocalNotifications()` foreground gösterim davranışını ve Android
`step-goal-reminders` kanalını kurar; izin istemez.
`requestLocalNotificationPermission()` yalnızca bildirim ayarları/onboarding
seçiminden çağrılmalıdır.

- `scheduleDailyGoalReminder()` tekrar eden, eskimeyen genel bir mesaj planlar.
- `scheduleGoalProgressReminder()` güvenilir güncel adım toplamıyla tek seferlik
  ilerleme mesajı planlar.
- `replaceDailyGoalReminder()` yeni plan başarıyla oluşmadan eskisini silmez.
- Üretilen metinler destekleyicidir; suçlama, beden/kilo veya ceza dili içermez.

Android 12+ için `SCHEDULE_EXACT_ALARM` bilinçli olarak istenmez. Hatırlatmanın
saniyesi saniyesine çalışması ürünün temel işlevi değildir ve işletim sistemi
pil optimizasyonu zamanı geciktirebilir. İleride tam zaman garantisi iş gereği
olursa Play policy uygunluğu incelenmeden bu izin eklenmemelidir.

Yerel bildirimler Expo Go'da denenebilir. Android'de uzaktan push bildirimleri
SDK 53 ve sonrasında development build gerektirir; bu servis uzaktan push tokenı
toplamaz.

## Veri saklama sınırı

Yürüyüş geçmişi, hedefler ve başarımlar yalnızca cihazın uygulama alanında
saklanır; sunucuya adım verisi gönderen bir offline senkronizasyon kuyruğu yoktur.
Supabase yalnızca hesap kimlik doğrulaması için kullanılır.

## Oturum doğrulaması

Supabase oturumu uygulamanın özel SQLite localStorage alanında kalıcıdır.
Uygulama açılışında JWT imzası, süresi ve kullanıcı kimliği `getClaims()` ile
doğrulanmadan korumalı rotalar açılmaz. Android yedekleme kapalıdır; oturum ve
yerel yürüyüş verileri cihaz yedeğine alınmaz.

## Fiziksel cihaz kontrol listesi

- İzin verilmesi, reddedilmesi ve bir daha sorulamaması
- Adım sensörü olmayan Android cihaz/emülatör
- iOS gün içi toplamı ve son yedi gün
- Android foreground fallback'in `isCompleteDayCount: false` olması
- Health Connect'in kurulu olmaması, iznin reddi ve adapter okuma hatası
- Uygulamayı arka plana alma, kapatma ve telefonu yeniden başlatma
- Gece yarısı, saat dilimi ve manuel saat değişikliği
- Android 13+ bildirim izni ve kanal
- Aynı günün Health Connect ve telefon/saat kaynaklarında çift sayılmaması
- Production AAB üzerinde izin metinleri ve oturum doğrulaması
