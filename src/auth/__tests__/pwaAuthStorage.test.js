import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearCachedMember,
  pwaAuthStorage,
  readCachedMember,
  readStoredSupabaseSession,
  writeCachedMember,
} from '../pwaAuthStorage.js';

describe('pwaAuthStorage', () => {
  beforeEach(async () => {
    localStorage.clear();
    for (const part of document.cookie.split(';')) {
      const name = part.split('=')[0]?.trim();
      if (name) {
        document.cookie = `${name}=; Path=/; Max-Age=0`;
      }
    }
    await clearCachedMember();
  });

  it('round-trips cached member in localStorage and clears cleanly', async () => {
    await writeCachedMember({ userId: 'u-1', email: 'bao@example.com', memberId: 'bao' });

    const cached = await readCachedMember('u-1');
    expect(cached).toMatchObject({ userId: 'u-1', email: 'bao@example.com', memberId: 'bao' });
    expect(await readCachedMember('u-other')).toBeNull();

    await clearCachedMember();
    expect(await readCachedMember('u-1')).toBeNull();
  });

  it('falls back to chunked cookies when localStorage is cleared', async () => {
    await writeCachedMember({ userId: 'u-2', email: 'hang@example.com', memberId: 'hang' });
    localStorage.clear();

    const recovered = await readCachedMember('u-2');
    expect(recovered).toMatchObject({ userId: 'u-2', email: 'hang@example.com', memberId: 'hang' });
  });

  it('reads stored Supabase session when present and returns null otherwise', async () => {
    const url = 'https://abcdefgh.supabase.co';
    expect(await readStoredSupabaseSession(url)).toBeNull();

    await pwaAuthStorage.setItem(
      'sb-abcdefgh-auth-token',
      JSON.stringify({
        currentSession: {
          refresh_token: 'rt-123',
          user: { id: 'u-1', email: 'bao@example.com' },
        },
      }),
    );

    const session = await readStoredSupabaseSession(url);
    expect(session).toMatchObject({
      refresh_token: 'rt-123',
      user: { id: 'u-1', email: 'bao@example.com' },
    });
  });
});
