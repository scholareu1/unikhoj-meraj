import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseAcademicPercentageInput,
  deriveSilentNebGpaFromPercentage,
  formatAcademicPercentage
} from './unimatchPercentage';

test('parseAcademicPercentageInput accepts valid integer and decimal percentages from 0 to 100', () => {
  assert.deepEqual(parseAcademicPercentageInput('0'), { valid: true, value: 0 });
  assert.deepEqual(parseAcademicPercentageInput('78'), { valid: true, value: 78 });
  assert.deepEqual(parseAcademicPercentageInput('82.5'), { valid: true, value: 82.5 });
  assert.deepEqual(parseAcademicPercentageInput(' 99.75 '), { valid: true, value: 99.75 });
  assert.deepEqual(parseAcademicPercentageInput('100'), { valid: true, value: 100 });
});

test('parseAcademicPercentageInput rejects out-of-range, empty, and non-numeric values', () => {
  assert.equal(parseAcademicPercentageInput('').valid, false);
  assert.equal(parseAcademicPercentageInput('   ').valid, false);
  assert.equal(parseAcademicPercentageInput('-1').valid, false);
  assert.equal(parseAcademicPercentageInput('100.1').valid, false);
  assert.equal(parseAcademicPercentageInput('120').valid, false);
  assert.equal(parseAcademicPercentageInput('abc').valid, false);
  assert.equal(parseAcademicPercentageInput('75.5.2').valid, false);
});

test('deriveSilentNebGpaFromPercentage maps percentage smoothly to 0.00–4.00 GPA', () => {
  assert.equal(deriveSilentNebGpaFromPercentage(100), 4);
  assert.equal(deriveSilentNebGpaFromPercentage(80), 3.2);
  assert.equal(deriveSilentNebGpaFromPercentage(75), 3);
  assert.equal(deriveSilentNebGpaFromPercentage(0), 0);
  assert.equal(deriveSilentNebGpaFromPercentage(125), 4);
  assert.equal(deriveSilentNebGpaFromPercentage(-10), 0);
});

test('formatAcademicPercentage strips unnecessary trailing zeroes', () => {
  assert.equal(formatAcademicPercentage(78), '78');
  assert.equal(formatAcademicPercentage(82.5), '82.5');
  assert.equal(formatAcademicPercentage(82.567), '82.57');
});
