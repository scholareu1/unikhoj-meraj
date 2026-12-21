import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateMatchScore,
  rankUniversitiesForUniMatch,
  DEFAULT_UNIMATCH_RULES,
  clampUniMatchBudgetINR
} from './matching.ts';
import { INITIAL_UNIVERSITIES } from '../data/mockData.ts';
import type { UniMatchProfile, University } from '../types/index.ts';

test('UniMatch Engine sorts primary matches strictly highest-to-lowest matchScore with 1-line summary reason and full factorsBreakdown', () => {
  const profile: UniMatchProfile = {
    currentQualification: 'NEB +2 Science (Physics, Chemistry, Maths)',
    stream: 'Engineering & Tech',
    percentage: 82,
    preferredDegree: 'B.Tech / B.E.',
    preferredStream: 'Engineering & Tech',
    preferredStates: ['Anywhere in India'],
    annualTuitionBudgetINR: 220000,
    requiresHostel: true,
    scholarshipPriority: 'High'
  };

  const { primaryMatches } = rankUniversitiesForUniMatch(profile, INITIAL_UNIVERSITIES, DEFAULT_UNIMATCH_RULES);
  assert.ok(primaryMatches.length >= 3, 'Expected at least 3 ranked primary matches');

  for (let i = 1; i < primaryMatches.length; i++) {
    assert.ok(
      primaryMatches[i - 1].matchScore >= primaryMatches[i].matchScore,
      `Expected strict descending score order: rank ${i} (${primaryMatches[i - 1].matchScore}) >= rank ${i + 1} (${primaryMatches[i].matchScore})`
    );
  }

  for (const top of primaryMatches.slice(0, 3)) {
    assert.ok(top.factorsBreakdown, 'Expected factorsBreakdown on ranked match');
    assert.ok(typeof top.factorsBreakdown?.budgetScore === 'number');
    assert.ok(typeof top.factorsBreakdown?.academicsScore === 'number');
    assert.ok(typeof top.factorsBreakdown?.courseScore === 'number');
    assert.ok(typeof top.factorsBreakdown?.accreditationScore === 'number');
    assert.ok(typeof top.factorsBreakdown?.featuredBoostScore === 'number');
    assert.ok((top.factorsBreakdown?.matchSummaryReason || '').length > 15, 'Expected crisp 1-line matchSummaryReason');
  }
});

test('UniMatch Engine factors featuredBoostWeight and budgetWeight configuration directly into scoring & order', () => {
  const baseCourse = {
    id: 'c-btech',
    name: 'B.Tech Computer Science & Engineering',
    degree: 'B.Tech',
    stream: 'Engineering & Tech',
    duration: '4 Years',
    annualTuitionINR: 160000,
    eligibility: '50% NEB +2',
    minPercentageNEB: 50,
    scholarshipUpTo: '25%'
  };

  const baseUni: University = {
    ...INITIAL_UNIVERSITIES[0],
    id: 'uni-rule-test',
    name: 'Alpha Tech University',
    isFeatured: false,
    nirfRanking: 75,
    naacGrade: 'A',
    verifiedStatus: true,
    courses: [baseCourse],
    hostelFeesAnnualINR: { nonAc: 65000, ac: 90000 }
  };

  const featuredUni: University = {
    ...baseUni,
    id: 'uni-punjab',
    name: 'Beta Featured University',
    isFeatured: true,
    nirfRanking: 22,
    naacGrade: 'A++'
  };

  const profile: UniMatchProfile = {
    currentQualification: 'NEB +2 Science (Physics, Chemistry, Maths)',
    percentage: 84,
    preferredDegree: 'B.Tech',
    preferredStream: 'Engineering & Tech',
    preferredStates: ['Anywhere in India'],
    annualTuitionBudgetINR: 200000,
    requiresHostel: false
  };

  const resStandard = calculateMatchScore(profile, featuredUni, DEFAULT_UNIMATCH_RULES);
  const resZeroFeatured = calculateMatchScore(profile, featuredUni, {
    ...DEFAULT_UNIMATCH_RULES,
    featuredBoostWeight: 0
  });
  const resHighFeatured = calculateMatchScore(profile, featuredUni, {
    ...DEFAULT_UNIMATCH_RULES,
    featuredBoostWeight: 25
  });

  assert.ok(
    (resHighFeatured.factorsBreakdown?.featuredBoostScore || 0) >
      (resZeroFeatured.factorsBreakdown?.featuredBoostScore || 0),
    'Expected featuredBoostScore to increase with featuredBoostWeight'
  );
  assert.ok(resHighFeatured.matchScore >= resStandard.matchScore);

  const nonFeaturedRes = calculateMatchScore(profile, baseUni, {
    ...DEFAULT_UNIMATCH_RULES,
    featuredBoostWeight: 20
  });
  assert.ok(resHighFeatured.matchScore > nonFeaturedRes.matchScore);
});

test('UniMatch Engine incorporates optional hostel cost into totalAnnualEstimatedINR and budget scoring across ₹50k–₹4L', () => {
  const uniAffordableHostel: University = {
    ...INITIAL_UNIVERSITIES[0],
    id: 'uni-1',
    name: 'Affordable Hostel Campus',
    isFeatured: false,
    hostelFeesAnnualINR: { nonAc: 45000, ac: 65000 },
    courses: [
      {
        id: 'c-bba-1',
        name: 'Bachelor of Business Administration',
        degree: 'BBA',
        stream: 'Management',
        duration: '3 Years',
        annualTuitionINR: 130000,
        eligibility: '45%',
        minPercentageNEB: 45,
        scholarshipUpTo: '20%'
      }
    ]
  };

  const uniExpensiveHostel: University = {
    ...uniAffordableHostel,
    id: 'uni-punjab',
    name: 'Luxury Hostel Campus',
    hostelFeesAnnualINR: { nonAc: 160000, ac: 220000 }
  };

  const withHostelProfile: UniMatchProfile = {
    currentQualification: 'NEB +2 Management',
    percentage: 75,
    preferredDegree: 'BBA',
    preferredStream: 'Management',
    preferredStates: ['Anywhere in India'],
    annualTuitionBudgetINR: 150000,
    requiresHostel: true
  };

  const affordableScore = calculateMatchScore(withHostelProfile, uniAffordableHostel);
  const expensiveScore = calculateMatchScore(withHostelProfile, uniExpensiveHostel);

  assert.ok(
    (affordableScore.factorsBreakdown?.totalAnnualEstimatedINR || 0) <
      (expensiveScore.factorsBreakdown?.totalAnnualEstimatedINR || 0),
    'Expected total annual estimate with hostel to reflect actual hostel pricing'
  );
  assert.ok(
    (affordableScore.factorsBreakdown?.budgetScore || 0) >
      (expensiveScore.factorsBreakdown?.budgetScore || 0),
    'Expected affordable hostel to improve budgetScore when requiresHostel is true'
  );

  assert.equal(clampUniMatchBudgetINR(50000), 50000);
  assert.equal(clampUniMatchBudgetINR(400000), 400000);
  assert.equal(clampUniMatchBudgetINR(20000), 50000);
});
