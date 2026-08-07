import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';

import { createSupabaseAuthProvider } from '../src/services/supabaseAuthProvider';

const supabaseUser = {
  id: 'user-123',
  email: 'walker@example.com',
  created_at: '2026-08-01T10:00:00.000Z',
  updated_at: '2026-08-02T10:00:00.000Z',
  last_sign_in_at: '2026-08-06T10:00:00.000Z',
  user_metadata: { display_name: 'Walker' },
};

function clientWith(overrides: Record<string, unknown> = {}) {
  const auth = {
    getSession: vi.fn().mockResolvedValue({
      data: {
        session: { access_token: 'signed-token', user: supabaseUser },
      },
      error: null,
    }),
    getClaims: vi.fn().mockResolvedValue({
      data: { claims: { sub: supabaseUser.id } },
      error: null,
    }),
    signOut: vi.fn().mockResolvedValue({ error: null }),
    onAuthStateChange: vi.fn().mockReturnValue({
      data: { subscription: { unsubscribe: vi.fn() } },
    }),
    ...overrides,
  };
  const functions = { invoke: vi.fn() };
  return {
    client: { auth, functions } as unknown as SupabaseClient,
    auth,
    functions,
  };
}

describe('Supabase auth provider', () => {
  it('restores only a session whose signed claims match the user', async () => {
    const { client, auth } = clientWith();

    const result = await createSupabaseAuthProvider(client).getSession();

    expect(auth.getClaims).toHaveBeenCalledWith('signed-token');
    expect(result).toMatchObject({
      accessToken: 'signed-token',
      user: { id: supabaseUser.id, email: supabaseUser.email },
    });
  });

  it('rejects a locally persisted user that does not match the JWT subject', async () => {
    const { client, auth } = clientWith({
      getClaims: vi.fn().mockResolvedValue({
        data: { claims: { sub: 'another-user' } },
        error: null,
      }),
    });

    await expect(createSupabaseAuthProvider(client).getSession()).resolves.toBeNull();
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });

  it('requires a positive server confirmation before reporting deletion', async () => {
    const { client, functions } = clientWith();
    functions.invoke.mockResolvedValue({ data: { success: false }, error: null });

    await expect(createSupabaseAuthProvider(client).deleteAccount()).rejects.toThrow(
      'Hesap silinemedi.',
    );
  });

  it('does not accept the unverified initial storage event a second time', () => {
    let emit: ((event: string, session: unknown) => void) | undefined;
    const { client } = clientWith({
      onAuthStateChange: vi.fn().mockImplementation((listener) => {
        emit = listener;
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      }),
    });
    const listener = vi.fn();

    createSupabaseAuthProvider(client).onAuthStateChange(listener);
    const session = { access_token: 'signed-token', user: supabaseUser };
    emit?.('INITIAL_SESSION', session);
    expect(listener).not.toHaveBeenCalled();

    emit?.('SIGNED_IN', session);
    expect(listener).toHaveBeenCalledWith(
      expect.objectContaining({ user: expect.objectContaining({ id: supabaseUser.id }) }),
    );
  });
});
