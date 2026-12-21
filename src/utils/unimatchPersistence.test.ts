import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PENDING_UNIMATCH_STORAGE_KEY,
  savePendingUniMatchData,
  readPendingUniMatchData,
  clearPendingUniMatchData,
  saveUserUniMatchDefaults,
  loadUserUniMatchDefaults,
  resolveInitialUniMatchState,
  type StorageLike
} from './unimatchPersistence';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => (map.has(k) ? map.get(k)! : null),
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    }
  };
}

test('pending UniMatch payload saves to sessionStorage and localStorage and clears cleanly', () => {
  const session = createMemoryStorage();
  const local = createMemoryStorage();

  const saved = savePendingUniMatchData(
    {
      studentName: 'Rohan Gurung',
      studentEmail: '',
      studentPhone: '',
      nationality: 'Nepali',
      currentQualification: 'NEB +2 Science (Physics, Chemistry, Maths)',
      percentage: 86.5,
      preferredDegree: 'B.Tech / B.E.',
      preferredStream: 'Engineering & Tech',
      annualTuitionBudgetINR: 200000,
      preferredStates: ['Karnataka'],
      requiresHostel: true,
      scholarshipPriority: 'High'
    },
    { session, local }
  );

  assert.equal(saved.resumeGeneration, true);
  assert.ok(session.getItem(PENDING_UNIMATCH_STORAGE_KEY));
  assert.ok(local.getItem(PENDING_UNIMATCH_STORAGE_KEY));

  const restored = readPendingUniMatchData({ session, local });
  assert.equal(restored?.profile.studentName, 'Rohan Gurung');
  assert.equal(restored?.profile.percentage, 86.5);
  assert.equal(restored?.profile.annualTuitionBudgetINR, 200000);
  assert.deepEqual(restored?.profile.preferredStates, ['Karnataka']);

  // Fallback to localStorage if sessionStorage was cleared
  session.removeItem(PENDING_UNIMATCH_STORAGE_KEY);
  const fromLocal = readPendingUniMatchData({ session, local });
  assert.equal(fromLocal?.profile.studentName, 'Rohan Gurung');

  clearPendingUniMatchData({ session, local });
  assert.equal(readPendingUniMatchData({ session, local }), null);
});

test('user defaults are isolated per user ID/email and overwrite cleanly on edits', () => {
  const local = createMemoryStorage();
  const userA = { id: 'usr-101', email: 'rohan@example.com', name: 'Rohan Gurung', phone: '+977 9800000001' };
  const userB = { id: 'usr-202', email: 'sita@example.com', name: 'Sita Rai', phone: '+977 9800000002' };

  saveUserUniMatchDefaults(
    userA,
    {
      studentName: 'Rohan Gurung',
      studentEmail: 'rohan@example.com',
      studentPhone: '+977 9800000001',
      nationality: 'Nepali',
      currentQualification: 'NEB +2 Science (Physics, Chemistry, Maths)',
      percentage: 88,
      preferredDegree: 'B.Tech / B.E.',
      preferredStream: 'Engineering & Tech',
      annualTuitionBudgetINR: 250000,
      preferredStates: ['Punjab'],
      requiresHostel: false,
      scholarshipPriority: 'High'
    },
    local
  );

  const loadedA = loadUserUniMatchDefaults(userA, local);
  assert.equal(loadedA?.studentName, 'Rohan Gurung');
  assert.equal(loadedA?.percentage, 88);
  assert.equal(loadedA?.annualTuitionBudgetINR, 250000);
  assert.equal(loadedA?.requiresHostel, false);
  assert.equal(loadUserUniMatchDefaults(userB, local), null);

  // Updating defaults persists latest edits
  saveUserUniMatchDefaults(
    userA,
    {
      ...loadedA!,
      studentName: 'Rohan G. Thapa',
      percentage: 91.5,
      annualTuitionBudgetINR: 300000
    },
    local
  );

  const updatedA = loadUserUniMatchDefaults(userA, local);
  assert.equal(updatedA?.studentName, 'Rohan G. Thapa');
  assert.equal(updatedA?.percentage, 91.5);
  assert.equal(updatedA?.annualTuitionBudgetINR, 300000);
});

test('resolveInitialUniMatchState follows pending > user.savedMatchProfile > localStorage defaults > base defaults', () => {
  const local = createMemoryStorage();
  const user: any = {
    id: 'usr-101',
    email: 'rohan@example.com',
    name: 'Rohan Gurung',
    phone: '+977 9800000001',
    role: 'student',
    savedUniversityIds: [],
    savedScholarshipIds: [],
    savedMatchProfile: {
      studentName: 'Saved Account Name',
      studentEmail: 'rohan@example.com',
      studentPhone: '+977 9800000001',
      nationality: 'Nepali',
      currentQualification: 'NEB +2 Management (Business / Commerce / Hotel Mgmt / Computer)',
      percentage: 81,
      preferredDegree: 'BBA',
      preferredStream: 'Management & Commerce',
      annualTuitionBudgetINR: 150000,
      preferredStates: ['Delhi NCR'],
      requiresHostel: true,
      scholarshipPriority: 'High'
    }
  };

  // Account savedMatchProfile wins when no pending payload exists
  const fromAccount = resolveInitialUniMatchState(user, null, local);
  assert.equal(fromAccount.profile.studentName, 'Saved Account Name');
  assert.equal(fromAccount.profile.percentage, 81);
  assert.equal(fromAccount.profile.preferredDegree, 'BBA');
  assert.equal(fromAccount.hasSavedScore, true);

  // Pending payload wins over account savedMatchProfile
  const fromPending = resolveInitialUniMatchState(
    user,
    {
      profile: {
        ...user.savedMatchProfile,
        studentName: 'Pending Guest Name',
        percentage: 93
      },
      savedAt: new Date().toISOString(),
      resumeGeneration: true
    },
    local
  );
  assert.equal(fromPending.profile.studentName, 'Pending Guest Name');
  assert.equal(fromPending.profile.percentage, 93);
  assert.equal(fromPending.hasSavedScore, true);

  // Guest with no pending payload has blank score flag
  const guest = resolveInitialUniMatchState(null, null, local);
  assert.equal(guest.hasSavedScore, false);
  assert.equal(guest.profile.studentName, '');
});
