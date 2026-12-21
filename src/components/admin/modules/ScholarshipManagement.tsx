import React, { useState, useMemo } from 'react';
import {
  Search,
  Plus,
  Edit3,
  Trash2,
  ExternalLink,
  CheckCircle2,
  Calendar,
  Award,
  Archive,
  Eye,
  EyeOff,
  FileText,
  AlertTriangle,
  ArrowUpDown
} from 'lucide-react';
import { Scholarship, PublishStatus } from '../../../types/index.ts';
import { formatScholarshipTitleWithFlag, normalizePublishStatus } from '../../../utils/platformEnhancements.ts';
import { sanitizeSafeUrl } from '../../../utils/adminControlCenter.ts';
import { ScholarshipEditModal } from '../modals/ScholarshipEditModal.tsx';

interface ScholarshipManagementProps {
  scholarships: Scholarship[];
  onAddScholarship?: (sch?: any) => void;
  onEditScholarship?: (sch: Scholarship) => void;
  onUpdateScholarship?: (sch: Scholarship) => void;
  onDeleteScholarship: (id: string) => void;
  canManageContent?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
}

export const ScholarshipManagement: React.FC<ScholarshipManagementProps> = ({
  scholarships,
  onAddScholarship,
  onEditScholarship,
  onUpdateScholarship,
  onDeleteScholarship,
  canManageContent,
  canEdit
}) => {
  const hasEditAccess = canEdit ?? canManageContent ?? true;
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Open' | 'Closing Soon' | 'Upcoming' | 'Closed'>('All');
  const [visibilityFilter, setVisibilityFilter] = useState<'All' | PublishStatus>('All');
  const [typeFilter, setTypeFilter] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'updated' | 'title' | 'status'>('updated');
  const [confirmTarget, setConfirmTarget] = useState<Scholarship | null>(null);
  const [feedbackToast, setFeedbackToast] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingScholarship, setEditingScholarship] = useState<Scholarship | null>(null);

  const triggerToast = (msg: string) => {
    setFeedbackToast(msg);
    setTimeout(() => setFeedbackToast(null), 3200);
  };

  const types = useMemo(() => {
    const s = new Set<string>();
    scholarships.forEach(sch => {
      if (sch.type) s.add(sch.type);
    });
    return ['All', ...Array.from(s)];
  }, [scholarships]);

  const counts = useMemo(() => {
    return {
      total: scholarships.length,
      published: scholarships.filter(s => normalizePublishStatus(s.publishStatus) === 'published').length,
      draft: scholarships.filter(s => normalizePublishStatus(s.publishStatus) === 'draft').length,
      archived: scholarships.filter(s => normalizePublishStatus(s.publishStatus) === 'archived').length,
      open: scholarships.filter(s => s.status === 'Open').length
    };
  }, [scholarships]);

  const handleSelectVisibilityTab = (nextTab: 'All' | PublishStatus) => {
    setVisibilityFilter(nextTab);
    if (nextTab === 'draft' || nextTab === 'archived') {
      setSearchQuery('');
      setStatusFilter('All');
      setTypeFilter('All');
    }
  };

  const filteredScholarships = useMemo(() => {
    return scholarships
      .filter(sch => {
        const q = searchQuery.toLowerCase().trim();
        const matchesSearch =
          !q ||
          (sch.title || '').toLowerCase().includes(q) ||
          (sch.provider || '').toLowerCase().includes(q) ||
          (sch.country || '').toLowerCase().includes(q) ||
          (sch.fundingAmount || '').toLowerCase().includes(q);
        const matchesStatus = statusFilter === 'All' || sch.status === statusFilter;
        const pubStatus: PublishStatus = normalizePublishStatus(sch.publishStatus);
        const matchesVis = visibilityFilter === 'All' || pubStatus === visibilityFilter;
        const matchesType = typeFilter === 'All' || sch.type === typeFilter;
        return matchesSearch && matchesStatus && matchesVis && matchesType;
      })
      .sort((a, b) => {
        if (sortBy === 'title') return a.title.localeCompare(b.title);
        if (sortBy === 'status') return a.status.localeCompare(b.status);
        const da = a.updatedAt || a.verifiedDate || '';
        const db = b.updatedAt || b.verifiedDate || '';
        return db.localeCompare(da);
      });
  }, [scholarships, searchQuery, statusFilter, visibilityFilter, typeFilter, sortBy]);

  const handleQuickVisibilityChange = (sch: Scholarship, nextVisibility: PublishStatus) => {
    if (!onUpdateScholarship) return;
    onUpdateScholarship({
      ...sch,
      publishStatus: nextVisibility
    });
    triggerToast(
      nextVisibility === 'published'
        ? `Published "${sch.title}" to public scholarship directory.`
        : nextVisibility === 'draft'
        ? `Unpublished "${sch.title}" (Moved to Drafts — hidden from public).`
        : `Archived "${sch.title}" (Removed from public listing).`
    );
  };

  const handleQuickStatusChange = (sch: Scholarship, nextStatus: Scholarship['status']) => {
    if (!onUpdateScholarship) return;
    onUpdateScholarship({
      ...sch,
      status: nextStatus
    });
    triggerToast(`Updated "${sch.title}" application status to ${nextStatus}.`);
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
            <span>Financial Aid & Grants CMS</span>
            <span aria-hidden="true">·</span>
            <span className="text-emerald-700 font-bold">{counts.published} Published Live</span>
            <span aria-hidden="true">·</span>
            <span>{counts.draft} Drafts</span>
            <span aria-hidden="true">·</span>
            <span>{counts.archived} Archived</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Scholarship Management</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Create, edit, publish, archive, or delete scholarships. Unpublished, archived, or deleted items are immediately removed from public listings.
          </p>
        </div>

        {hasEditAccess && (
          <button
            type="button"
            data-testid="admin-add-scholarship-btn"
            onClick={() => {
              setEditingScholarship(null);
              setIsModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg bg-orange-600 hover:bg-orange-700 text-white transition-colors shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Scholarship</span>
          </button>
        )}
      </div>

      {/* Visibility Tabs + Search & Filters */}
      <div className="bg-white/80 backdrop-blur-xl border border-white/90 rounded-2xl p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200/70">
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: 'All', label: `All (${counts.total})` },
                { id: 'published', label: `Published (${counts.published})` },
                { id: 'draft', label: `Drafts (${counts.draft})` },
                { id: 'archived', label: `Archived (${counts.archived})` }
              ] as const
            ).map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectVisibilityTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  visibilityFilter === tab.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <ArrowUpDown className="w-3.5 h-3.5" />
            <span>Sort:</span>
            <select
              value={sortBy}
              onChange={e => setSortBy(e.target.value as any)}
              className="py-1 px-2 border border-slate-300 rounded-md bg-white text-slate-800 text-xs font-semibold"
            >
              <option value="updated">Latest Updated</option>
              <option value="title">Title (A–Z)</option>
              <option value="status">Application Status</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="md:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search by scholarship title, provider, country, or funding..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-orange-500"
            />
          </div>

          <div>
            <select
              value={typeFilter}
              onChange={e => setTypeFilter(e.target.value)}
              className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 font-medium"
            >
              {types.map(t => (
                <option key={t} value={t}>{t === 'All' ? 'All Categories' : t}</option>
              ))}
            </select>
          </div>

          <div>
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value as any)}
              className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 font-medium"
            >
              <option value="All">All Statuses</option>
              <option value="Open">Status: Open</option>
              <option value="Closing Soon">Status: Closing Soon</option>
              <option value="Upcoming">Status: Upcoming</option>
              <option value="Closed">Status: Closed</option>
            </select>
          </div>
        </div>
      </div>

      {/* Scholarships Table */}
      <div className="bg-white/80 backdrop-blur-xl border border-white/90 rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <th className="py-3 px-4">Scholarship & Country</th>
                <th className="py-3 px-4">Coverage & Benefits</th>
                <th className="py-3 px-4">Deadline & Docs</th>
                <th className="py-3 px-4">App Status</th>
                <th className="py-3 px-4">Public Visibility</th>
                <th className="py-3 px-4">Last Audit</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredScholarships.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    No scholarships found matching your filter criteria.
                  </td>
                </tr>
              ) : (
                filteredScholarships.map(sch => {
                  const formatted = formatScholarshipTitleWithFlag(sch);
                  const pubStatus: PublishStatus = normalizePublishStatus(sch.publishStatus);
                  const safeOfficialUrl = sanitizeSafeUrl(sch.officialLink);
                  return (
                    <tr
                      key={sch.id}
                      className={`hover:bg-slate-50/90 transition-colors ${
                        pubStatus !== 'published' ? 'bg-slate-50/50' : ''
                      }`}
                    >
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900 text-xs leading-snug">
                          {formatted.fullTitleWithFlag}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {sch.provider} · <span className="text-blue-700 font-medium">{sch.type}</span>
                        </div>
                        {sch.pdfGuideUrl && (
                          <span className="inline-flex items-center gap-1 mt-1 text-[10px] font-semibold text-orange-700 bg-orange-50 px-1.5 py-0.5 rounded">
                            <FileText className="w-3 h-3" />
                            <span>PDF Guide Attached</span>
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-bold text-emerald-700">{sch.coverage}</div>
                        <div className="text-[11px] text-slate-600 line-clamp-1 max-w-[200px]">
                          {sch.fundingAmount}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1 font-mono text-[11px] text-slate-800">
                          <Calendar className="w-3 h-3 text-slate-400" />
                          <span>{sch.applicationClosingDate}</span>
                        </div>
                        <div className="text-[10px] text-slate-500 mt-0.5">
                          {sch.requiredDocuments.length} required docs · {sch.eligibleCourses.length} courses
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        {hasEditAccess && onUpdateScholarship ? (
                          <select
                            value={sch.status}
                            onChange={e => handleQuickStatusChange(sch, e.target.value as any)}
                            className={`text-[11px] font-bold rounded-md px-2 py-1 border ${
                              sch.status === 'Open'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : sch.status === 'Closing Soon'
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : sch.status === 'Upcoming'
                                ? 'bg-blue-50 text-blue-800 border-blue-200'
                                : 'bg-slate-100 text-slate-600 border-slate-200'
                            }`}
                          >
                            <option value="Open">Open</option>
                            <option value="Closing Soon">Closing Soon</option>
                            <option value="Upcoming">Upcoming</option>
                            <option value="Closed">Closed</option>
                          </select>
                        ) : (
                          <span className="font-bold text-slate-800">{sch.status}</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        {hasEditAccess && onUpdateScholarship ? (
                          <button
                            type="button"
                            data-testid={`admin-scholarship-toggle-public-${sch.id}`}
                            onClick={() =>
                              handleQuickVisibilityChange(sch, pubStatus === 'published' ? 'draft' : 'published')
                            }
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                              pubStatus === 'published'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                                : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-300'
                            }`}
                            title={pubStatus === 'published' ? 'Hide from public /scholarships' : 'Publish live to /scholarships'}
                          >
                            {pubStatus === 'published' ? (
                              <>
                                <Eye className="w-3 h-3" />
                                <span>Public</span>
                              </>
                            ) : (
                              <>
                                <EyeOff className="w-3 h-3" />
                                <span>Make Public</span>
                              </>
                            )}
                          </button>
                        ) : (
                          <span className="font-bold capitalize text-slate-800">{pubStatus}</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="text-[11px] font-mono text-slate-700">
                          {sch.updatedAt || sch.verifiedDate}
                        </div>
                        <div className="text-[10px] text-slate-500 truncate max-w-[130px]">
                          by {sch.updatedBy || 'Owner'}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {safeOfficialUrl && (
                            <a
                              href={safeOfficialUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                              title="Open Official Link"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}

                          {hasEditAccess && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  if (onEditScholarship) {
                                    onEditScholarship(sch);
                                  } else {
                                    setEditingScholarship(sch);
                                    setIsModalOpen(true);
                                  }
                                }}
                                className="px-2.5 py-1 text-xs font-semibold rounded-md bg-slate-100 hover:bg-slate-200 text-slate-800 flex items-center gap-1 cursor-pointer"
                              >
                                <Edit3 className="w-3 h-3" />
                                <span>Edit</span>
                              </button>

                              <button
                                type="button"
                                data-testid={`admin-scholarship-delete-${sch.id}`}
                                onClick={() => setConfirmTarget(sch)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors cursor-pointer"
                                title="Archive or Delete Scholarship"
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

      {/* Safe Custom Confirmation Modal for Archive vs Permanent Delete */}
      {confirmTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4 border border-slate-200">
            <div className="flex items-center gap-3 text-rose-600">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h3 className="text-base font-bold text-slate-900">
                Remove or Archive Scholarship?
              </h3>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              You selected <span className="font-bold text-slate-900">"{confirmTarget.title}"</span>.
              Both archiving and deleting will <span className="font-bold text-rose-700">immediately remove this scholarship from the public website</span>.
            </p>

            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2 text-xs">
              <div className="font-bold text-slate-800">Choose an action:</div>
              <p className="text-[11px] text-slate-500">
                • <strong>Archive:</strong> Hides from public `/scholarships` page but keeps record in Admin CMS for future sessions.<br />
                • <strong>Delete Permanently:</strong> Removes record completely from database and public listings.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmTarget(null)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-lg"
              >
                Cancel
              </button>

              {onUpdateScholarship && (
                <button
                  type="button"
                  onClick={() => {
                    handleQuickVisibilityChange(confirmTarget, 'archived');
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
                data-testid="admin-scholarship-confirm-delete-btn"
                onClick={() => {
                  const deletedTitle = confirmTarget.title;
                  onDeleteScholarship(confirmTarget.id);
                  setConfirmTarget(null);
                  triggerToast(`Permanently deleted "${deletedTitle}" from public and CMS listings.`);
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

      {/* Add / Edit Scholarship Modal */}
      {isModalOpen && (
        <ScholarshipEditModal
          isOpen={isModalOpen}
          scholarship={editingScholarship}
          onClose={() => {
            setIsModalOpen(false);
            setEditingScholarship(null);
          }}
          onSave={(saved) => {
            if (editingScholarship && onUpdateScholarship) {
              onUpdateScholarship(saved);
              triggerToast(`Updated "${saved.title}" (${saved.publishStatus || 'published'}).`);
            } else if (onAddScholarship) {
              onAddScholarship(saved);
              triggerToast(`Created "${saved.title}" (${saved.publishStatus || 'published'}).`);
            }
            setIsModalOpen(false);
            setEditingScholarship(null);
          }}
        />
      )}
    </div>
  );
};
