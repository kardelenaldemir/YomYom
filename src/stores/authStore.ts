import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { STORE_STORAGE_VERSION } from '../config/game';
import type {
  AuthCredentials,
  AuthProvider,
  RegistrationInput,
  User,
} from '../domain/models';
import { createStorageName, yomyomStorage } from './persist';
import { useUserStore } from './userStore';

let configuredAuthProvider: AuthProvider | null = null;

export function setAuthProvider(provider: AuthProvider | null): void {
  configuredAuthProvider = provider;
}

function normalizeEmail(email: string): string {
  return email.trim().toLocaleLowerCase('en-US');
}

function validateCredentials(credentials: AuthCredentials): void {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(credentials.email.trim())) {
    throw new Error('Geçerli bir e-posta adresi gir.');
  }
  if (credentials.password.length < 6) {
    throw new Error('Şifre en az 6 karakter olmalıdır.');
  }
}

function createLocalUser(
  email: string,
  displayName: string,
  existing?: User | null,
): User {
  const now = new Date().toISOString();
  if (existing && normalizeEmail(existing.email) === normalizeEmail(email)) {
    return { ...existing, lastLoginAt: now, updatedAt: now };
  }

  const idSeed = `${normalizeEmail(email)}:${Date.now().toString(36)}`;
  return {
    id: `user:${idSeed}`,
    email: normalizeEmail(email),
    displayName: displayName.trim() || email.split('@')[0] || 'Yürüyüş Kullanıcısı',
    createdAt: now,
    updatedAt: now,
    lastLoginAt: now,
  };
}

export interface AuthStore {
  user: User | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  hasHydrated: boolean;
  signIn: (
    credentialsOrEmail: AuthCredentials | string,
    password?: string,
  ) => Promise<User>;
  register: {
    (input: RegistrationInput): Promise<User>;
    (displayName: string, email: string, password: string): Promise<User>;
  };
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  /**
   * Şifre-sıfırlama deep link akışı gibi normal signIn/register dışında bir
   * oturum kurulduğunda kullanılır; sağlayıcıyı tekrar çağırmaz.
   */
  adoptAuthenticatedUser: (user: User, accessToken?: string) => void;
  clearError: () => void;
  setHasHydrated: (value: boolean) => void;
}

export const useAuthStore = create<AuthStore>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,
      hasHydrated: false,
      signIn: async (credentialsOrEmail, password) => {
        const credentials =
          typeof credentialsOrEmail === 'string'
            ? { email: credentialsOrEmail, password: password ?? '' }
            : credentialsOrEmail;
        validateCredentials(credentials);
        set({ isLoading: true, error: null });

        try {
          const result = configuredAuthProvider
            ? await configuredAuthProvider.signIn(credentials)
            : {
                user: createLocalUser(
                  credentials.email,
                  get().user?.displayName ?? '',
                  get().user,
                ),
              };
          set({
            user: result.user,
            accessToken: result.accessToken ?? null,
            isAuthenticated: true,
            isLoading: false,
          });
          useUserStore.getState().setUser(result.user);
          return result.user;
        } catch (error) {
          const message =
            error instanceof Error ? error.message : 'Giriş yapılamadı.';
          set({ isLoading: false, error: message });
          throw error;
        }
      },
      register: async (
        inputOrDisplayName: RegistrationInput | string,
        email?: string,
        password?: string,
      ) => {
        const input: RegistrationInput =
          typeof inputOrDisplayName === 'string'
            ? {
                displayName: inputOrDisplayName,
                email: email ?? '',
                password: password ?? '',
              }
            : inputOrDisplayName;
        validateCredentials(input);
        if (!input.displayName.trim()) {
          throw new Error('Bir görünen ad gir.');
        }
        set({ isLoading: true, error: null });

        try {
          const result = configuredAuthProvider
            ? await configuredAuthProvider.register(input)
            : {
                user: createLocalUser(input.email, input.displayName),
              };
          set({
            user: result.user,
            accessToken: result.accessToken ?? null,
            isAuthenticated: true,
            isLoading: false,
          });
          useUserStore.getState().setUser(result.user);
          return result.user;
        } catch (error) {
          const message =
            error instanceof Error ? error.message : 'Kayıt oluşturulamadı.';
          set({ isLoading: false, error: message });
          throw error;
        }
      },
      signOut: async () => {
        set({ isLoading: true, error: null });
        try {
          await configuredAuthProvider?.signOut?.();
        } finally {
          set({
            user: null,
            accessToken: null,
            isAuthenticated: false,
            isLoading: false,
          });
          useUserStore.getState().clearUser();
        }
      },
      deleteAccount: async () => {
        set({ isLoading: true, error: null });
        try {
          // Sunucu tarafı silme başarısız olursa yerel oturumu temizlemiyoruz;
          // aksi halde kullanıcı "silindi" sanır ama hesap sunucuda durur.
          await configuredAuthProvider?.deleteAccount?.();
          set({
            user: null,
            accessToken: null,
            isAuthenticated: false,
            isLoading: false,
          });
          useUserStore.getState().clearUser();
        } catch (error) {
          const message =
            error instanceof Error ? error.message : 'Hesap silinemedi.';
          set({ isLoading: false, error: message });
          throw error;
        }
      },
      resetPassword: async (email) => {
        set({ isLoading: true, error: null });
        try {
          // Sağlayıcı yoksa (yerel geliştirme modu) sessizce başarılı sayılır;
          // gerçek backend'de de adres kayıtlı değilse aynı davranış olur
          // (kullanıcı numaralandırmasını önlemek için).
          await configuredAuthProvider?.resetPassword?.(email);
          set({ isLoading: false });
        } catch (error) {
          const message =
            error instanceof Error ? error.message : 'Bağlantı gönderilemedi.';
          set({ isLoading: false, error: message });
          throw error;
        }
      },
      adoptAuthenticatedUser: (user, accessToken) => {
        set({
          user,
          accessToken: accessToken ?? null,
          isAuthenticated: true,
          isLoading: false,
          error: null,
        });
        useUserStore.getState().setUser(user);
      },
      clearError: () => set({ error: null }),
      setHasHydrated: (hasHydrated) => set({ hasHydrated }),
    }),
    {
      name: createStorageName('auth'),
      storage: yomyomStorage,
      version: STORE_STORAGE_VERSION,
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated,
      }),
      onRehydrateStorage: () => (state) => state?.setHasHydrated(true),
    },
  ),
);

export const authStore = useAuthStore;
