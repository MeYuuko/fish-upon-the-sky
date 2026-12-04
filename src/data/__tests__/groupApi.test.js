import { describe, expect, it, vi } from 'vitest';
import { loadAll, setBusyDay, setVote, todayKey } from '../groupApi.js';

function createMockClient(tableResponses = {}) {
  return {
    from: vi.fn((table) => {
      const response = tableResponses[table] ?? { data: [], error: null };
      const builder = {
        select: vi.fn(() => builder),
        order: vi.fn(() => builder),
        limit: vi.fn(() => builder),
        upsert: vi.fn(async () => response),
        delete: vi.fn(() => builder),
        match: vi.fn(async () => response),
        then: (resolve, reject) => Promise.resolve(response).then(resolve, reject),
      };
      return builder;
    }),
  };
}

describe('todayKey', () => {
  it('returns YYYY-MM-DD in local time', () => {
    const key = todayKey();
    expect(key).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('loadAll', () => {
  it('normalizes polls, votes, outings, busy days, and ripples', async () => {
    const client = createMockClient({
      member_profiles: {
        data: [{ member_id: 'bao', data: { nickname: 'BaoBao' } }],
        error: null,
      },
      polls: {
        data: [
          {
            id: 'poll-old',
            data: {
              title: 'Past Poll',
              deadlineDate: '2020-01-01',
              options: [{ id: '2020-01-02', label: 'Jan 2' }],
            },
          },
          {
            id: 'poll-open',
            data: {
              title: 'Future Poll',
              deadlineDate: '2099-12-31',
              options: [{ id: '2099-12-31', label: 'Dec 31' }],
              placeOptions: ['West Lake'],
              budgetOptions: ['Under 300k'],
            },
          },
        ],
        error: null,
      },
      poll_votes: {
        data: [
          { poll_id: 'poll-open', member_id: 'bao', kind: 'votes', option: '2099-12-31' },
          { poll_id: 'poll-open', member_id: 'bao', kind: 'placeVotes', option: 'West Lake' },
          { poll_id: 'poll-open', member_id: 'hang', kind: 'budgetVotes', option: 'Under 300k' },
        ],
        error: null,
      },
      outings: {
        data: [{ id: 'outing-1', data: { title: 'Coffee', status: 'Planning' } }],
        error: null,
      },
      busy_days: {
        data: [
          { member_id: 'bao', day: '2026-12-10' },
          { member_id: 'bao', day: '2026-12-11' },
        ],
        error: null,
      },
      ripples: {
        data: [
          {
            id: 'rip-1',
            member_id: 'hang',
            image_url: 'https://example.com/a.webp',
            caption: 'Sunset',
            place: 'West Lake',
            trip_id: 'outing-1',
            created_at: '2026-12-01T10:00:00Z',
          },
        ],
        error: null,
      },
      ripple_reactions: {
        data: [{ ripple_id: 'rip-1', member_id: 'bao', emoji: '❤️' }],
        error: null,
      },
      ripple_notes: {
        data: [
          {
            id: 'note-1',
            ripple_id: 'rip-1',
            member_id: 'diem',
            text: 'Nice!',
            created_at: '2026-12-01T10:05:00Z',
          },
        ],
        error: null,
      },
    });

    const result = await loadAll(client);

    expect(result.profiles.bao).toEqual({ nickname: 'BaoBao' });
    expect(result.polls[0]).toMatchObject({ id: 'poll-old', status: 'Closed' });
    expect(result.polls[1]).toMatchObject({
      id: 'poll-open',
      status: 'Voting',
      votes: { bao: ['2099-12-31'] },
      placeVotes: { bao: ['West Lake'] },
      budgetVotes: { hang: ['Under 300k'] },
    });
    expect(result.outings[0]).toMatchObject({
      id: 'outing-1',
      title: 'Coffee',
      photos: [],
      places: [],
      notes: [],
    });
    expect(result.busyDays).toEqual({ bao: ['2026-12-10', '2026-12-11'] });
    expect(result.ripples).toEqual([
      {
        id: 'rip-1',
        memberId: 'hang',
        imageUrl: 'https://example.com/a.webp',
        caption: 'Sunset',
        place: 'West Lake',
        tripId: 'outing-1',
        createdAt: '2026-12-01T10:00:00Z',
        reactions: { '❤️': ['bao'] },
        notes: [
          {
            id: 'note-1',
            memberId: 'diem',
            text: 'Nice!',
            createdAt: '2026-12-01T10:05:00Z',
          },
        ],
      },
    ]);
  });

  it('returns empty ripples when ripples schema is missing (42P01 / PGRST205)', async () => {
    const client = createMockClient({
      ripples: { data: null, error: { code: 'PGRST205', message: 'table ripples not found' } },
      ripple_reactions: { data: [], error: null },
      ripple_notes: { data: [], error: null },
    });

    const result = await loadAll(client);
    expect(result.ripples).toEqual([]);
  });

  it('throws when a core table returns an error', async () => {
    const client = createMockClient({
      polls: { data: null, error: new Error('RLS denied') },
    });

    await expect(loadAll(client)).rejects.toThrow('RLS denied');
  });
});

describe('setVote & setBusyDay', () => {
  it('upserts when selected=true and deletes when selected=false', async () => {
    const upsertFn = vi.fn(async () => ({ error: null }));
    const matchFn = vi.fn(async () => ({ error: null }));
    const deleteFn = vi.fn(() => ({ match: matchFn }));
    const client = {
      from: vi.fn(() => ({ upsert: upsertFn, delete: deleteFn })),
    };

    await setVote(client, {
      pollId: 'poll-1',
      memberId: 'bao',
      kind: 'votes',
      option: '2026-12-20',
      selected: true,
    });
    expect(upsertFn).toHaveBeenCalledWith(
      { poll_id: 'poll-1', member_id: 'bao', kind: 'votes', option: '2026-12-20' },
      { onConflict: 'poll_id,member_id,kind,option', ignoreDuplicates: true },
    );

    await setVote(client, {
      pollId: 'poll-1',
      memberId: 'bao',
      kind: 'votes',
      option: '2026-12-20',
      selected: false,
    });
    expect(matchFn).toHaveBeenCalledWith({
      poll_id: 'poll-1',
      member_id: 'bao',
      kind: 'votes',
      option: '2026-12-20',
    });

    await setBusyDay(client, 'bao', '2026-12-20', true);
    expect(upsertFn).toHaveBeenCalledWith(
      { member_id: 'bao', day: '2026-12-20' },
      { onConflict: 'member_id,day', ignoreDuplicates: true },
    );

    await setBusyDay(client, 'bao', '2026-12-20', false);
    expect(matchFn).toHaveBeenCalledWith({ member_id: 'bao', day: '2026-12-20' });
  });
});
