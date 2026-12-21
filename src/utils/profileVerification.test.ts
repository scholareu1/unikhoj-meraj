import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateProfileVerification } from './profileVerification.ts';

describe('Smart Student Profile Verification Logic', () => {
  it('marks profile as Unverified when any required personal, contact, or academic detail is missing', () => {
    const missingCity = evaluateProfileVerification({
      name: 'Aarav Sharma',
      email: 'aarav@example.com',
      phone: '+977 9841234567',
      address: '',
      cityInNepal: '',
      qualification: 'NEB +2 Science (PCM / PCB)',
      courseInterest: 'B.Tech Computer Science & Engineering (AI/ML)',
      avatar: 'https://example.com/photo.jpg'
    });

    assert.equal(missingCity.isVerified, false);
    assert.equal(missingCity.statusLabel, 'Unverified');
    assert.deepEqual(missingCity.missingFields, ['City in Nepal']);
    assert.equal(missingCity.completedCount, 5);
    assert.equal(missingCity.completionPercentage, 83);

    const missingCourseQualPhone = evaluateProfileVerification({
      name: 'Sita Gurung',
      email: 'sita@example.com',
      cityInNepal: 'Pokhara'
    });
    assert.equal(missingCourseQualPhone.isVerified, false);
    assert.equal(missingCourseQualPhone.statusLabel, 'Unverified');
    assert.deepEqual(missingCourseQualPhone.missingFields, [
      'WhatsApp / Phone',
      'Qualification',
      'Target Course'
    ]);
    assert.equal(missingCourseQualPhone.completionPercentage, 50);
  });

  it('automatically marks profile as Verified when all 6 required personal, contact, and academic details are filled even WITHOUT a profile photo', () => {
    const verifiedNoPhoto = evaluateProfileVerification({
      name: 'Aarav Sharma',
      email: 'aarav@example.com',
      phone: '9841234567',
      cityInNepal: 'Lalitpur',
      qualification: 'NEB +2 Science (PCM / PCB)',
      courseInterest: 'B.Tech Computer Science & Engineering (AI/ML)',
      avatar: undefined
    });

    assert.equal(verifiedNoPhoto.isVerified, true);
    assert.equal(verifiedNoPhoto.statusLabel, 'Verified');
    assert.deepEqual(verifiedNoPhoto.missingFields, []);
    assert.equal(verifiedNoPhoto.completedCount, 6);
    assert.equal(verifiedNoPhoto.completionPercentage, 100);
  });

  it('recognizes qualification and target course saved inside savedMatchProfile', () => {
    const fromMatch = evaluateProfileVerification({
      name: 'Bikash Thapa',
      email: 'bikash@example.com',
      phone: '+977 9805007407',
      address: 'Birgunj',
      savedMatchProfile: {
        currentQualification: 'NEB +2 Management',
        percentage: 78,
        preferredDegree: 'BBA',
        preferredStream: 'Management',
        preferredStates: ['Delhi NCR'],
        annualTuitionBudgetINR: 200000
      }
    });

    assert.equal(fromMatch.isVerified, true);
    assert.equal(fromMatch.statusLabel, 'Verified');
    assert.equal(fromMatch.completionPercentage, 100);
  });
});
