import React, { useState, useMemo } from 'react';
import {
  Search,
  Plus,
  Edit3,
  Trash2,
  ExternalLink,
  MapPin,
  CheckCircle2,
  Eye,
  EyeOff,
  Archive,
  AlertTriangle,
  Star,
  Upload,
  X,
  Globe2
} from 'lucide-react';
import { University, PublishStatus } from '../../../types/index.ts';
import { formatCurrency } from '../../../utils/matching.ts';
import { normalizePublishStatus } from '../../../utils/platformEnhancements.ts';
import { sanitizeSafeUrl } from '../../../utils/adminControlCenter.ts';
import {
  COUNTRY_CATALOG,
  SupportedCountryCode,
  filterUniversitiesByCountry,
  formatRankingBadge,
  formatYearlyFeeDisplayUSD,
  getCountryByCode,
  getCountryUniversityCounts,
  isIndiaCountry,
  resolveUniversityCountryCode
} from '../../../utils/countryCatalog.ts';
import { CountryFlag } from '../../CountryFlag.tsx';
import { UniversityEditModal } from '../modals/UniversityEditModal.tsx';
import { UniversityLogo } from '../../UniversityLogo.tsx';

interface UniversityManagementProps {
  universities: University[];
  adminToken?: string | null;
  onToast?: (message: string, type?: 'success' | 'error') => void;
  onAddUniversity?: (uni?: any) => void;
  onEditUniversity?: (uni: University) => void;
  onUpdateUniversity?: (uni: University) => void;
  onToggleFeatured?: (id: string, nextFeatured: boolean) => void;
  onTogglePublic?: (id: string, nextStatus: PublishStatus) => void;
  onDeleteUniversity: (id: string) => void;
  onViewProfile?: (uni: University) => void;
  canManageContent?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
}

export function matchesUniversityVisibilityTab(
  uni: University,
  tab: 'All' | PublishStatus | 'featured'
): boolean {
  if (tab === 'All') return true;
  if (tab === 'featured') return Boolean(uni.isFeatured);
  return normalizePublishStatus(uni.publishStatus) === tab;
}

