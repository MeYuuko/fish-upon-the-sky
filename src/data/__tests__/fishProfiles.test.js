import { describe, expect, it } from 'vitest';
import {
  DEFAULT_FISH_CUTOUTS,
  DEFAULT_FISH_PHOTOS,
  buildMemberProfiles,
  serializeMemberProfile,
} from '../fishProfiles.js';

const BASE_PEOPLE = [
  { id: 'bao', name: 'Bảo', color: 'blue' },
  { id: 'hang', name: 'Hằng', color: 'lemon' },
  { id: 'diem', name: 'Diễm', color: 'cream' },
  { id: 'quynh', name: 'Quỳnh', color: 'sky' },
  { id: 'quoc-anh', name: 'Quốc Anh', color: 'cream' },
  { id: 'thu', name: 'Thư', color: 'lemon' },
  { id: 'thien', name: 'Thiên', color: 'blue' },
];

describe('buildMemberProfiles & serializeMemberProfile', () => {
  it('builds all 7 default profiles with photos, cutouts, and merges overrides', () => {
    const profiles = buildMemberProfiles(BASE_PEOPLE, {
      bao: {
        nickname: 'Bảo Custom',
        roles: ['Planner', 'Driver'],
        customPhoto: 'https://example.com/bao.webp',
      },
    });

    expect(profiles).toHaveLength(7);

    const bao = profiles.find((p) => p.id === 'bao');
    expect(bao).toMatchObject({
      id: 'bao',
      name: 'Bảo',
      nickname: 'Bảo Custom',
      roles: ['Planner', 'Driver'],
      defaultPhoto: DEFAULT_FISH_PHOTOS.bao,
      cutoutPhoto: DEFAULT_FISH_CUTOUTS.bao.src,
      customPhoto: 'https://example.com/bao.webp',
    });

    const hang = profiles.find((p) => p.id === 'hang');
    expect(hang.defaultPhoto).toBe(DEFAULT_FISH_PHOTOS.hang);
    expect(hang.cutoutPhoto).toBe(DEFAULT_FISH_CUTOUTS.hang.src);
  });

  it('serializes only persisted profile fields without leaking static image URLs', () => {
    const [bao] = buildMemberProfiles([BASE_PEOPLE[0]], {});
    const serialized = serializeMemberProfile(bao);

    expect(serialized).toHaveProperty('nickname', bao.nickname);
    expect(serialized).toHaveProperty('avatarId', bao.avatarId);
    expect(serialized).not.toHaveProperty('defaultPhoto');
    expect(serialized).not.toHaveProperty('cutoutPhoto');
    expect(serialized).not.toHaveProperty('cutoutWidth');
  });
});
