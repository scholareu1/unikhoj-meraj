import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isLegacyMockInquiry,
  doesInquiryBelongToUser,
  getUserTrackedApplications,
  buildTrackedApplicationFromSubmission,
  createStandardApplicationDocuments,
  validateRequiredApplicationDocuments
} from './applicationTrackingSync.ts';
import type { AdmissionInquiry, UserAccount } from '../types/index.ts';

const sampleLoggedInUser: UserAccount = {
  id: 'usr-real-101',
  name: 'Sita Gurung',
  email: 'sita.gurung@gmail.com',
  phone: '+977 9841112233',
  role: 'student',
  savedUniversityIds: [],
  savedScholarshipIds: [],
  compareListIds: [],
  inquiries: [],
  isVerified: true
};

const dummyRohanCard: AdmissionInquiry = {
  id: 'US-890089',
  userId: 'usr-supabase-live',
  studentName: 'Rohan Thapa',
  studentEmail: 'rohan.thapa@example.com',
  studentPhone: '+977 9841223344',
  permanentAddressNepal: 'Kathmandu, Nepal',
  selectedUniversityId: 'uni-vit-vellore',
  selectedUniversityName: 'Vellore Institute of Technology',
  selectedCourseId: 'course-live',
  selectedCourseName: 'B.Tech in Computer Science & Engineering (B.Tech)',
  currentQualification: 'NEB +2 Science',
  marksPercentage: 76,
  status: 'Inquiry Submitted',
  counselorNotes: 'Test card',
  documents: [],
  missingDocumentsCount: 3,
  createdAt: '2026-03-01T00:00:00Z',
  updatedAt: '2026-03-01T00:00:00Z',
  consentGiven: true
};

const dummyAaravCard: AdmissionInquiry = {
  ...dummyRohanCard,
  id: 'US-146782',
  studentName: 'Aarav Subedi',
  studentEmail: 'aarav.subedi@example.com'
};

describe('applicationTrackingSync', () => {
  it('filters out hardcoded mock inquiries and Rohan Thapa / Aarav Subedi dummy cards', () => {
    assert.equal(isLegacyMockInquiry(dummyRohanCard, sampleLoggedInUser.email, sampleLoggedInUser.name), true);
    assert.equal(isLegacyMockInquiry(dummyAaravCard, sampleLoggedInUser.email, sampleLoggedInUser.name), true);
    assert.equal(isLegacyMockInquiry({ id: 'inq-516658', studentName: 'Kshitiz Bhandari' }), true);
    assert.equal(doesInquiryBelongToUser(dummyRohanCard, sampleLoggedInUser), false);
    assert.equal(doesInquiryBelongToUser(dummyAaravCard, sampleLoggedInUser), false);
  });

  it('returns an empty array (0 applications) when logged-in user has not applied yet', () => {
    const tracked = getUserTrackedApplications(sampleLoggedInUser, [dummyRohanCard, dummyAaravCard]);
    assert.equal(tracked.length, 0);
  });

  it('links newly submitted university inquiry to the logged-in user and updates tracked list dynamically', () => {
    const app1 = buildTrackedApplicationFromSubmission({
      id: 'US-774411',
      currentUser: sampleLoggedInUser,
      studentName: 'Sita Gurung',
      studentEmail: 'sita.gurung@gmail.com',
      studentPhone: '+977 9841112233',
      targetUniversityName: 'Manipal Academy of Higher Education',
      targetCourseName: 'B.Tech CSE (AI & ML)',
      marksPercentage: '84.5%'
    });

    assert.equal(app1.id, 'US-774411');
    assert.equal(app1.userId, 'usr-real-101');
    assert.equal(app1.studentEmail, 'sita.gurung@gmail.com');
    assert.equal(app1.selectedUniversityName, 'Manipal Academy of Higher Education');
    assert.equal(app1.selectedCourseName, 'B.Tech CSE (AI & ML)');
    assert.equal(app1.status, 'Inquiry Submitted');
    assert.equal(app1.documents.length, 6);
    assert.equal(app1.missingDocumentsCount, 3);

    const updatedUser: UserAccount = {
      ...sampleLoggedInUser,
      inquiries: [app1]
    };

    const tracked = getUserTrackedApplications(updatedUser, [dummyRohanCard, dummyAaravCard, app1]);
    assert.equal(tracked.length, 1);
    assert.equal(tracked[0].id, 'US-774411');
    assert.equal(tracked[0].selectedUniversityName, 'Manipal Academy of Higher Education');
  });

  it('enforces the 6-item Document Checklist schema with 3 Required and 3 Optional documents', () => {
    const docs = createStandardApplicationDocuments();
    assert.equal(docs.length, 6);

    const byId = Object.fromEntries(docs.map((d) => [d.id, d]));
    assert.equal(byId['doc-see'].required, true);
    assert.equal(byId['doc-12-trans'].required, true);
    assert.equal(byId['doc-cit'].required, true);
    assert.equal(byId['doc-photo'].required, false);
    assert.equal(byId['doc-cc'].name, 'Character Certificate (CC)');
    assert.equal(byId['doc-cc'].required, false);
    assert.equal(byId['doc-migr'].required, false);

    // Initially invalid because 3 required documents are not uploaded
    const initialValidation = validateRequiredApplicationDocuments(docs);
    assert.equal(initialValidation.valid, false);
    assert.deepEqual(initialValidation.missingRequiredIds, ['doc-see', 'doc-12-trans', 'doc-cit']);

    // Uploading only the 3 required documents allows submission even when optional docs are empty
    const withRequiredUploaded = docs.map((d) =>
      d.required ? { ...d, status: 'Uploaded' as const, fileName: `${d.id}.pdf` } : d
    );
    const afterRequiredUploaded = validateRequiredApplicationDocuments(withRequiredUploaded);
    assert.equal(afterRequiredUploaded.valid, true);
    assert.equal(afterRequiredUploaded.missingRequiredIds.length, 0);
  });
});

