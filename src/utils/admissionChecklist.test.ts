import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createCompactAdmissionDocuments,
  getCompactChecklistSummary,
  validateAdmissionSubmission,
  resolveAdmissionViewState,
  mapStageToCompactTracker,
  resolveInitialApplyExpanded
} from './admissionChecklist.ts';

describe('admissionChecklist pure helpers', () => {
  it('defines 3 strictly mandatory documents (Class 10th, Class 12th, Citizenship) and 4 optional documents', () => {
    const docs = createCompactAdmissionDocuments();
    const required = docs.filter((d) => d.required);
    const optional = docs.filter((d) => !d.required);

    assert.equal(required.length, 3);
    assert.deepEqual(
      required.map((d) => d.name),
      [
        'Class 10th Marksheet',
        'Class 12th Marksheet / Certificate',
        'Citizenship Certificate'
      ]
    );
    assert.equal(optional.length, 4);
    assert.deepEqual(
      optional.map((d) => d.name),
      ['Recent Photo', 'Character Certificate', 'Migration Certificate', 'Passport']
    );
  });

  it('blocks submission and flags missing form inputs and all 3 mandatory documents with exact error labels', () => {
    const docs = createCompactAdmissionDocuments();
    const res = validateAdmissionSubmission({
      studentName: '',
      studentPhone: '123',
      studentEmail: 'invalid',
      permanentAddress: '',
      marksPercentage: '',
      documents: docs
    });

    assert.equal(res.valid, false);
    assert.ok(res.fieldErrors.studentName);
    assert.ok(res.fieldErrors.studentPhone);
    assert.ok(res.fieldErrors.studentEmail);
    assert.ok(res.fieldErrors.permanentAddress);
    assert.ok(res.fieldErrors.marksPercentage);
    assert.equal(res.docErrors['doc-see'], 'Required — please upload Class 10th Marksheet');
    assert.equal(res.docErrors['doc-12-trans'], 'Required — please upload Class 12th Marksheet / Certificate');
    assert.equal(res.docErrors['doc-cit'], 'Required — please upload Citizenship Certificate');
    assert.equal(res.firstErrorTargetId, 'admission-field-studentName');
  });

  it('passes validation when required fields and all 3 mandatory documents are completed even if optional docs are empty', () => {
    const docs = createCompactAdmissionDocuments().map((d) =>
      d.required ? { ...d, status: 'Uploaded' as const, fileName: `${d.id}.pdf` } : d
    );

    const summary = getCompactChecklistSummary(docs);
    assert.equal(summary.requiredUploadedCount, 3);
    assert.equal(summary.requiredTotalCount, 3);
    assert.equal(summary.isReadyToSubmit, true);

    const res = validateAdmissionSubmission({
      studentName: 'Aarav Sharma',
      studentPhone: '+977 9841234567',
      studentEmail: 'aarav@example.com',
      permanentAddress: 'Pokhara',
      marksPercentage: '84.5',
      documents: docs
    });
    assert.equal(res.valid, true);
    assert.deepEqual(res.fieldErrors, {});
    assert.deepEqual(res.docErrors, {});
    assert.equal(res.firstErrorTargetId, null);
  });

  it('enforces mutually-exclusive view states so + Apply CTA, Form, and Tracker never stack', () => {
    assert.equal(resolveAdmissionViewState({ isFormOpen: false, submittedApplicationsCount: 0 }), 'apply_cta');
    assert.equal(resolveAdmissionViewState({ isFormOpen: true, submittedApplicationsCount: 0 }), 'form');
    assert.equal(resolveAdmissionViewState({ isFormOpen: true, submittedApplicationsCount: 2 }), 'form');
    assert.equal(resolveAdmissionViewState({ isFormOpen: false, submittedApplicationsCount: 1 }), 'tracker');
    assert.equal(resolveInitialApplyExpanded(false), false);
    assert.equal(resolveInitialApplyExpanded(true), true);
  });

  it('maps application stages cleanly onto the 4-step tracker stepper', () => {
    assert.deepEqual(mapStageToCompactTracker('Inquiry Submitted'), {
      stepIndex: 0,
      statusLabel: 'Submitted',
      pillTone: 'blue'
    });
    assert.deepEqual(mapStageToCompactTracker('Documents Under Verification'), {
      stepIndex: 2,
      statusLabel: 'Under Review',
      pillTone: 'amber'
    });
    assert.deepEqual(mapStageToCompactTracker('Offer Letter Issued'), {
      stepIndex: 3,
      statusLabel: 'Offer Issued',
      pillTone: 'emerald'
    });
  });
});
