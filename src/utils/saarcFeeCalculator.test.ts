import test from 'node:test';
import assert from 'node:assert';
import {
  TUITION_MIN_INR,
  TUITION_MAX_INR,
  TUITION_STEP_INR,
  SAARC_WAIVER_OPTIONS,
  HOSTEL_MESS_OPTIONS,
  COURSE_DURATION_OPTIONS,
  formatINR,
  calculateSaarcFeeBreakdown
} from './saarcFeeCalculator.ts';

test('SAARC Fee Calculator constants match strict INR range and dropdown specifications', () => {
  assert.strictEqual(TUITION_MIN_INR, 50000);
  assert.strictEqual(TUITION_MAX_INR, 500000);
  assert.strictEqual(TUITION_STEP_INR, 10000);
  assert.deepStrictEqual([...SAARC_WAIVER_OPTIONS], [0, 20, 35, 50, 100]);

  assert.strictEqual(HOSTEL_MESS_OPTIONS.length, 5);
  assert.strictEqual(HOSTEL_MESS_OPTIONS[0].label, '₹0 (Day Scholar / Self-Arranged)');
  assert.strictEqual(HOSTEL_MESS_OPTIONS[4].label, '₹1,35,000 (2-Seater AC Premium)');

  assert.strictEqual(COURSE_DURATION_OPTIONS.length, 5);
  assert.strictEqual(COURSE_DURATION_OPTIONS[0].label, '2 Years (MBA / MCA / M.Tech / M.Sc)');
  assert.strictEqual(COURSE_DURATION_OPTIONS[3].label, '5 Years (B.Arch / BA LLB / BBA LLB / Pharm.D)');
  assert.strictEqual(COURSE_DURATION_OPTIONS[4].label, '5.5 Years (MBBS / BDS)');
});

test('formatINR formats Indian Rupees with standard Indian numbering and zero NPR text', () => {
  assert.strictEqual(formatINR(50000), '₹50,000');
  assert.strictEqual(formatINR(160000), '₹1,60,000');
  assert.strictEqual(formatINR(500000), '₹5,00,000');
  assert.ok(!formatINR(500000).includes('NPR'));
});

test('calculateSaarcFeeBreakdown computes accurate INR breakdown for 4-year B.Tech and 5.5-year MBBS', () => {
  const btech = calculateSaarcFeeBreakdown({
    tuitionINR: 160000,
    hostelINR: 85000,
    scholarshipPct: 35,
    durationYears: 4
  });

  assert.strictEqual(btech.netAnnualTuitionINR, 104000);
  assert.strictEqual(btech.netAnnualTuitionFormatted, '₹1,04,000');
  assert.strictEqual(btech.totalAnnualWithHostelINR, 189000);
  assert.strictEqual(btech.totalAnnualWithHostelFormatted, '₹1,89,000');
  assert.strictEqual(btech.totalDegreeCostINR, 756000);
  assert.strictEqual(btech.totalDegreeCostFormatted, '₹7,56,000');
  assert.strictEqual(btech.totalScholarshipSavedINR, 224000);
  assert.strictEqual(btech.totalScholarshipSavedFormatted, '₹2,24,000');

  const mbbs = calculateSaarcFeeBreakdown({
    tuitionINR: 500000,
    hostelINR: 135000,
    scholarshipPct: 20,
    durationYears: 5.5
  });

  assert.strictEqual(mbbs.netAnnualTuitionINR, 400000);
  assert.strictEqual(mbbs.totalAnnualWithHostelINR, 535000);
  assert.strictEqual(mbbs.totalDegreeCostINR, 2942500);
  assert.strictEqual(mbbs.totalDegreeCostFormatted, '₹29,42,500');
  assert.strictEqual(mbbs.totalScholarshipSavedINR, 550000);
  assert.strictEqual(mbbs.totalScholarshipSavedFormatted, '₹5,50,000');
});
