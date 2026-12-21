import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMacroAnalytics,
  buildStudentAnalyticsProfile,
  buildStudentDirectory,
  buildStudentKeyFromIdentity,
  calculateInterestScore,
  filterLogsByDateRange,
  formatDwellDuration,
  type BehaviorActivityLog
} from './studentAnalytics';

const NOW = new Date('2026-12-20T12:00:00.000Z').getTime();

const sampleLogs: BehaviorActivityLog[] = [
  {
    id: '1',
    session_id: 'sid-a',
    user_id: 'u-1',
    student_name: 'Aarav Sharma',
    student_email: 'aarav@example.com',
    event_type: 'page_view',
    page_path: '/universities/vit-vellore',
    entity_type: 'university',
    entity_name: 'VIT Vellore',
    created_at: '2026-12-20T11:50:00.000Z'
  },
  {
    id: '2',
    session_id: 'sid-a',
    user_id: 'u-1',
    student_name: 'Aarav Sharma',
    event_type: 'page_view',
    page_path: '/universities/vit-vellore',
    entity_type: 'university',
    entity_name: 'VIT Vellore',
    created_at: '2026-12-20T11:52:00.000Z'
  },
  {
    id: '3',
    session_id: 'sid-a',
    user_id: 'u-1',
    student_name: 'Aarav Sharma',
    event_type: 'click',
    page_path: '/universities/vit-vellore',
    entity_type: 'cta',
    entity_name: 'Apply Now - VIT Vellore',
    created_at: '2026-12-20T11:53:00.000Z'
  },
  {
    id: '4',
    session_id: 'sid-a',
    user_id: 'u-1',
    student_name: 'Aarav Sharma',
    event_type: 'click',
    page_path: '/scholarships',
    entity_type: 'scholarship',
    entity_name: 'COMPEX Scholarship',
    created_at: '2026-12-20T11:54:00.000Z'
  },
  {
    id: '5',
    session_id: 'sid-a',
    user_id: 'u-1',
    student_name: 'Aarav Sharma',
    event_type: 'search',
    page_path: '/universities',
    search_query: 'btech cyber security nepal',
    filters: { state: 'Tamil Nadu', stream: 'Engineering' },
    result_count: 0,
    created_at: '2026-12-20T11:55:00.000Z'
  },
  {
    id: '6',
    session_id: 'sid-a',
    user_id: 'u-1',
    student_name: 'Aarav Sharma',
    event_type: 'dwell_time',
    page_path: '/universities/vit-vellore',
    entity_type: 'university',
    entity_name: 'VIT Vellore',
    dwell_seconds: 260,
    created_at: '2026-12-20T11:58:00.000Z'
  },
  {
    id: '7',
    session_id: 'sid-b',
    event_type: 'page_view',
    page_path: '/scholarships',
    entity_type: 'scholarship',
    entity_name: 'Scholarships Page',
    created_at: '2026-11-01T10:00:00.000Z'
  }
];

test('formatDwellDuration formats seconds, minutes, and hours cleanly', () => {
  assert.equal(formatDwellDuration(42), '42s');
  assert.equal(formatDwellDuration(260), '4m 20s');
  assert.equal(formatDwellDuration(120), '2m');
  assert.equal(formatDwellDuration(3720), '1h 2m');
});

test('buildStudentKeyFromIdentity prioritizes userId > leadId > phone > email > sessionId', () => {
  assert.equal(buildStudentKeyFromIdentity({ userId: 'u1', leadId: 'l1', sessionId: 's1' }), 'usr:u1');
  assert.equal(buildStudentKeyFromIdentity({ leadId: 'l1', phone: '+977 980-5007407' }), 'lead:l1');
  assert.equal(buildStudentKeyFromIdentity({ phone: '+977 980-5007407', email: 'a@b.com' }), 'ph:9805007407');
  assert.equal(buildStudentKeyFromIdentity({ email: ' Test@Example.COM ' }), 'em:test@example.com');
  assert.equal(buildStudentKeyFromIdentity({ sessionId: 'sid-xyz' }), 'sid:sid-xyz');
});

test('calculateInterestScore classifies Exploring, Warm, and High Intent accurately', () => {
  const low = calculateInterestScore({ clicks: 1, pageViews: 1, searches: 0, dwellSeconds: 10, repeatVisits: 0 });
  assert.equal(low.intentLevel, 'Exploring');

  const warm = calculateInterestScore({ clicks: 3, pageViews: 3, searches: 2, dwellSeconds: 90, repeatVisits: 1 });
  assert.equal(warm.intentLevel, 'Warm');

  const high = calculateInterestScore({
    clicks: 6,
    pageViews: 5,
    searches: 3,
    dwellSeconds: 300,
    repeatVisits: 2,
    hasCtaClick: true
  });
  assert.equal(high.intentLevel, 'High Intent');
  assert.ok(high.score >= 65 && high.score <= 100);
});

