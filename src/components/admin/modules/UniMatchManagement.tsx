import React, { useState, useMemo, useEffect } from 'react';
import {
  Sliders,
  CheckCircle2,
  ExternalLink,
  Save,
  RotateCcw,
  Users,
  UserCheck,
  Home
} from 'lucide-react';
import {
  University,
  UniMatchProfile,
  UniMatchRuleConfig,
  UniMatchResult,
  StudentLead
} from '../../../types/index.ts';
import {
  rankUniversitiesForUniMatch,
  formatCurrency,
  DEFAULT_UNIMATCH_RULES
} from '../../../utils/matching.ts';
import { useUniKhoj } from '../../../context/UniKhojContext.tsx';

interface UniMatchManagementProps {
  universities: University[];
  leads?: StudentLead[];
  uniMatchConfig: UniMatchRuleConfig;
  onUpdateUniMatchConfig: (cfg: UniMatchRuleConfig) => void;
  onEditUniversity: (uni: University) => void;
  canManageContent: boolean;
}

const STATE_OPTIONS = [
  'Any State in India',
  'Delhi NCR',
  'Punjab',
  'Karnataka',
  'Tamil Nadu',
  'Uttar Pradesh',
  'Uttarakhand',
  'Maharashtra'
];

export const UniMatchManagement: React.FC<UniMatchManagementProps> = ({
  universities,
  leads = [],
  uniMatchConfig,
  onUpdateUniMatchConfig,
  onEditUniversity,
  canManageContent
}) => {
  const { ensureOwnerSession } = useUniKhoj();

  // Editable Rule Weights (sync when backend config loads)
  const [draftRules, setDraftRules] = useState<UniMatchRuleConfig>({
    ...DEFAULT_UNIMATCH_RULES,
    ...uniMatchConfig
  });
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    setDraftRules({
      ...DEFAULT_UNIMATCH_RULES,
      ...uniMatchConfig
    });
  }, [uniMatchConfig]);

  // Simulator Mode: 'custom' vs 'lead'
  const [simMode, setSimMode] = useState<'custom' | 'lead'>('custom');
  const [selectedLeadId, setSelectedLeadId] = useState<string>('');

  // Custom Candidate Simulator Controls
  const [simQualification] = useState('NEB +2 Science (PCM)');
  const [simPercentage, setSimPercentage] = useState(82);
  const [simDegree, setSimDegree] = useState('B.Tech');
  const [simStream, setSimStream] = useState('Engineering & Tech');
  const [simBudget, setSimBudget] = useState(200000);
  const [simState, setSimState] = useState('Any State in India');
  const [simRequiresHostel, setSimRequiresHostel] = useState(true);

  // Live Backend Simulation State
  const [backendSimMatches, setBackendSimMatches] = useState<UniMatchResult[] | null>(null);
  const [backendEvaluatedProfile, setBackendEvaluatedProfile] = useState<UniMatchProfile | null>(null);
  const [selectedLeadSummary, setSelectedLeadSummary] = useState<{
    id: string;
    studentName: string;
    phone?: string;
    course?: string;
    budget?: string;
    marksPercentage?: number;
  } | null>(null);
  const [isSimulating, setIsSimulating] = useState(false);

  const publishedUniversities = useMemo(
    () => universities.filter((u) => u.publishStatus !== 'draft' && u.publishStatus !== 'archived'),
    [universities]
  );

  const selectableLeads = useMemo(
    () =>
      leads
        .filter((l) => l && l.id && l.studentName)
        .slice(0, 60),
    [leads]
  );

  useEffect(() => {
    if (simMode === 'lead' && !selectedLeadId && selectableLeads.length > 0) {
      setSelectedLeadId(selectableLeads[0].id);
    }
  }, [simMode, selectedLeadId, selectableLeads]);

  // Run Live Backend Simulation whenever inputs or draft rule sliders change
  useEffect(() => {
    if (simMode === 'lead' && !selectedLeadId) {
      setBackendSimMatches(null);
      setSelectedLeadSummary(null);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        setIsSimulating(true);
        const token = await ensureOwnerSession();
        if (!token || cancelled) return;

        const payload =
          simMode === 'lead'
            ? {
                leadId: selectedLeadId,
                rulesOverride: draftRules,
                preferredStatesOverride: simState !== 'Any State in India' ? [simState] : undefined,
                requiresHostelOverride: simRequiresHostel
              }
            : {
                profile: {
                  studentName: 'Test Candidate (Simulator)',
                  nationality: 'Nepali',
                  currentQualification: simQualification,
                  percentage: simPercentage,
                  preferredDegree: simDegree,
                  preferredStream: simStream,
                  annualTuitionBudgetINR: simBudget,
                  preferredStates: [simState],
                  requiresHostel: simRequiresHostel,
                  scholarshipPriority: 'High'
                },
                rulesOverride: draftRules
              };

        const res = await fetch('/api/admin/unimatch/simulate', {
          method: 'POST',
          cache: 'no-store',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify(payload)
        });
        const data = await res.json().catch(() => null);
        if (!cancelled && res.ok && data?.success) {
          setBackendSimMatches(Array.isArray(data.topMatches) ? data.topMatches : []);
          setBackendEvaluatedProfile(data.evaluatedProfile || null);
          setSelectedLeadSummary(data.selectedLeadSummary || null);
        }
      } catch {
        // Keep instant local ranking fallback visible
      } finally {
        if (!cancelled) setIsSimulating(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    simMode,
    selectedLeadId,
    simQualification,
    simPercentage,
    simDegree,
    simStream,
    simBudget,
    simState,
    simRequiresHostel,
    draftRules,
    ensureOwnerSession
  ]);

  const localFallbackResults = useMemo(() => {
    const profile: UniMatchProfile = {
      studentName: 'Test Candidate (Simulator)',
      nationality: 'Nepali',
      currentQualification: simQualification,
      percentage: simPercentage,
      preferredDegree: simDegree,
      preferredStream: simStream,
      annualTuitionBudgetINR: simBudget,
      preferredStates: [simState],
      requiresHostel: simRequiresHostel,
      scholarshipPriority: 'High'
    };

    return rankUniversitiesForUniMatch(profile, publishedUniversities, draftRules).primaryMatches;
  }, [
    publishedUniversities,
    simQualification,
    simPercentage,
    simDegree,
    simStream,
    simBudget,
    simState,
    simRequiresHostel,
    draftRules
  ]);

  const simulatedResults = backendSimMatches !== null ? backendSimMatches : localFallbackResults;

  const handleSaveRules = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateUniMatchConfig(draftRules);
    setSavedNotice('UniMatch scoring rules and eligibility cutoffs saved & published live!');
    setTimeout(() => setSavedNotice(null), 3200);
  };

  const handleResetDefaults = () => {
    setDraftRules(DEFAULT_UNIMATCH_RULES);
    onUpdateUniMatchConfig(DEFAULT_UNIMATCH_RULES);
    setSavedNotice('Reset UniMatch weights to verified 2026 baseline.');
    setTimeout(() => setSavedNotice(null), 3200);
  };

  const featuredBoostWeight = draftRules.featuredBoostWeight ?? 10;
  const totalWeight =
    draftRules.courseWeight +
    draftRules.academicWeight +
    draftRules.budgetWeight +
    draftRules.locationWeight +
    draftRules.accreditationWeight +
    featuredBoostWeight;

  return (
    <div className="space-y-6">
      {savedNotice && (
        <div className="p-3 rounded-xl bg-emerald-950 text-white border border-emerald-700 text-xs font-semibold flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{savedNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setSavedNotice(null)}
            className="text-slate-300 hover:text-white text-[11px]"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Module Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 font-medium mb-1">
            <span>Algorithmic Matching & Eligibility CMS</span>
            <span aria-hidden="true">·</span>
            <span className="text-emerald-700 font-bold">{publishedUniversities.length} Active Universities Indexed</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">UniMatch Engine & Rule Management</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Configure live matching weights, featured boosts, and simulate real student lead or custom candidate rankings.
          </p>
        </div>
      </div>

      {/* Live Configurable Scoring Weights Form + Candidate Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Configurable Scoring Weights */}
        <form
          onSubmit={handleSaveRules}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4 h-fit"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-orange-600" />
              <h2 className="text-sm font-bold text-slate-900">Configurable Scoring Weights</h2>
            </div>
            <span className="text-[11px] font-mono font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded tabular-nums">
              Total: {totalWeight} pts
            </span>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <div className="flex justify-between font-semibold text-slate-700 mb-1">
                <label htmlFor="weight-course">1. Course & Stream Fit Weight</label>
                <span className="font-mono font-bold text-orange-600 tabular-nums">{draftRules.courseWeight} pts</span>
              </div>
              <input
                id="weight-course"
                type="range"
                min={10}
                max={50}
                disabled={!canManageContent}
                value={draftRules.courseWeight}
                onChange={(e) => setDraftRules({ ...draftRules, courseWeight: Number(e.target.value) })}
                className="w-full accent-orange-600"
              />
            </div>

            <div>
              <div className="flex justify-between font-semibold text-slate-700 mb-1">
                <label htmlFor="weight-academic">2. NEB / Academic Marks Weight</label>
                <span className="font-mono font-bold text-orange-600 tabular-nums">{draftRules.academicWeight} pts</span>
              </div>
              <input
                id="weight-academic"
                type="range"
                min={10}
                max={45}
                disabled={!canManageContent}
                value={draftRules.academicWeight}
                onChange={(e) => setDraftRules({ ...draftRules, academicWeight: Number(e.target.value) })}
                className="w-full accent-orange-600"
              />
            </div>

            <div>
              <div className="flex justify-between font-semibold text-slate-700 mb-1">
                <label htmlFor="weight-budget">3. Annual Tuition Budget Fit Weight</label>
                <span className="font-mono font-bold text-orange-600 tabular-nums">{draftRules.budgetWeight} pts</span>
              </div>
              <input
                id="weight-budget"
                type="range"
                min={10}
                max={45}
                disabled={!canManageContent}
                value={draftRules.budgetWeight}
                onChange={(e) => setDraftRules({ ...draftRules, budgetWeight: Number(e.target.value) })}
                className="w-full accent-orange-600"
              />
            </div>

            <div>
              <div className="flex justify-between font-semibold text-slate-700 mb-1">
                <label htmlFor="weight-location">4. Preferred State / Location Weight</label>
                <span className="font-mono font-bold text-orange-600 tabular-nums">{draftRules.locationWeight} pts</span>
              </div>
              <input
                id="weight-location"
                type="range"
                min={5}
                max={25}
                disabled={!canManageContent}
                value={draftRules.locationWeight}
                onChange={(e) => setDraftRules({ ...draftRules, locationWeight: Number(e.target.value) })}
                className="w-full accent-orange-600"
              />
            </div>

            <div>
              <div className="flex justify-between font-semibold text-slate-700 mb-1">
                <label htmlFor="weight-accreditation">5. NIRF / Accreditation & Equivalence</label>
                <span className="font-mono font-bold text-orange-600 tabular-nums">{draftRules.accreditationWeight} pts</span>
              </div>
              <input
                id="weight-accreditation"
                type="range"
                min={5}
                max={25}
                disabled={!canManageContent}
                value={draftRules.accreditationWeight}
                onChange={(e) => setDraftRules({ ...draftRules, accreditationWeight: Number(e.target.value) })}
                className="w-full accent-orange-600"
              />
            </div>

            <div>
              <div className="flex justify-between font-semibold text-slate-700 mb-1">
                <label htmlFor="weight-featured">6. Featured Partner Boost</label>
                <span className="font-mono font-bold text-orange-600 tabular-nums">{featuredBoostWeight} pts</span>
              </div>
              <input
                id="weight-featured"
                type="range"
                min={0}
                max={30}
                disabled={!canManageContent}
                value={featuredBoostWeight}
                onChange={(e) => setDraftRules({ ...draftRules, featuredBoostWeight: Number(e.target.value) })}
                className="w-full accent-orange-600"
              />
            </div>

            <div className="pt-2 border-t border-slate-100">
              <div className="flex justify-between font-semibold text-slate-700 mb-1">
                <label htmlFor="min-cutoff-input">Global Minimum Eligibility Cutoff (%)</label>
                <span className="font-mono font-bold text-blue-700 tabular-nums">{draftRules.minPassingPercentage}%</span>
              </div>
              <input
                id="min-cutoff-input"
                type="number"
                min={35}
                max={75}
                disabled={!canManageContent}
                value={draftRules.minPassingPercentage}
                onChange={(e) => setDraftRules({ ...draftRules, minPassingPercentage: Number(e.target.value) })}
                className="w-full px-3 py-1.5 border border-slate-300 rounded-lg font-mono text-xs"
              />
            </div>
          </div>

          {canManageContent && (
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleResetDefaults}
                className="px-3 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Defaults</span>
              </button>
              <button
                type="submit"
                data-testid="save-unimatch-rules-btn"
                className="px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Live Rules</span>
              </button>
            </div>
          )}

          {uniMatchConfig.updatedAt && (
            <div className="text-[11px] text-slate-400 pt-1">
              Last updated: {uniMatchConfig.updatedAt} by {uniMatchConfig.updatedBy || 'UniKhoj Owner'}
            </div>
          )}
        </form>

        {/* Right: Live Matching Simulation Panel */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Live Candidate Matching Simulator</h2>
              <p className="text-xs text-slate-500">
                Inspect live #1–#3 university matches via backend scoring using real student leads or custom parameters.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-mono font-bold text-emerald-700 tabular-nums">
                {isSimulating ? 'Scoring...' : `Top Match: ${simulatedResults[0]?.matchScore || 0}%`}
              </span>
            </div>
          </div>

          {/* Segmented Mode Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              role="tablist"
              aria-label="Simulation Mode"
              className="inline-flex p-1 rounded-lg bg-slate-100 border border-slate-200"
            >
              <button
                type="button"
                role="tab"
                aria-selected={simMode === 'custom'}
                onClick={() => setSimMode('custom')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  simMode === 'custom'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>Custom Test Candidate</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={simMode === 'lead'}
                onClick={() => setSimMode('lead')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  simMode === 'lead'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Select Student Lead ({selectableLeads.length})</span>
              </button>
            </div>

            {/* Hostel Preference Toggle */}
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={simRequiresHostel}
                onChange={(e) => setSimRequiresHostel(e.target.checked)}
                className="rounded border-slate-300 text-orange-600 focus:ring-orange-500"
              />
              <Home className="w-3.5 h-3.5 text-slate-500" />
              <span>Include Hostel Cost</span>
            </label>
          </div>

          {/* Mode A: Select Real Student Lead */}
          {simMode === 'lead' ? (
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-3 text-xs">
              {selectableLeads.length === 0 ? (
                <div className="py-4 text-center text-slate-500">
                  No student leads captured yet. Submit a UniMatch evaluation or switch to Custom Test Candidate mode.
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <div className="sm:col-span-8">
                      <label htmlFor="sim-lead-select" className="block font-semibold text-slate-700 mb-1">
                        Student Lead Record
                      </label>
                      <select
                        id="sim-lead-select"
                        value={selectedLeadId}
                        onChange={(e) => setSelectedLeadId(e.target.value)}
                        className="w-full py-1.5 px-2.5 border border-slate-300 rounded-lg bg-white text-slate-900"
                      >
                        {selectableLeads.map((lead) => (
                          <option key={lead.id} value={lead.id}>
                            {lead.studentName} · {lead.course || 'Program'} · {lead.budget || 'Standard'} ({lead.phone})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-4">
                      <label htmlFor="sim-lead-state" className="block font-semibold text-slate-700 mb-1">
                        State Filter
                      </label>
                      <select
                        id="sim-lead-state"
                        value={simState}
                        onChange={(e) => setSimState(e.target.value)}
                        className="w-full py-1.5 px-2.5 border border-slate-300 rounded-lg bg-white text-slate-900"
                      >
                        {STATE_OPTIONS.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {selectedLeadSummary && backendEvaluatedProfile && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/80 text-[11px] text-slate-600">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                        <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                        <span>{selectedLeadSummary.studentName}</span>
                      </span>
                      <span className="font-mono tabular-nums">
                        {backendEvaluatedProfile.preferredDegree} · {backendEvaluatedProfile.percentage}% Marks ·{' '}
                        {formatCurrency(backendEvaluatedProfile.annualTuitionBudgetINR, 'INR')}/yr
                      </span>
                    </div>
                  )}
                </>
              )}
            </div>
          ) : (
            /* Mode B: Custom Test Candidate Inputs */
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs">
              <div>
                <label htmlFor="sim-program" className="block font-semibold text-slate-700 mb-1">
                  Target Program
                </label>
                <select
                  id="sim-program"
                  value={simDegree}
                  onChange={(e) => {
                    const deg = e.target.value;
                    setSimDegree(deg);
                    if (deg.includes('Tech') || deg.includes('Diploma')) setSimStream('Engineering & Tech');
                    else if (deg.includes('BBA') || deg.includes('MBA')) setSimStream('Management');
                    else if (deg.includes('BCA') || deg.includes('MCA')) setSimStream('Computer Applications & IT');
                    else if (deg.includes('Nursing') || deg.includes('MBBS')) setSimStream('Medicine & Health');
                  }}
                  className="w-full py-1.5 px-2.5 border border-slate-300 rounded-lg bg-white text-slate-900"
                >
                  <option value="B.Tech">B.Tech (After +2 PCM)</option>
                  <option value="B.Tech Lateral Entry">B.Tech Lateral (After CTEVT)</option>
                  <option value="Diploma in Engineering">3-Yr Diploma (After SEE)</option>
                  <option value="BBA">BBA (After +2 Mgmt)</option>
                  <option value="BCA">BCA (After +2 Any)</option>
                  <option value="MBA">MBA (Postgraduate)</option>
                  <option value="MCA">MCA (Postgraduate)</option>
                  <option value="B.Sc Nursing">B.Sc Nursing (After +2 PCB)</option>
                </select>
              </div>

              <div>
                <label htmlFor="sim-state" className="block font-semibold text-slate-700 mb-1">
                  Preferred State
                </label>
                <select
                  id="sim-state"
                  value={simState}
                  onChange={(e) => setSimState(e.target.value)}
                  className="w-full py-1.5 px-2.5 border border-slate-300 rounded-lg bg-white text-slate-900"
                >
                  {STATE_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="sim-marks" className="block font-semibold text-slate-700 mb-1">
                  Marks: <span className="font-mono font-bold text-orange-600 tabular-nums">{simPercentage}%</span>
                </label>
                <input
                  id="sim-marks"
                  type="range"
                  min={45}
                  max={96}
                  value={simPercentage}
                  onChange={(e) => setSimPercentage(Number(e.target.value))}
                  className="w-full accent-orange-600 mt-1"
                />
              </div>

              <div>
                <label htmlFor="sim-budget" className="block font-semibold text-slate-700 mb-1">
                  Budget:{' '}
                  <span className="font-mono font-bold text-orange-600 tabular-nums">
                    {formatCurrency(simBudget, 'INR')}
                  </span>
                </label>
                <input
                  id="sim-budget"
                  type="range"
                  min={50000}
                  max={400000}
                  step={10000}
                  value={simBudget}
                  onChange={(e) => setSimBudget(Number(e.target.value))}
                  className="w-full accent-orange-600 mt-1"
                />
              </div>
            </div>
          )}

          {/* Top 5 Ranked Simulation Results with Granular Score Breakdown */}
          <div className="divide-y divide-slate-100">
            {simulatedResults.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                No eligible universities matched these constraints. Try adjusting Marks % or Budget range.
              </div>
            ) : (
              simulatedResults.slice(0, 5).map((res, i) => {
                const fb = res.factorsBreakdown;
                const totalEst = fb?.totalAnnualEstimatedINR ?? res.effectiveAnnualFeeINR ?? 0;
                return (
                  <div key={res.university.id} className="py-3 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className={`w-7 h-7 rounded-md flex items-center justify-center font-mono text-xs font-bold shrink-0 mt-0.5 tabular-nums ${
                            i === 0
                              ? 'bg-orange-600 text-white'
                              : i < 3
                              ? 'bg-slate-900 text-white'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          #{i + 1}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 truncate">
                            {res.university.name}{' '}
                            <span className="text-slate-400 font-normal">({res.university.shortName})</span>
                          </div>
                          <div className="text-[11px] text-slate-600 truncate mt-0.5">
                            {fb?.matchSummaryReason || res.reasons[0]}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <div className="text-right">
                          <div className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                            {res.matchScore}% Match
                          </div>
                          <div className="text-[10px] font-mono text-emerald-700 font-semibold tabular-nums">
                            Est. {formatCurrency(totalEst, 'INR')}/yr
                          </div>
                        </div>
                        {canManageContent && (
                          <button
                            type="button"
                            onClick={() => onEditUniversity(res.university)}
                            className="p-1.5 text-slate-400 hover:text-slate-900 rounded cursor-pointer"
                            title="Edit University Criteria"
                            aria-label={`Edit criteria for ${res.university.name}`}
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Clean Tabular Breakdown Metrics for Top 3 */}
                    {fb && i < 3 && (
                      <div className="pl-10 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-slate-600">
                        <div className="bg-slate-50 border border-slate-100 rounded px-2 py-1">
                          <span className="text-slate-400 block text-[10px]">Eligibility</span>
                          <span className="font-mono font-bold text-slate-800 tabular-nums">
                            {Math.round(fb.academicsScore)} / 100
                          </span>
                        </div>
                        <div className="bg-slate-50 border border-slate-100 rounded px-2 py-1">
                          <span className="text-slate-400 block text-[10px]">Budget</span>
                          <span className="font-mono font-bold text-slate-800 tabular-nums">
                            {Math.round(fb.budgetScore)} / 100
                          </span>
                        </div>
                        <div className="bg-slate-50 border border-slate-100 rounded px-2 py-1">
                          <span className="text-slate-400 block text-[10px]">Course Fit</span>
                          <span className="font-mono font-bold text-slate-800 tabular-nums">
                            {Math.round(fb.courseScore ?? 0)} / 100
                          </span>
                        </div>
                        <div className="bg-slate-50 border border-slate-100 rounded px-2 py-1">
                          <span className="text-slate-400 block text-[10px]">Quality · Featured</span>
                          <span className="font-mono font-bold text-slate-800 tabular-nums">
                            {Math.min(100, Math.round(fb.accreditationScore ?? 0))}
                            {(fb.featuredBoostScore ?? 0) > 0 ? ` · +${Math.round(fb.featuredBoostScore ?? 0)}` : ''}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* University Data Completeness Audit */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">University Matching Data Completeness Audit</h2>
            <p className="text-xs text-slate-500">
              Ensure every published institution has verified courses, fee ranges, and Nepal equivalence flags.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <th className="py-3 px-4">University</th>
                <th className="py-3 px-4">Indexed Courses</th>
                <th className="py-3 px-4">Fee Range (Annual INR)</th>
                <th className="py-3 px-4">Min NEB Cutoff</th>
                <th className="py-3 px-4">Visibility</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {universities.map(uni => {
                const fees = uni.courses.map(c => c.annualTuitionINR);
                const minFee = fees.length ? Math.min(...fees) : 0;
                const maxFee = fees.length ? Math.max(...fees) : 0;
                const minNeb = uni.courses.length ? Math.min(...uni.courses.map(c => c.minPercentageNEB)) : 50;

                return (
                  <tr key={uni.id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4 font-bold text-slate-900">
                      {uni.name} <span className="text-slate-400 font-normal">({uni.shortName})</span>
                    </td>
                    <td className="py-3 px-4 font-mono">{uni.courses.length} programs</td>
                    <td className="py-3 px-4 font-mono">
                      {formatCurrency(minFee, 'INR')} – {formatCurrency(maxFee, 'INR')}
                    </td>
                    <td className="py-3 px-4 font-mono">{minNeb}% NEB</td>
                    <td className="py-3 px-4">
                      <span className="font-bold capitalize text-slate-700">
                        {uni.publishStatus || 'published'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {canManageContent && (
                        <button
                          type="button"
                          onClick={() => onEditUniversity(uni)}
                          className="text-orange-600 hover:underline font-semibold"
                        >
                          Edit Criteria
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
