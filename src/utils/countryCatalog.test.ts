import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COUNTRY_CATALOG,
  INTERNATIONAL_COUNTRIES,
  normalizeCountryCode,
  resolveUniversityCountryCode,
  formatRankingBadge,
  formatUsdAmount,
  formatYearlyFeeDisplayUSD,
  filterUniversitiesByCountry,
  getCountryUniversityCounts,
  formatCountryCountLabel,
  sortUniversitiesByCountryRank
} from './countryCatalog.ts';
import { INTERNATIONAL_UNIVERSITIES } from '../data/internationalUniversities.ts';
import type { University } from '../types/index.ts';

test('COUNTRY_CATALOG contains India + 26 active international destinations with canonical GB code for UK', () => {
  assert.equal(COUNTRY_CATALOG.length, 27);
  assert.equal(INTERNATIONAL_COUNTRIES.length, 26);
  assert.ok(COUNTRY_CATALOG.every((c) => c.status === 'active'));
  assert.equal(normalizeCountryCode('UK'), 'GB');
  assert.equal(normalizeCountryCode('United Kingdom'), 'GB');
  assert.equal(normalizeCountryCode('usa'), 'US');
  assert.equal(normalizeCountryCode('india'), 'IN');
  assert.equal(normalizeCountryCode('dubai'), 'AE');
  assert.equal(normalizeCountryCode('denmark'), 'DK');
  assert.equal(normalizeCountryCode('sweden'), 'SE');
  assert.equal(normalizeCountryCode('switzerland'), 'CH');
  assert.equal(normalizeCountryCode('malaysia'), 'MY');
  assert.equal(normalizeCountryCode('poland'), 'PL');
  assert.equal(normalizeCountryCode('malta'), 'MT');
  assert.equal(normalizeCountryCode('cyprus'), 'CY');
  assert.equal(normalizeCountryCode('spain'), 'ES');
  assert.equal(normalizeCountryCode('hungary'), 'HU');
  assert.equal(normalizeCountryCode('norway'), 'NO');
});

test('INTERNATIONAL_UNIVERSITIES contains 260 unique real universities (exactly 10 per international country)', () => {
  assert.equal(INTERNATIONAL_UNIVERSITIES.length, 260);
  const ids = new Set(INTERNATIONAL_UNIVERSITIES.map((u) => u.id));
  assert.equal(ids.size, 260);

  const counts = getCountryUniversityCounts(INTERNATIONAL_UNIVERSITIES);
  assert.equal(counts.IN, 0);
  for (const country of INTERNATIONAL_COUNTRIES) {
    assert.equal(
      counts[country.code],
      10,
      `Expected 10 universities for ${country.name} (${country.code}), got ${counts[country.code]}`
    );
  }
});

test('International seed includes flagship US/UK and Nepal high-demand destinations with QS rankings and USD tuition', () => {
  const usUnis = filterUniversitiesByCountry(INTERNATIONAL_UNIVERSITIES, 'US');
  assert.ok(usUnis.some((u) => /Massachusetts Institute of Technology/i.test(u.name)));
  assert.ok(usUnis.some((u) => /Harvard University/i.test(u.name)));
  assert.ok(usUnis.some((u) => /Stanford University/i.test(u.name)));

  const ukUnis = filterUniversitiesByCountry(INTERNATIONAL_UNIVERSITIES, 'GB');
  assert.ok(ukUnis.some((u) => /University of Oxford/i.test(u.name)));
  assert.ok(ukUnis.some((u) => /University of Cambridge/i.test(u.name)));

  const huUnis = filterUniversitiesByCountry(INTERNATIONAL_UNIVERSITIES, 'HU');
  assert.ok(huUnis.some((u) => /Eötvös Loránd/i.test(u.name)));
  assert.ok(
    huUnis.every((u) => (u.scholarshipsAvailable || []).some((s) => /Stipendium Hungaricum/i.test(s))),
    'Expected every Hungarian university to highlight Stipendium Hungaricum'
  );

  const seUnis = filterUniversitiesByCountry(INTERNATIONAL_UNIVERSITIES, 'SE');
  assert.ok(seUnis.some((u) => /KTH/i.test(u.name)));
  assert.ok(seUnis.some((u) => (u.scholarshipsAvailable || []).some((s) => /Swedish Institute|SI Scholarship/i.test(s))));

  const chUnis = filterUniversitiesByCountry(INTERNATIONAL_UNIVERSITIES, 'CH');
  assert.ok(chUnis.some((u) => /EHL Hospitality/i.test(u.name)));
  assert.ok(chUnis.some((u) => /ETH Zurich/i.test(u.name)));

  const myUnis = filterUniversitiesByCountry(INTERNATIONAL_UNIVERSITIES, 'MY');
  assert.ok(myUnis.some((u) => /Monash University Malaysia/i.test(u.name)));
  assert.ok(myUnis.some((u) => /Asia Pacific University/i.test(u.name)));

  for (const u of INTERNATIONAL_UNIVERSITIES) {
    assert.equal(u.currency, 'USD', `Expected USD currency on ${u.name}`);
    assert.equal(u.rankingType, 'QS', `Expected QS rankingType on ${u.name}`);
    assert.ok((u.yearlyFeeMin || 0) > 0, `Expected positive yearlyFeeMin on ${u.name}`);
    assert.ok((u.yearlyFeeMax || 0) >= (u.yearlyFeeMin || 0), `Expected yearlyFeeMax >= yearlyFeeMin on ${u.name}`);
    assert.match(u.officialWebsite, /^https:\/\//, `Expected https website on ${u.name}`);
  }
});

test('formatRankingBadge and formatYearlyFeeDisplayUSD strictly separate India (NIRF/INR) vs International (QS/USD)', () => {
  const indiaUni = {
    id: 'chandigarh-uni',
    countryCode: 'IN',
    nirfRanking: 20
  } as University;
  assert.equal(formatRankingBadge(indiaUni), 'NIRF #20');

  const mit = INTERNATIONAL_UNIVERSITIES.find((u) => /MIT/i.test(u.shortName || ''))!;
  assert.ok(formatRankingBadge(mit)?.startsWith('QS #'));
  assert.ok(formatYearlyFeeDisplayUSD(mit).includes('$'));
  assert.equal(formatUsdAmount(59750), '$59,750');
  assert.equal(resolveUniversityCountryCode({ id: 'intl-gb-test' }), 'GB');
});

test('filterUniversitiesByCountry strictly isolates countries with zero bleed-over', () => {
  const mixed = [
    { id: 'in-1', name: 'Indian Test Uni', state: 'Punjab', nirfRanking: 10 } as University,
    ...INTERNATIONAL_UNIVERSITIES.slice(0, 20)
  ];
  assert.equal(filterUniversitiesByCountry(mixed, 'IN').length, 1);
  assert.equal(filterUniversitiesByCountry(mixed, 'US').length, 10);
  assert.equal(filterUniversitiesByCountry(mixed, 'GB').length, 10);
  assert.equal(filterUniversitiesByCountry(mixed, 'AU').length, 0);
  assert.equal(formatCountryCountLabel('IN', 785), '750+ Universities');
  assert.equal(formatCountryCountLabel('US', 10), '10+ Universities');
});

test('sortUniversitiesByCountryRank orders featured first, then numeric QS/NIRF rank ascending', () => {
  const usUnis = filterUniversitiesByCountry(INTERNATIONAL_UNIVERSITIES, 'US');
  const sorted = sortUniversitiesByCountryRank(usUnis, 'US');
  assert.equal(sorted[0].shortName, 'MIT');
});
