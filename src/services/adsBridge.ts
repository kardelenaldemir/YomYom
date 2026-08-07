/**
 * Reklam SDK'sına dokunmayan tek dosya. `react-native-google-mobile-ads`
 * native kod içerir ve Expo Go'da (StoreClient) import edilmesi bile
 * çökmeye yol açar; gerçek entegrasyon yalnızca `services/ads.ts` içinde,
 * yalnızca dev/production build'de dinamik olarak yüklenir (bkz. app
 * _layout.tsx). Bu dosya, çağıranların hangi build'de olduklarını hiç
 * bilmesine gerek kalmadan güvenle çağırabileceği sabit bir arayüz sağlar.
 */
type ShowInterstitialHandler = () => void;

let showInterstitialHandler: ShowInterstitialHandler | null = null;

export function registerInterstitialHandler(
  handler: ShowInterstitialHandler | null,
): void {
  showInterstitialHandler = handler;
}

/**
 * Reklam hazır değilse (yüklenmedi, Expo Go, platform desteklenmiyor)
 * sessizce hiçbir şey yapmaz — çağıranın bunu bilmesi/beklemesi gerekmez.
 */
export function requestInterstitialAd(): void {
  showInterstitialHandler?.();
}