export const UniversityManagement: React.FC<UniversityManagementProps> = ({
  universities,
  adminToken,
  onToast,
  onAddUniversity,
  onEditUniversity,
  onUpdateUniversity,
  onToggleFeatured,
  onTogglePublic,
  onDeleteUniversity,
  onViewProfile,
  canManageContent,
  canEdit
}) => {
  const hasEditAccess = canEdit ?? canManageContent ?? true;
  const [selectedCountryCode, setSelectedCountryCode] = useState<SupportedCountryCode>('IN');
  const [searchQuery, setSearchQuery] = useState('');
  const [stateFilter, setStateFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [visibilityFilter, setVisibilityFilter] = useState<'All' | PublishStatus | 'featured'>('All');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [confirmTarget, setConfirmTarget] = useState<University | null>(null);
  const [feedbackToast, setFeedbackToast] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUniversity, setEditingUniversity] = useState<University | null>(null);
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [bulkInput, setBulkInput] = useState('');
  const [bulkMode, setBulkMode] = useState<'csv' | 'json'>('csv');
  const [bulkError, setBulkError] = useState('');
  const [isBulkSubmitting, setIsBulkSubmitting] = useState(false);

  const selectedCountryMeta = useMemo(
    () => getCountryByCode(selectedCountryCode),
    [selectedCountryCode]
  );
  const isIndiaSelected = selectedCountryMeta.isIndia;

  const countryCounts = useMemo(
    () => getCountryUniversityCounts(universities, { publishedOnly: false }),
    [universities]
  );

  // Strict country isolation: every list, filter, and badge count operates ONLY on the active country
  const countryUniversities = useMemo(
    () => filterUniversitiesByCountry(universities, selectedCountryCode),
    [universities, selectedCountryCode]
  );

  const triggerToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setFeedbackToast(msg);
    onToast?.(msg, type);
    setTimeout(() => setFeedbackToast(null), 3600);
  };

  const handleSelectCountry = (nextCode: SupportedCountryCode) => {
    setSelectedCountryCode(nextCode);
    setStateFilter('All');
    setTypeFilter('All');
    setSearchQuery('');
    setVisibilityFilter('All');
  };

  const states = useMemo(() => {
    const s = new Set<string>();
    countryUniversities.forEach(u => {
      if (u.state && u.state.trim()) s.add(u.state.trim());
    });
    return ['All', ...Array.from(s).sort()];
  }, [countryUniversities]);

  const counts = useMemo(() => {
    return {
      total: countryUniversities.length,
      featured: countryUniversities.filter(u => matchesUniversityVisibilityTab(u, 'featured')).length,
      published: countryUniversities.filter(u => matchesUniversityVisibilityTab(u, 'published')).length,
      draft: countryUniversities.filter(u => matchesUniversityVisibilityTab(u, 'draft')).length,
      archived: countryUniversities.filter(u => matchesUniversityVisibilityTab(u, 'archived')).length
    };
  }, [countryUniversities]);

  const matchesSearchAndDropdowns = (uni: University, qRaw: string, stFilter: string, tpFilter: string): boolean => {
    const q = qRaw.toLowerCase().trim();
    const matchesSearch =
      !q ||
      (uni.name || '').toLowerCase().includes(q) ||
      (uni.shortName || '').toLowerCase().includes(q) ||
      (uni.city || '').toLowerCase().includes(q) ||
      (uni.state || '').toLowerCase().includes(q) ||
      (Array.isArray(uni.courses) && uni.courses.some(c => (c?.name || '').toLowerCase().includes(q)));

    const matchesState =
      stFilter === 'All' ||
      (uni.state || '').trim().toLowerCase() === stFilter.trim().toLowerCase();
    const matchesType =
      tpFilter === 'All' ||
      (uni.type || '').trim().toLowerCase() === tpFilter.trim().toLowerCase();

    return matchesSearch && matchesState && matchesType;
  };

  const handleSelectVisibilityTab = (nextTab: 'All' | PublishStatus | 'featured') => {
    setVisibilityFilter(nextTab);
    // Ensure switching to Drafts, Archived, Featured, or any tab never hides items due to a previous state/type/search filter
    const tabItems = countryUniversities.filter(u => matchesUniversityVisibilityTab(u, nextTab));
    const matchingWithCurrentFilters = tabItems.filter(u =>
      matchesSearchAndDropdowns(u, searchQuery, stateFilter, typeFilter)
    );
    if (
      nextTab === 'draft' ||
      nextTab === 'archived' ||
      nextTab === 'featured' ||
      (tabItems.length > 0 && matchingWithCurrentFilters.length === 0)
    ) {
      setSearchQuery('');
      setStateFilter('All');
      setTypeFilter('All');
    }
  };

  const hasActiveSubFilters =
    searchQuery.trim() !== '' || stateFilter !== 'All' || typeFilter !== 'All';

  const resetAllFilters = () => {
    setSearchQuery('');
    setStateFilter('All');
    setTypeFilter('All');
  };

  const filteredUniversities = useMemo(() => {
    return countryUniversities.filter(uni => {
      if (!matchesUniversityVisibilityTab(uni, visibilityFilter)) return false;
      return matchesSearchAndDropdowns(uni, searchQuery, stateFilter, typeFilter);
    });
  }, [countryUniversities, searchQuery, stateFilter, typeFilter, visibilityFilter]);

  const parseBulkRows = (): any[] => {
    const raw = bulkInput.trim();
    if (!raw) throw new Error('Paste CSV lines or a JSON array before importing.');
    if (bulkMode === 'json') {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed) || parsed.length === 0) {
        throw new Error('JSON must be a non-empty array of university objects.');
      }
      return parsed;
    }
    const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const dataLines = lines[0].toLowerCase().startsWith('name,') ? lines.slice(1) : lines;
    if (dataLines.length === 0) throw new Error('No university rows found in CSV input.');
    return dataLines.map((line) => {
      const cols = line.split(',').map(c => c.trim());
      const [name, city, state, rankVal, feeMin, feeMax, website, coursesStr] = cols;
      const parsedCourses = (coursesStr || '')
        .split('|')
        .map(s => s.trim())
        .filter(Boolean)
        .map((cName, idx) => ({
          id: `course-${Date.now()}-${idx}`,
          name: cName,
          degree: 'Bachelor',
          stream: 'Engineering & Tech',
          duration: '3 - 4 Years',
          annualTuitionINR: 0,
          annualTuitionUSD: Number(feeMin) || undefined,
          eligibility: 'NEB +2 / High School Diploma + English Proficiency',
          minPercentageNEB: 60,
          scholarshipUpTo: 'Merit Scholarships Available'
        }));
      return {
        name: name || '',
        city: city || selectedCountryMeta.name,
        state: state || selectedCountryMeta.name,
        rankingValue: rankVal || '',
        yearlyFeeMin: Number(feeMin) || undefined,
        yearlyFeeMax: Number(feeMax) || Number(feeMin) || undefined,
        officialWebsite: website || '',
        courses: parsedCourses.length > 0 ? parsedCourses : undefined
      };
    }).filter(r => r.name);
  };

  const handleBulkImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBulkError('');
    let rows: any[] = [];
    try {
      rows = parseBulkRows();
    } catch (err: any) {
      setBulkError(err?.message || 'Invalid bulk import format.');
      return;
    }
    if (rows.length === 0 || rows.length > 200) {
      setBulkError('Provide between 1 and 200 universities per bulk import.');
      return;
    }
    setIsBulkSubmitting(true);
    try {
      const res = await fetch('/api/admin/universities/bulk', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(adminToken ? { Authorization: `Bearer ${adminToken}` } : {})
        },
        body: JSON.stringify({
          countryCode: selectedCountryCode,
          universities: rows
        })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || `Bulk import failed (${res.status}).`);
      }
      const imported: University[] = Array.isArray(json.universities) ? json.universities : [];
      if (onAddUniversity) {
        imported.forEach((uni) => onAddUniversity(uni));
      }
      triggerToast(`Imported ${imported.length} universities into ${selectedCountryMeta.fullName} (${selectedCountryCode}).`);
      setBulkInput('');
      setIsBulkModalOpen(false);
    } catch (err: any) {
      setBulkError(err?.message || 'Failed to import universities.');
    } finally {
      setIsBulkSubmitting(false);
    }
  };

  const handleQuickVisibility = (uni: University, nextStatus: PublishStatus) => {
    if (onTogglePublic) {
      onTogglePublic(uni.id, nextStatus);
    } else if (onUpdateUniversity) {
      onUpdateUniversity({
        ...uni,
        publishStatus: nextStatus
      });
    } else {
      return;
    }
    triggerToast(
      nextStatus === 'published'
        ? `Published "${uni.name}" live to the public university directory.`
        : nextStatus === 'draft'
        ? `Moved "${uni.name}" to Drafts (hidden from public).`
        : `Archived "${uni.name}" (removed from public directory).`
    );
  };

  const handleToggleFeatured = (uni: University) => {
    const nextFeatured = !Boolean(uni.isFeatured);
    if (onToggleFeatured) {
      onToggleFeatured(uni.id, nextFeatured);
    } else if (onUpdateUniversity) {
      onUpdateUniversity({
        ...uni,
        isFeatured: nextFeatured,
        featuredPriority: nextFeatured ? 0 : undefined,
        featuredAt: nextFeatured ? new Date().toISOString() : undefined
      });
    } else {
      return;
    }
    triggerToast(
      nextFeatured
        ? `Marked "${uni.name}" as Featured — pinned to the top of /universities.`
        : `Removed Featured pin from "${uni.name}".`
    );
  };

  return (
    <div className="space-y-5">
      {/* Feedback Toast */}
      {feedbackToast && (
        <div className="p-3 rounded-xl bg-emerald-950 text-white border border-emerald-700 text-xs font-semibold flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{feedbackToast}</span>
          </div>
          <button onClick={() => setFeedbackToast(null)} className="text-slate-300 hover:text-white text-[11px]">
            Dismiss
          </button>
        </div>
      )}

      {/* Module Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 font-medium mb-1">
            <span>Academic Catalog CMS</span>
            <span aria-hidden="true">·</span>
            <span className="text-emerald-700 font-bold">{counts.published} Published Live</span>
            <span aria-hidden="true">·</span>
            <span>{counts.draft} Drafts</span>
            <span aria-hidden="true">·</span>
            <span>{counts.archived} Archived</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">University Management</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Add, edit, publish, archive, or delete university profiles, fees, hostel details, and SAARC quotas without editing code.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="bg-slate-100 p-1 rounded-lg flex items-center text-xs font-semibold">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                viewMode === 'table' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`px-2.5 py-1 rounded-md transition-colors ${
                viewMode === 'cards' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Cards
            </button>
          </div>

          {hasEditAccess && (
            <>
              <button
                type="button"
                data-testid="admin-bulk-import-btn"
                onClick={() => {
                  setBulkError('');
                  setIsBulkModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg bg-slate-900 hover:bg-slate-800 text-white transition-colors shadow-xs cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Bulk Import</span>
              </button>
              <button
                type="button"
                data-testid="admin-add-university-btn"
                onClick={() => {
                  setEditingUniversity(null);
                  setIsModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg bg-orange-600 hover:bg-orange-700 text-white transition-colors shadow-xs cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add University</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Prominent Compact Country Selector (Strict Country Isolation) */}
      <div
        data-testid="admin-country-selector"
        className="bg-white border border-slate-200 rounded-2xl p-3 shadow-xs space-y-2.5"
      >
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
            <Globe2 className="w-4 h-4 text-blue-600 shrink-0" />
            <span>Active Country Scope:</span>
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-blue-50 text-blue-900 border border-blue-200">
              <CountryFlag country={selectedCountryCode} size="sm" />
              <span>{selectedCountryMeta.fullName} ({counts.total})</span>
            </span>
          </div>
          <select
            data-testid="admin-country-select-dropdown"
            aria-label="Select country to manage universities"
            value={selectedCountryCode}
            onChange={e => handleSelectCountry(e.target.value as SupportedCountryCode)}
            className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-900"
          >
            {COUNTRY_CATALOG.map(c => (
              <option key={c.code} value={c.code}>
                {c.name} ({countryCounts[c.code] || 0}) — {c.currency}/{c.rankingType}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {COUNTRY_CATALOG.map(c => {
            const isSelected = c.code === selectedCountryCode;
            const cCount = countryCounts[c.code] || 0;
            return (
              <button
                key={c.code}
                type="button"
                data-testid={`admin-country-pill-${c.code}`}
                onClick={() => handleSelectCountry(c.code)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border whitespace-nowrap shrink-0 transition cursor-pointer ${
                  isSelected
                    ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <CountryFlag country={c.code} size="xs" />
                <span>{c.name}</span>
                <span className={isSelected ? 'text-slate-300 font-mono' : 'text-slate-400 font-mono'}>
                  ({cCount})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Visibility Tabs + Search & Filter Bar */}
      <div className="bg-white/80 backdrop-blur-xl border border-white/90 rounded-2xl p-4 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap pb-2 border-b border-slate-200/70">
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: 'All', label: `All (${counts.total})` },
                { id: 'featured', label: `⭐ Featured (${counts.featured})` },
                { id: 'published', label: `Published (${counts.published})` },
                { id: 'draft', label: `Drafts (${counts.draft})` },
                { id: 'archived', label: `Archived (${counts.archived})` }
              ] as const
            ).map(tab => (
              <button
                key={tab.id}
                type="button"
                data-testid={`uni-mgmt-tab-${tab.id}`}
                onClick={() => handleSelectVisibilityTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  visibilityFilter === tab.id
                    ? tab.id === 'featured'
                      ? 'bg-amber-500 text-slate-950 shadow-2xs'
                      : 'bg-slate-900 text-white'
                    : tab.id === 'featured'
                    ? 'bg-amber-50 text-amber-800 border border-amber-300/60 hover:bg-amber-100'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {hasActiveSubFilters && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="text-[11px] font-bold text-orange-600 hover:text-orange-700 bg-orange-50 hover:bg-orange-100 border border-orange-200 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
            >
              Clear Search / State Filter ({filteredUniversities.length} shown)
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="md:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search by university name, short code, city, state, or course..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-orange-500"
            />
          </div>

          <div>
            <select
              value={stateFilter}
              onChange={e => setStateFilter(e.target.value)}
              className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 font-medium"
            >
              {states.map(st => (
                <option key={st} value={st}>
                  {st === 'All'
                    ? isIndiaSelected
                      ? 'All Indian States'
                      : `All ${selectedCountryMeta.name} Regions`
                    : st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <select
              value={typeFilter}
              onChange={e => setTypeFilter(e.target.value)}
              className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 font-medium"
            >
              <option value="All">All Institution Types</option>
              <option value="Private University">Private University</option>
              <option value="Deemed University">Deemed University</option>
              <option value="Central / Government">Central / Government</option>
              <option value="Institute of National Importance">Institute of National Importance</option>
            </select>
          </div>
        </div>
      </div>

      {/* Table View */}
      {viewMode === 'table' ? (
        <div className="bg-white/80 backdrop-blur-xl border border-white/90 rounded-2xl shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <th className="py-3 px-4">Institution</th>
                  <th className="py-3 px-4">Location & Type</th>
                  <th className="py-3 px-4">Accreditation</th>
                  <th className="py-3 px-4">Courses & Fees</th>
                  <th className="py-3 px-4">Visibility</th>
                  <th className="py-3 px-4">Last Updated</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUniversities.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-500">
                      <div className="space-y-2">
                        <p>No universities match your current filter criteria.</p>
                        {hasActiveSubFilters && (
                          <button
                            type="button"
                            onClick={resetAllFilters}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-orange-600 text-white hover:bg-orange-700 transition-colors cursor-pointer"
                          >
                            Reset Search & State Filters
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredUniversities.map(uni => {
                    const minFee =
                      uni.courses.length > 0
                        ? Math.min(...uni.courses.map(c => c.annualTuitionINR))
                        : 0;
                    const pubStatus: PublishStatus = normalizePublishStatus(uni.publishStatus);
                    const safeWebsiteUrl = sanitizeSafeUrl(uni.officialWebsite);

                    const uniIsIndia = isIndiaCountry(uni);
                    const uniCountryMeta = getCountryByCode(resolveUniversityCountryCode(uni));
                    const rankBadge = formatRankingBadge(uni);
                    const intlFeeLabel = formatYearlyFeeDisplayUSD(uni);

                    return (
                      <tr key={uni.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            <UniversityLogo
                              university={uni}
                              size="sm"
                              className="!w-9 !h-9"
                            />
                            <div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <button
                                  type="button"
                                  onClick={() => onViewProfile && onViewProfile(uni)}
                                  className="font-bold text-slate-900 hover:text-orange-600 text-left block cursor-pointer"
                                >
                                  {uni.name}
                                </button>
                                {uni.isFeatured && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-800 border border-amber-400/40 shadow-2xs">
                                    <Star className="w-2.5 h-2.5 fill-amber-500 text-amber-500" />
                                    Featured
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 font-mono">
                                {uniIsIndia
                                  ? `${uni.shortName} · Est. ${uni.established} · ${uni.nepalSupport.nepaliStudentCount}+ Nepali students`
                                  : `${uni.shortName} · ${uniCountryMeta.name} · ${uni.intakeMonths || uniCountryMeta.intakeText}`}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="font-medium text-slate-800 flex items-center gap-1.5">
                            {!uniIsIndia && <CountryFlag country={uniCountryMeta.code} size="xs" />}
                            <span>{uni.city}, {uni.state}</span>
                          </div>
                          <div className="text-[11px] text-slate-500">{uni.type}</div>
                        </td>

                        <td className="py-3.5 px-4">
                          {uniIsIndia ? (
                            <>
                              <div className="font-semibold text-slate-800">NAAC {uni.naacGrade}</div>
                              <div className="text-[11px] text-slate-500 font-mono">
                                {uni.nirfRanking ? `NIRF #${uni.nirfRanking}` : 'UGC Approved'}
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="font-semibold text-slate-800">
                                {rankBadge || 'QS Ranked'}
                              </div>
                              <div className="text-[11px] text-slate-500 font-mono">
                                {uniCountryMeta.fullName}
                              </div>
                            </>
                          )}
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-800">
                            {uni.courses.length} Courses Listed
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            {uniIsIndia ? `From ${formatCurrency(minFee, 'INR')}/yr` : intlFeeLabel}
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          {hasEditAccess && (onTogglePublic || onUpdateUniversity) ? (
                            <button
                              type="button"
                              onClick={() => handleQuickVisibility(uni, pubStatus === 'published' ? 'draft' : 'published')}
                              data-testid={`admin-toggle-public-${uni.id}`}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                                pubStatus === 'published'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                                  : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-300'
                              }`}
                              title={pubStatus === 'published' ? 'Click to hide from public directory (Draft)' : 'Click to make public immediately'}
                            >
                              {pubStatus === 'published' ? (
                                <>
                                  <Eye className="w-3 h-3 shrink-0" />
                                  <span>Public</span>
                                </>
                              ) : (
                                <>
                                  <EyeOff className="w-3 h-3 shrink-0" />
                                  <span>Make Public</span>
                                </>
                              )}
                            </button>
                          ) : (
                            <span className="font-bold capitalize text-slate-800">{pubStatus}</span>
                          )}
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="text-[11px] font-mono text-slate-700 whitespace-nowrap">
                            {uni.updatedAt || uni.verifiedDate}
                          </div>
                          <div className="text-[10px] text-slate-500 truncate max-w-[120px]">
                            by {uni.updatedBy || 'Owner'}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5 flex-nowrap">
                            {hasEditAccess && (onToggleFeatured || onUpdateUniversity) && (
                              <button
                                type="button"
                                onClick={() => handleToggleFeatured(uni)}
                                data-testid={`admin-toggle-featured-${uni.id}`}
                                className={`px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-all cursor-pointer inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${
                                  uni.isFeatured
                                    ? 'bg-amber-500/20 text-amber-900 border-amber-400 shadow-2xs hover:bg-amber-500/30'
                                    : 'bg-white/80 text-slate-700 border-slate-200 hover:bg-amber-50 hover:text-amber-800 hover:border-amber-300'
                                }`}
                                title={uni.isFeatured ? 'Click to unpin from Featured' : 'Pin this university to the top of /universities'}
                              >
                                <Star className={`w-3 h-3 shrink-0 ${uni.isFeatured ? 'fill-amber-500 text-amber-600' : 'text-slate-400'}`} />
                                <span>{uni.isFeatured ? 'Featured' : 'Make Featured'}</span>
                              </button>
                            )}

                            {safeWebsiteUrl && (
                              <a
                                href={safeWebsiteUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                                title="Official Website"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}

                            {onViewProfile && (
                              <button
                                type="button"
                                onClick={() => onViewProfile(uni)}
                                className="px-2.5 py-1 text-xs font-semibold rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                              >
                                Preview
                              </button>
                            )}

                            {hasEditAccess && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (onEditUniversity) {
                                      onEditUniversity(uni);
                                    } else {
                                      setEditingUniversity(uni);
                                      setIsModalOpen(true);
                                    }
                                  }}
                                  className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-md cursor-pointer"
                                  title="Edit University"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmTarget(uni)}
                                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md cursor-pointer"
                                  title="Archive or Delete University"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredUniversities.map(uni => {
            const pubStatus: PublishStatus = normalizePublishStatus(uni.publishStatus);
            return (
            <div key={uni.id} className="bg-white/80 backdrop-blur-xl border border-white/90 rounded-2xl p-4 shadow-xs flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <UniversityLogo
                      university={uni}
                      size="sm"
                      className="!w-10 !h-10"
                    />
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 leading-snug">{uni.name}</h3>
                      <div className="flex items-center gap-1 text-xs text-slate-500 mt-0.5">
                        <MapPin className="w-3 h-3" />
                        <span>{uni.city}, {uni.state}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-slate-100 text-xs">
                  <div>
                    <div className="text-[10px] text-slate-400 uppercase">
                      {isIndiaCountry(uni) ? 'NAAC' : 'RANK'}
                    </div>
                    <div className="font-bold text-slate-800 mt-0.5 truncate">
                      {isIndiaCountry(uni) ? uni.naacGrade : (formatRankingBadge(uni) || 'Global')}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 uppercase">
                      {isIndiaCountry(uni) ? 'Courses' : 'Tuition'}
                    </div>
                    <div className="font-bold text-slate-800 mt-0.5 truncate">
                      {isIndiaCountry(uni) ? uni.courses.length : formatYearlyFeeDisplayUSD(uni)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 uppercase">Status</div>
                    <div className="font-bold text-slate-800 capitalize mt-0.5">{pubStatus}</div>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                {hasEditAccess && (onToggleFeatured || onTogglePublic || onUpdateUniversity) ? (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => handleQuickVisibility(uni, pubStatus === 'published' ? 'draft' : 'published')}
                      data-testid={`admin-toggle-public-${uni.id}`}
                      className={`px-2 py-1 text-[11px] font-bold rounded-lg border transition-colors cursor-pointer inline-flex items-center gap-1 ${
                        pubStatus === 'published'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                          : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-emerald-50 hover:text-emerald-800'
                      }`}
                    >
                      {pubStatus === 'published' ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                      <span>{pubStatus === 'published' ? 'Public' : 'Make Public'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleFeatured(uni)}
                      data-testid={`admin-toggle-featured-${uni.id}`}
                      className={`px-2 py-1 text-[11px] font-bold rounded-lg border transition-all cursor-pointer inline-flex items-center gap-1 ${
                        uni.isFeatured
                          ? 'bg-amber-500/20 text-amber-900 border-amber-400 shadow-2xs'
                          : 'bg-white/80 text-slate-700 border-slate-200 hover:bg-amber-50 hover:text-amber-800'
                      }`}
                    >
                      <Star className={`w-3 h-3 ${uni.isFeatured ? 'fill-amber-500 text-amber-600' : 'text-slate-400'}`} />
                      <span>{uni.isFeatured ? 'Featured' : 'Make Featured'}</span>
                    </button>
                  </div>
                ) : onViewProfile ? (
                  <button
                    type="button"
                    onClick={() => onViewProfile(uni)}
                    className="text-xs font-semibold text-slate-600 hover:text-slate-900"
                  >
                    View Full Profile →
                  </button>
                ) : (
                  <span className="text-[11px] text-slate-400">{uni.type}</span>
                )}

                {hasEditAccess && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (onEditUniversity) {
                          onEditUniversity(uni);
                        } else {
                          setEditingUniversity(uni);
                          setIsModalOpen(true);
                        }
                      }}
                      className="px-2.5 py-1 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 rounded cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmTarget(uni)}
                      className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
            );
          })}
        </div>
      )}

      {/* Custom Confirmation Modal for Archive vs Delete */}
      {confirmTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4 border border-slate-200">
            <div className="flex items-center gap-3 text-rose-600">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h3 className="text-base font-bold text-slate-900">
                Archive or Delete University?
              </h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              You selected <span className="font-bold text-slate-900">"{confirmTarget.name}"</span>.
              Archiving or deleting will immediately remove this university from public listings and UniMatch recommendations.
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmTarget(null)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
              {onUpdateUniversity && (
                <button
                  type="button"
                  onClick={() => {
                    handleQuickVisibility(confirmTarget, 'archived');
                    setConfirmTarget(null);
                  }}
                  className="px-3.5 py-2 text-xs font-bold text-amber-900 bg-amber-100 hover:bg-amber-200 rounded-lg inline-flex items-center gap-1"
                >
                  <Archive className="w-3.5 h-3.5" />
                  <span>Archive Instead</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const deletedName = confirmTarget.name;
                  onDeleteUniversity(confirmTarget.id);
                  setConfirmTarget(null);
                  triggerToast(`Permanently deleted "${deletedName}" from the catalog.`);
                }}
                className="px-3.5 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-xs inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Permanently</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Country-Locked Bulk Import Modal (JSON or CSV) */}
      {isBulkModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleBulkImportSubmit}
            className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full border border-slate-200 overflow-hidden"
          >
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <CountryFlag country={selectedCountryCode} size="md" />
                <div>
                  <h3 className="text-sm font-extrabold">
                    Bulk Import into {selectedCountryMeta.fullName} ({selectedCountryCode})
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Locked strictly to {selectedCountryMeta.name} — uses {selectedCountryMeta.currency} and {selectedCountryMeta.rankingType} ranking.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsBulkModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="inline-flex rounded-lg bg-slate-100 p-1 font-bold">
                  <button
                    type="button"
                    onClick={() => setBulkMode('csv')}
                    className={`px-3 py-1 rounded-md cursor-pointer ${bulkMode === 'csv' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'}`}
                  >
                    CSV Rows
                  </button>
                  <button
                    type="button"
                    onClick={() => setBulkMode('json')}
                    className={`px-3 py-1 rounded-md cursor-pointer ${bulkMode === 'json' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'}`}
                  >
                    JSON Array
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (bulkMode === 'csv') {
                      setBulkInput(
                        `name,city,state,qsRank,yearlyFeeMin,yearlyFeeMax,website,courses\nSample University of ${selectedCountryMeta.name},${selectedCountryMeta.name},${selectedCountryMeta.name},120,25000,38000,https://example.edu,Computer Science|Data Science`
                      );
                    } else {
                      setBulkInput(
                        JSON.stringify(
                          [
                            {
                              name: `Sample University of ${selectedCountryMeta.name}`,
                              city: selectedCountryMeta.name,
                              state: selectedCountryMeta.name,
                              rankingValue: 120,
                              yearlyFeeMin: 25000,
                              yearlyFeeMax: 38000,
                              officialWebsite: 'https://example.edu'
                            }
                          ],
                          null,
                          2
                        )
                      );
                    }
                  }}
                  className="text-[11px] font-bold text-blue-600 hover:underline cursor-pointer"
                >
                  Insert Sample Template
                </button>
              </div>
              {bulkError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                  {bulkError}
                </div>
              )}
              <textarea
                rows={8}
                value={bulkInput}
                onChange={e => setBulkInput(e.target.value)}
                placeholder={
                  bulkMode === 'csv'
                    ? 'name,city,state,qsRank,yearlyFeeMin,yearlyFeeMax,website,courses'
                    : '[{"name":"University Name","city":"City","state":"State","rankingValue":50,"yearlyFeeMin":28000,"yearlyFeeMax":42000}]'
                }
                className="w-full p-3 rounded-xl border border-slate-300 font-mono text-[11px] bg-slate-50 focus:outline-hidden focus:ring-2 focus:ring-orange-500"
              />
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsBulkModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-bold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isBulkSubmitting}
                  className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{isBulkSubmitting ? 'Importing...' : `Import into ${selectedCountryMeta.name}`}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Add / Edit University Modal */}
      {isModalOpen && (
        <UniversityEditModal
          isOpen={isModalOpen}
          university={editingUniversity}
          defaultCountryCode={selectedCountryCode}
          onClose={() => {
            setIsModalOpen(false);
            setEditingUniversity(null);
          }}
          onSave={(saved) => {
            if (editingUniversity && onUpdateUniversity) {
              onUpdateUniversity(saved);
              triggerToast(`Updated "${saved.name}" (${saved.publishStatus || 'published'}).`);
            } else if (onAddUniversity) {
              onAddUniversity(saved);
              triggerToast(`Added "${saved.name}" to ${getCountryByCode(saved.countryCode).fullName}.`);
            }
            setIsModalOpen(false);
            setEditingUniversity(null);
          }}
        />
      )}
    </div>
  );
};
