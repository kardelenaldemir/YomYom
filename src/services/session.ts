import * as SecureStore from 'expo-secure-store';

const SESSION_KEY = 'yomyom.session.v1';
const SESSION_KEYCHAIN_SERVICE = 'com.yomyom.app.session';

const secureStoreOptions: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  keychainService: SESSION_KEYCHAIN_SERVICE,
};

export interface SecureSession {
  accessToken: string;
  refreshToken?: string;
  userId?: string;
  /** Unix time in milliseconds. */
  expiresAt?: number;
}

export type SessionStorageErrorCode =
  | 'unavailable'
  | 'invalid-session'
  | 'read-failed'
  | 'write-failed'
  | 'delete-failed';

export class SessionStorageError extends Error {
  readonly code: SessionStorageErrorCode;
  readonly causeValue?: unknown;

  constructor(
    code: SessionStorageErrorCode,
    message: string,
    causeValue?: unknown,
  ) {
    super(message);
    this.name = 'SessionStorageError';
    this.code = code;
    this.causeValue = causeValue;
  }
}

export async function isSecureSessionStorageAvailable(): Promise<boolean> {
  try {
    return await SecureStore.isAvailableAsync();
  } catch {
    return false;
  }
}

async function assertSecureStoreAvailable(): Promise<void> {
  if (!(await isSecureSessionStorageAvailable())) {
    throw new SessionStorageError(
      'unavailable',
      'Bu cihazda güvenli oturum depolaması kullanılamıyor.',
    );
  }
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isOptionalNonEmptyString(value: unknown): value is string | undefined {
  return value === undefined || isNonEmptyString(value);
}

function isOptionalExpiry(value: unknown): value is number | undefined {
  return (
    value === undefined ||
    (typeof value === 'number' &&
      Number.isFinite(value) &&
      value > 0)
  );
}

function isSecureSession(value: unknown): value is SecureSession {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return (
    isNonEmptyString(candidate.accessToken) &&
    isOptionalNonEmptyString(candidate.refreshToken) &&
    isOptionalNonEmptyString(candidate.userId) &&
    isOptionalExpiry(candidate.expiresAt)
  );
}

function validateSession(session: SecureSession): SecureSession {
  if (!isSecureSession(session)) {
    throw new SessionStorageError(
      'invalid-session',
      'Oturum, geçerli bir accessToken içermelidir.',
    );
  }

  return {
    accessToken: session.accessToken,
    ...(session.refreshToken === undefined
      ? {}
      : { refreshToken: session.refreshToken }),
    ...(session.userId === undefined ? {} : { userId: session.userId }),
    ...(session.expiresAt === undefined
      ? {}
      : { expiresAt: session.expiresAt }),
  };
}

/**
 * Stores only authentication material. Profile, step, reward, and character
 * data belong in their own persistence/sync layers.
 */
export async function saveSecureSession(
  session: SecureSession,
): Promise<void> {
  const validated = validateSession(session);
  await assertSecureStoreAvailable();

  try {
    await SecureStore.setItemAsync(
      SESSION_KEY,
      JSON.stringify(validated),
      secureStoreOptions,
    );
  } catch (error) {
    throw new SessionStorageError(
      'write-failed',
      'Oturum güvenli depolamaya yazılamadı.',
      error,
    );
  }
}

export async function getSecureSession(): Promise<SecureSession | null> {
  await assertSecureStoreAvailable();

  let serialized: string | null;
  try {
    serialized = await SecureStore.getItemAsync(
      SESSION_KEY,
      secureStoreOptions,
    );
  } catch (error) {
    throw new SessionStorageError(
      'read-failed',
      'Güvenli oturum okunamadı.',
      error,
    );
  }

  if (serialized === null) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(serialized);
    if (!isSecureSession(parsed)) {
      await clearSecureSession();
      return null;
    }
    return parsed;
  } catch (error) {
    if (error instanceof SessionStorageError) {
      throw error;
    }

    // Corrupted/non-JSON values cannot be trusted as credentials.
    await clearSecureSession();
    return null;
  }
}

export async function clearSecureSession(): Promise<void> {
  await assertSecureStoreAvailable();

  try {
    await SecureStore.deleteItemAsync(SESSION_KEY, secureStoreOptions);
  } catch (error) {
    throw new SessionStorageError(
      'delete-failed',
      'Güvenli oturum silinemedi.',
      error,
    );
  }
}

export function isSecureSessionExpired(
  session: SecureSession,
  now = Date.now(),
  clockSkewMs = 30_000,
): boolean {
  if (session.expiresAt === undefined) {
    return false;
  }

  return session.expiresAt <= now + Math.max(0, clockSkewMs);
}

export async function updateSecureAccessToken(
  accessToken: string,
  expiresAt?: number,
): Promise<SecureSession> {
  const current = await getSecureSession();
  if (current === null) {
    throw new SessionStorageError(
      'invalid-session',
      'Güncellenecek bir oturum bulunamadı.',
    );
  }

  const updated: SecureSession = {
    ...current,
    accessToken,
    ...(expiresAt === undefined ? {} : { expiresAt }),
  };
  await saveSecureSession(updated);
  return updated;
}
