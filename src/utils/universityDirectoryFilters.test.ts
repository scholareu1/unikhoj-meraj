import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DIRECTORY_STATUS_FILTER_ORDER,
  DIRECTORY_TOOLBAR_CONTROL_ORDER,
  GLOBAL_STUDY_DESTINATIONS,
  formatLatestMonthYear,
  formatAvailableUniversitiesLabel,
  filterUpcomingDestinations,
  getUniversityAvailabilityTier,
  prioritizeActiveAndUpcomingUniversities,
} from './universityDirectoryFilters';

test('formatLatestMonthYear dynamically formats current month and year and rolls over cleanly', () => {
  const dec2026 = new Date(2026, 11, 13); // December 13, 2026
  const jan2027 = new Date(2027, 0, 1); // January 1, 2027
  assert.equal(formatLatestMonthYear(dec2026), 'Latest: December 2026');
  assert.equal(formatLatestMonthYear(jan2027), 'Latest: January 2027');
});

test('formatAvailableUniversitiesLabel binds dynamically and falls back to 785 when empty', () => {
  assert.equal(formatAvailableUniversitiesLabel(785), '785 Indian Universities Available');
  assert.equal(formatAvailableUniversitiesLabel(792), '792 Indian Universities Available');
  assert.equal(formatAvailableUniversitiesLabel(0), '785 Indian Universities Available');
  assert.equal(formatAvailableUniversitiesLabel(-5), '785 Indian Universities Available');
});

test('status filter order puts Active and Upcoming first', () => {
  assert.deepEqual(DIRECTORY_STATUS_FILTER_ORDER, ['active', 'upcoming']);
  assert.equal(DIRECTORY_TOOLBAR_CONTROL_ORDER[0], 'Active');
  assert.equal(DIRECTORY_TOOLBAR_CONTROL_ORDER[1], 'Upcoming');
});

test('GLOBAL_STUDY_DESTINATIONS contains all 26 active countries and filterUpcomingDestinations returns all 26 on empty search', () => {
  assert.equal(GLOBAL_STUDY_DESTINATIONS.length, 26);
  assert.ok(GLOBAL_STUDY_DESTINATIONS.every((d) => d.status === 'active'));
  const all = filterUpcomingDestinations(GLOBAL_STUDY_DESTINATIONS, '');
  assert.equal(all.length, 26);
  const whitespace = filterUpcomingDestinations(GLOBAL_STUDY_DESTINATIONS, '   ');
  assert.equal(whitespace.length, 26);
});

test('filterUpcomingDestinations filters case-insensitively by country name, code, or intake text', () => {
  const byName = filterUpcomingDestinations(GLOBAL_STUDY_DESTINATIONS, 'japan');
  assert.equal(byName.length, 1);
  assert.equal(byName[0].id, 'japan');

  const byCode = filterUpcomingDestinations(GLOBAL_STUDY_DESTINATIONS, 'au');
  assert.ok(byCode.some((c) => c.id === 'australia'));

  const byIntake = filterUpcomingDestinations(GLOBAL_STUDY_DESTINATIONS, 'feb & jul');
  assert.deepEqual(
    byIntake.map((c) => c.id),
    ['australia', 'new-zealand']
  );

  const noMatch = filterUpcomingDestinations(GLOBAL_STUDY_DESTINATIONS, 'mars-planet');
  assert.equal(noMatch.length, 0);
});

test('prioritizeActiveAndUpcomingUniversities ranks Active -> Upcoming -> Closed/Inactive stably', () => {
  const items = [
    {
      id: 'closed-1',
      publishStatus: 'published' as const,
      admissionDeadlines: { session: '2026 Intake Closed', isOngoing: false },
    },
    {
      id: 'upcoming-1',
      publishStatus: 'published' as const,
      admissionDeadlines: { session: 'Upcoming 2028 Intake', isOngoing: false },
    },
    {
      id: 'active-1',
      publishStatus: 'published' as const,
      admissionDeadlines: { session: '2027-2028 Intake Open', isOngoing: true },
    },
    {
      id: 'archived-1',
      publishStatus: 'archived' as const,
      admissionDeadlines: { session: '2027-2028 Intake Open', isOngoing: true },
    },
    {
      id: 'active-2',
      publishStatus: 'published' as const,
      admissionDeadlines: { session: '2027-2028 Intake Open', isOngoing: true },
    },
  ];

  assert.equal(getUniversityAvailabilityTier(items[2]), 0);
  assert.equal(getUniversityAvailabilityTier(items[1]), 1);
  assert.equal(getUniversityAvailabilityTier(items[0]), 2);
  assert.equal(getUniversityAvailabilityTier(items[3]), 2);

  const ordered = prioritizeActiveAndUpcomingUniversities(items);
  assert.deepEqual(
    ordered.map((u) => u.id),
    ['active-1', 'active-2', 'upcoming-1', 'closed-1', 'archived-1']
  );
});
