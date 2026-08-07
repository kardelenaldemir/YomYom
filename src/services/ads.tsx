import { useEffect } from 'react';
import { TestIds, useInterstitialAd } from 'react-native-google-mobile-ads';

import { registerInterstitialHandler } from './adsBridge';

/** AdMob konsolundaki gerçek Interstitial ad unit ID'si (yalnızca production'da kullanılır). */
const PRODUCTION_INTERSTITIAL_AD_UNIT_ID = 'ca-app-pub-2337543874662838/9652051313';

/**
 * Geliştirme sırasında (emülatör/dev build) her zaman Google'ın herkese açık
 * test reklamı gösterilir — kendi cihazında gerçek reklama tıklamak AdMob
 * politikasını ihlal eder ve hesabı askıya aldırabilir. Yalnızca production
 * build'de gerçek ad unit kullanılır.
 */
const INTERSTITIAL_AD_UNIT_ID = __DEV__
  ? TestIds.INTERSTITIAL
  : PRODUCTION_INTERSTITIAL_AD_UNIT_ID;

/**
 * Yalnızca development/production build'de (Expo Go'da değil) `_layout.tsx`
 * tarafından dinamik olarak monte edilir. Görsel bir şey render etmez;
 * `adsBridge` üzerinden çağıranların erişebileceği bir `show` fonksiyonu
 * kaydeder. Reklam kapatıldığında bir sonraki gösterim için otomatik
 * yeniden yüklenir.
 */
export function AdsBridge() {
  const { isLoaded, isClosed, load, show } = useInterstitialAd(INTERSTITIAL_AD_UNIT_ID);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (isClosed) load();
  }, [isClosed, load]);

  useEffect(() => {
    registerInterstitialHandler(isLoaded ? () => show() : null);
    return () => registerInterstitialHandler(null);
  }, [isLoaded, show]);

  return null;
}
