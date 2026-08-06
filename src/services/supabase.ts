import 'react-native-url-polyfill/auto';
import 'expo-sqlite/localStorage/install';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cachedClient: SupabaseClient | null | undefined;

/**
 * `.env`'de Supabase kimlik bilgileri yoksa `null` döner; uygulama bu durumda
 * `authStore`'un yerel-kullanıcı fallback'iyle çalışmaya devam eder. Kimlik
 * bilgileri eksikken sessizce çökmek yerine tek seferlik bir uyarı basılır.
 */
export function getSupabaseClient(): SupabaseClient | null {
  if (cachedClient !== undefined) return cachedClient;

  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    console.warn(
      '[supabase] EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY tanımlı değil. ' +
        'Gerçek hesap/backend devre dışı; uygulama yerel-kullanıcı moduyla çalışıyor.',
    );
    cachedClient = null;
    return cachedClient;
  }

  // Expo Router statik HTML üretirken bu modülü Node.js içinde çalıştırır;
  // o aşamada tarayıcı localStorage'ı yoktur. Android/iOS'ta yukarıdaki
  // expo-sqlite kurulumu, tarayıcıda ise yerleşik localStorage kullanılır.
  const sessionStorage = typeof localStorage === 'undefined' ? undefined : localStorage;

  cachedClient = createClient(url, anonKey, {
    auth: {
      // expo-sqlite'ın kurduğu global localStorage polyfill'i; RN'de web'deki
      // gibi bir localStorage yoktur, oturum burada kalıcılaşır.
      storage: sessionStorage,
      // Statik render sürecinde oturum yoktur; yenileme ve kalıcılık yalnızca
      // gerçek uygulama/tarayıcı çalışma zamanında açılır.
      autoRefreshToken: sessionStorage !== undefined,
      persistSession: sessionStorage !== undefined,
      // RN'de tarayıcı URL'i yok; deep link'i reset-password ekranı elle okur.
      detectSessionInUrl: false,
    },
  });

  return cachedClient;
}
