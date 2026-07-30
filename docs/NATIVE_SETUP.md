# YomYom native kurulum ve platform sınırları

Bu katman Expo SDK 57.0.0 API'lerine göre hazırlanmıştır:

- [Expo Pedometer 57](https://docs.expo.dev/versions/v57.0.0/sdk/pedometer/)
- [Expo Notifications 57](https://docs.expo.dev/versions/v57.0.0/sdk/notifications/)
- [Expo SecureStore 57](https://docs.expo.dev/versions/v57.0.0/sdk/securestore/)
- [NetInfo 57](https://docs.expo.dev/versions/v57.0.0/sdk/netinfo/)
- [Expo app config 57](https://docs.expo.dev/versions/v57.0.0/config/app/)

## Native build ayarları

`app.json`, üretim kimliklerini `com.yomyom.app` olarak, Android
`ACTIVITY_RECOGNITION` iznini ve iOS Motion açıklamasını içerir. Sensör,
bildirim ve SecureStore config plugin'leri bir native binary oluşturulurken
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

> YomYom'un seninle birlikte gelişebilmesi için günlük adım sayına erişmemiz
> gerekiyor.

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

Tam gün ve geçmiş verisi için bir native Health Connect paketiyle aşağıdaki
arayüz uygulanmalı ve uygulama başlangıcında kaydedilmelidir:

```ts
import {
  setHealthConnectStepAdapter,
  type HealthConnectStepAdapter,
} from '@/services/stepTracking';

const adapter: HealthConnectStepAdapter = {
  id: 'uygulanan-native-paket',
  getAvailability: async () => 'available',
  getPermissionStatus: async () => 'undetermined',
  requestPermission: async () => 'granted',
  readStepCount: async (start, end) => {
    // Native Health Connect kayıtlarını [start, end) için topla.
    // Manuel girilmiş kayıtları ve aynı kaynağın kopyalarını filtrele.
    return 0;
  },
};

setHealthConnectStepAdapter(adapter);
```

Adaptör sözleşmesi manuel girilmiş Health Connect kayıtlarını kabul etmez.
Kullanılan native paket kayıt yöntemi/kaynak metadata'sını ayıramıyorsa o paket
güvenilir ödül kaynağı olarak bağlanmamalıdır. Health Connect native kod
gerektirdiği için development/production build ile fiziksel cihazda test edilir.

### Gün, saat dilimi ve saat değişiklikleri

Gün anahtarları UTC değil cihazın yerel takvimine göre üretilir. Hook:

- her sensör olayında gün anahtarını kontrol eder,
- uygulama tekrar aktif olduğunda otoriter toplamı yeniler,
- uygulama açık ve hareketsizken dakikada bir gün/saat dilimi değişimini kontrol
  eder.

iOS ve Health Connect toplamları yenilemede kaynaktan tekrar okunur. Android
foreground fallback önceki günün toplamını yeni güne taşımaz. Cihaz saatini
geriye/ileriye alma nedeniyle ödül tekrarını engelleme ayrıca veri/store
katmanındaki benzersiz tarih + adım aralığı işlem kayıtlarıyla uygulanmalıdır.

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

## Ağ ve offline senkronizasyon

`getSyncConnectivity()` tek seferlik durum, `subscribeToSyncConnectivity()`
değişiklik aboneliği verir. `canSync` yalnızca hem bağlantı hem internet
erişilebilirliği kesin olarak `true` olduğunda açılır. `null`/bilinmeyen durum
offline kuyruğunu boşaltmaz.

`createOnlineSyncTrigger(sync)` aynı anda tek sync çalıştırır. Sync hatasında
kuyruğu silmez; hata ve retry politikası veri katmanının sorumluluğundadır.

## Güvenli oturum

`saveSecureSession()`, `getSecureSession()`, `updateSecureAccessToken()` ve
`clearSecureSession()` access/refresh tokenlarını SecureStore'da tutar.
AsyncStorage veya web için güvensiz fallback yoktur. Büyük profil/oyun verileri
SecureStore'a yazılmamalıdır.

Android'de uygulama silinince anahtarlar kaybolur. iOS Keychain verisi aynı
bundle kimliğiyle yeniden kurulumda kalabilir; bu davranış garanti edilmez.
Bozuk oturum kaydı güvenilir kabul edilmez ve temizlenir.

## Fiziksel cihaz kontrol listesi

- İzin verilmesi, reddedilmesi ve bir daha sorulamaması
- Adım sensörü olmayan Android cihaz/emülatör
- iOS gün içi toplamı ve son yedi gün
- Android foreground fallback'in `isCompleteDayCount: false` olması
- Health Connect'in kurulu olmaması, iznin reddi ve adapter okuma hatası
- Uygulamayı arka plana alma, kapatma ve telefonu yeniden başlatma
- Gece yarısı, saat dilimi ve manuel saat değişikliği
- Android 13+ bildirim izni ve kanal
- Offline → online geçişinde tek senkronizasyon
- Production AAB üzerinde izin metinleri ve SecureStore