test('filterLogsByDateRange filters today, 7d, 30d, and all properly', () => {
  assert.equal(filterLogsByDateRange(sampleLogs, 'all', NOW).length, 7);
  assert.equal(filterLogsByDateRange(sampleLogs, 'today', NOW).length, 6);
  assert.equal(filterLogsByDateRange(sampleLogs, '30d', NOW).length, 6);
});

test('buildMacroAnalytics computes KPIs, ranked clicks, zero-result searches, and dwell hotspots', () => {
  const macro = buildMacroAnalytics({
    logs: sampleLogs,
    range: '7d',
    totalLeads: 12,
    pendingVerifications: 3,
    nowMs: NOW
  });
  assert.equal(macro.kpis.totalTrackedStudents, 1);
  assert.equal(macro.kpis.totalLeads, 12);
  assert.equal(macro.kpis.pendingVerifications, 3);
  assert.equal(macro.mostClicked.scholarships[0]?.label, 'COMPEX Scholarship');
  assert.equal(macro.mostClicked.ctas[0]?.label, 'Apply Now - VIT Vellore');
  assert.equal(macro.searches.zeroResultQueries[0]?.label, 'btech cyber security nepal');
  assert.equal(macro.searches.topFilters.length, 2);
  assert.equal(macro.dwellHotspots[0]?.label, 'VIT Vellore');
  assert.equal(macro.dwellHotspots[0]?.totalSeconds, 260);
});

test('buildStudentDirectory and buildStudentAnalyticsProfile produce complete 360 insights', () => {
  const dir = buildStudentDirectory({
    logs: sampleLogs,
    identities: [],
    range: 'all',
    nowMs: NOW
  });
  assert.equal(dir.length, 2);
  assert.equal(dir[0].name, 'Aarav Sharma');

  const profile = buildStudentAnalyticsProfile({
    studentKey: 'usr:u-1',
    logs: sampleLogs.filter((l) => l.user_id === 'u-1')
  });
  assert.equal(profile.stats.totalClicks, 2);
  assert.equal(profile.stats.totalDwellSeconds, 260);
  assert.equal(profile.stats.repeatVisits, 1);
  assert.equal(profile.needSummary.scholarshipInterest, true);
  assert.deepEqual(profile.needSummary.preferredUniversities, ['VIT Vellore']);
  assert.match(profile.needSummary.coreIntent, /Outreach/);
  assert.equal(profile.timeline.length, 6);
});

test('buildStudentAnalyticsProfile handles empty logs gracefully', () => {
  const empty = buildStudentAnalyticsProfile({
    studentKey: 'lead:empty-1',
    logs: [],
    identity: { key: 'lead:empty-1', name: 'New Student', source: 'lead' }
  });
  assert.equal(empty.stats.totalEvents, 0);
  assert.equal(empty.intentLevel, 'Exploring');
  assert.equal(empty.needSummary.coreIntent, 'No tracked activity yet');
  assert.deepEqual(empty.timeline, []);
});

test('supports exact Supabase schema columns: results_count, metadata.filters, lead_submit, and 7200s dwell cap', () => {
  const exactLogs: BehaviorActivityLog[] = [
    {
      id: 'ex-1',
      session_id: 'sid-exact',
      event_type: 'search',
      page_path: '/universities',
      search_query: 'mbbs scholarship',
      results_count: 0,
      metadata: { filters: { country: 'India', degree: 'UG' } },
      created_at: '2026-12-20T11:50:00.000Z'
    },
    {
      id: 'ex-2',
      session_id: 'sid-exact',
      event_type: 'dwell_time',
      page_path: '/universities/kiit',
      entity_type: 'university',
      entity_name: 'KIIT',
      dwell_seconds: 9500,
      created_at: '2026-12-20T11:51:00.000Z'
    },
    {
      id: 'ex-3',
      session_id: 'sid-exact',
      event_type: 'lead_submit',
      page_path: '/universities/kiit',
      entity_type: 'lead',
      entity_name: 'KIIT Admission Inquiry',
      created_at: '2026-12-20T11:52:00.000Z'
    }
  ];

  const macro = buildMacroAnalytics({
    logs: exactLogs,
    range: 'all',
    totalLeads: 1,
    pendingVerifications: 0,
    nowMs: NOW
  });
  assert.equal(macro.searches.zeroResultQueries[0]?.label, 'mbbs scholarship');
  assert.equal(macro.searches.topFilters.length, 2);
  assert.equal(macro.kpis.totalDwellSeconds, 7200);
  assert.equal(macro.mostClicked.ctas[0]?.label, 'KIIT Admission Inquiry');

  const profile = buildStudentAnalyticsProfile({ studentKey: 'sid:sid-exact', logs: exactLogs });
  assert.equal(profile.stats.totalDwellSeconds, 7200);
  assert.match(profile.needSummary.coreIntent, /Outreach/);
});
