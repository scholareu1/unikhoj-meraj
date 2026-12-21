import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  clearUserKeysFromStorage,
  createEmptyUserCollections,
  getScopedUserStorageKey,
  isRecordOwnedByUser,
  isValidUuid,
  readScopedUserCache,
  writeScopedUserCache,
  type StorageLike
} from './userDataIsolation.ts';

function createMemoryStorage(initial: Record<string, string> = {}): StorageLike {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    get length() {
      return map.size;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    getItem(key: string) {
      return map.has(key) ? (map.get(key) as string) : null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
    removeItem(key: string) {
      map.delete(key);
    }
  };
}

describe('Per-User Data Isolation Helpers', () => {
  it('initializes every new account with empty personal collections (0 items)', () => {
    const empty = createEmptyUserCollections();
    assert.deepEqual(empty.savedUniversityIds, []);
    assert.deepEqual(empty.savedScholarshipIds, []);
    assert.deepEqual(empty.compareListIds, []);
    assert.deepEqual(empty.inquiries, []);
  });

  it('refuses to generate scoped keys for missing or generic/shared IDs', () => {
    assert.equal(getScopedUserStorageKey('unikhoj_user_profile', ''), null);
    assert.equal(getScopedUserStorageKey('unikhoj_user_profile', null), null);
    assert.equal(getScopedUserStorageKey('unikhoj_user_profile', 'usr-demo-nepali'), null);
    assert.equal(getScopedUserStorageKey('unikhoj_user_profile', 'usr-guest-session'), null);
    assert.equal(
      getScopedUserStorageKey('unikhoj_user_profile', 'user-a-uuid'),
      'unikhoj_user_profile_user-a-uuid'
    );
  });

  it('isolates cached data strictly between User A and User B and cleans up on logout', () => {
    const storage = createMemoryStorage({
      unikhoj_universities_v2: '[{"id":"uni-public"}]',
      unikhoj_currency_v1: 'NPR',
      unikhoj_auth_user_v2: '{"id":"stale"}',
      unikhoj_all_inquiries_v3: '[{"id":"US-999"}]',
      unikhoj_supabase_backup_user: '{"savedUniversityIds":["uni-vit-vellore"]}'
    });

    // User A writes scoped profile
    assert.equal(
      writeScopedUserCache(storage, 'unikhoj_user_profile', 'uid-user-a', {
        id: 'uid-user-a',
        savedUniversityIds: ['uni-kiit']
      }),
      true
    );

    // User B cannot read User A's cache
    assert.equal(readScopedUserCache(storage, 'unikhoj_user_profile', 'uid-user-b'), null);

    // User A reads own cache
    assert.deepEqual(readScopedUserCache(storage, 'unikhoj_user_profile', 'uid-user-a'), {
      id: 'uid-user-a',
      savedUniversityIds: ['uni-kiit']
    });

    // Logout wipes all user-specific & legacy unscoped keys while preserving public catalog/currency
    clearUserKeysFromStorage(storage);
    assert.equal(storage.getItem('unikhoj_auth_user_v2'), null);
    assert.equal(storage.getItem('unikhoj_all_inquiries_v3'), null);
    assert.equal(storage.getItem('unikhoj_supabase_backup_user'), null);
    assert.equal(storage.getItem('unikhoj_user_profile_uid-user-a'), null);
    assert.equal(storage.getItem('unikhoj_universities_v2'), '[{"id":"uni-public"}]');
    assert.equal(storage.getItem('unikhoj_currency_v1'), 'NPR');
  });

  it('enforces strict user_id ownership matching even if emails collide or differ', () => {
    const userA = { id: '11111111-1111-4111-8111-111111111111', email: 'a@example.com' };
    const userB = { id: '22222222-2222-4222-8222-222222222222', email: 'b@example.com' };

    const recOwnedByA = { id: 'US-1', userId: userA.id, studentEmail: userA.email };
    const recCollidingEmailOwnedByA = { id: 'US-2', userId: userA.id, studentEmail: userB.email };
    const recLegacyNoUserIdForA = { id: 'US-3', userId: '', studentEmail: userA.email };
    const recGenericDemo = { id: 'US-4', userId: 'usr-demo-nepali', studentEmail: userA.email };

    assert.equal(isRecordOwnedByUser(recOwnedByA, userA), true);
    assert.equal(isRecordOwnedByUser(recOwnedByA, userB), false);
    assert.equal(isRecordOwnedByUser(recCollidingEmailOwnedByA, userB), false);
    assert.equal(isRecordOwnedByUser(recLegacyNoUserIdForA, userA), true);
    assert.equal(isRecordOwnedByUser(recLegacyNoUserIdForA, userB), false);
    assert.equal(isRecordOwnedByUser(recGenericDemo, userA), true); // falls back to email match for legacy generic row
    assert.equal(isRecordOwnedByUser(recGenericDemo, userB), false);

    assert.equal(isValidUuid(userA.id), true);
    assert.equal(isValidUuid('usr-12345'), false);
  });
});
