import type { AuthError, SupabaseClient, User as SupabaseUser } from '@supabase/supabase-js';

import {
  EmailAlreadyRegisteredError,
  EmailConfirmationRequiredError,
} from '@/domain/authErrors';
import type { AuthProvider, AuthResult, User } from '@/domain/models';

const RESET_PASSWORD_REDIRECT_URL = 'yomyom://reset-password';
// E-posta onay linki tıklandığında Supabase'in kendi sunucusu doğrulamayı
// zaten tamamlar; bu sadece son adımda kullanıcıyı nereye götüreceğimiz.
// Varsayılan (Site URL) mobilde anlamsız bir localhost sayfasına düşerdi.
const EMAIL_CONFIRM_REDIRECT_URL = 'yomyom://login';

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  'Invalid login credentials': 'E-posta veya şifre hatalı.',
  'Email not confirmed': 'Devam etmeden önce e-postana gelen bağlantıyla hesabını onayla.',
  'User already registered': 'Bu e-posta adresiyle zaten bir hesap var.',
  'Password should be at least 6 characters': 'Şifre en az 6 karakter olmalıdır.',
};

function mapAuthError(error: AuthError): Error {
  return new Error(AUTH_ERROR_MESSAGES[error.message] ?? `Bir sorun oluştu: ${error.message}`);
}

function mapUser(supabaseUser: SupabaseUser): User {
  const now = new Date().toISOString();
  const displayName =
    (supabaseUser.user_metadata?.display_name as string | undefined)?.trim() ||
    supabaseUser.email?.split('@')[0] ||
    'Yürüyüş Kullanıcısı';

  return {
    id: supabaseUser.id,
    email: supabaseUser.email ?? '',
    displayName,
    createdAt: supabaseUser.created_at,
    updatedAt: supabaseUser.updated_at ?? supabaseUser.created_at,
    lastLoginAt: supabaseUser.last_sign_in_at ?? now,
  };
}

/**
 * `AuthProvider` sözleşmesini Supabase Auth ile dolduran implementasyon.
 * `authStore` bu dosyayı hiç bilmez — yalnızca `AuthProvider` arayüzünü
 * görür, böylece backend değişirse tek değişecek yer burasıdır.
 */
export function createSupabaseAuthProvider(client: SupabaseClient): AuthProvider {
  return {
    async getSession(): Promise<AuthResult | null> {
      const { data, error } = await client.auth.getSession();
      if (error) throw mapAuthError(error);
      if (!data.session?.user) return null;

      // Kalıcı depodaki user/isAuthenticated alanına körü körüne güvenme.
      // JWT imzasını ve süresini doğrula; Supabase asimetrik anahtarlarda bunu
      // yerel JWKS önbelleğiyle, eski simetrik anahtarlarda sunucuyla yapar.
      const { data: claimsData, error: claimsError } =
        await client.auth.getClaims(data.session.access_token);
      if (claimsError) throw mapAuthError(claimsError);
      if (!claimsData || claimsData.claims.sub !== data.session.user.id) {
        await client.auth.signOut({ scope: 'local' });
        return null;
      }

      return {
        user: mapUser(data.session.user),
        accessToken: data.session.access_token,
      };
    },

    onAuthStateChange(listener): () => void {
      const { data } = client.auth.onAuthStateChange((event, session) => {
        // İlk oturum RootLayout açılışında getClaims() ile doğrulandı. Aynı
        // depolanmış oturumu INITIAL_SESSION olayında tekrar, doğrulamadan
        // kabul etmek güvenlik kontrolünü geri alırdı.
        if (event === 'INITIAL_SESSION') return;
        listener(
          session?.user
            ? {
                user: mapUser(session.user),
                accessToken: session.access_token,
              }
            : null,
        );
      });

      return () => data.subscription.unsubscribe();
    },

    async signIn({ email, password }): Promise<AuthResult> {
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw mapAuthError(error);
      if (!data.user) throw new Error('Giriş yapılamadı.');

      return { user: mapUser(data.user), accessToken: data.session?.access_token };
    },

    async register({ email, password, displayName }): Promise<AuthResult> {
      const { data, error } = await client.auth.signUp({
        email,
        password,
        options: {
          data: { display_name: displayName.trim() },
          emailRedirectTo: EMAIL_CONFIRM_REDIRECT_URL,
        },
      });
      if (error) throw mapAuthError(error);
      if (!data.user) throw new Error('Hesap oluşturulamadı.');

      if (!data.session) {
        // Supabase, e-posta zaten kayıtlıysa da (kullanıcı numaralandırmasını
        // önlemek için) hatasız ve session'sız bir user objesi döner; tek
        // ayırt edici, identities dizisinin boş gelmesidir.
        if ((data.user.identities?.length ?? 0) === 0) {
          throw new EmailAlreadyRegisteredError(
            'Bu e-posta adresiyle zaten bir hesap var. Giriş yapmayı ya da şifreni sıfırlamayı dene.',
          );
        }
        throw new EmailConfirmationRequiredError(
          'Hesabın oluşturuldu. Devam etmeden önce e-postana gelen bağlantıyla hesabını onayla.',
        );
      }

      return { user: mapUser(data.user), accessToken: data.session.access_token };
    },

    async signOut(): Promise<void> {
      const { error } = await client.auth.signOut();
      if (error) throw mapAuthError(error);
    },

    async deleteAccount(): Promise<void> {
      const { data, error } = await client.functions.invoke<{
        success?: boolean;
        error?: string;
      }>('delete-account');
      if (error) {
        throw new Error(
          data?.error ||
            'Hesap silinemedi. Bağlantını kontrol edip tekrar dene.',
        );
      }
      if (!data?.success) throw new Error(data?.error || 'Hesap silinemedi.');
      await client.auth.signOut();
    },

    async resetPassword(email: string): Promise<void> {
      const { error } = await client.auth.resetPasswordForEmail(email, {
        redirectTo: RESET_PASSWORD_REDIRECT_URL,
      });
      if (error) throw mapAuthError(error);
    },
  };
}
