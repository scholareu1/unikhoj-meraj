import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  CheckCircle2,
  FileCheck2,
  Save,
  X,
  MessageCircle,
  Phone,
  Clock,
  Award,
  ShieldCheck
} from 'lucide-react';
import { AdminAdmissionCase } from '../types.ts';
import { University } from '../../../types/index.ts';
import { getAdminToStudentWhatsAppUrl, getStudentCallUrl } from '../../../config/business.ts';

interface AdmissionAssistanceManagementProps {
  admissions: AdminAdmissionCase[];
  universities: University[];
  onUpdateAdmission: (id: string, updates: Partial<AdminAdmissionCase>) => Promise<boolean>;
  onCreateAdmission: (admission: Partial<AdminAdmissionCase>) => Promise<boolean>;
  canEdit: boolean;
}

const STAGES = [
  'Inquiry Submitted',
  'Documents Under Review',
  'Eligibility Verified',
  'Provisional Offer Received',
  'Admission & Transit Complete'
] as const;

const getStageTone = (stage: string) => {
  switch (stage) {
    case 'Admission & Transit Complete':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'Provisional Offer Received':
      return 'bg-blue-50 text-blue-800 border-blue-200';
    case 'Eligibility Verified':
      return 'bg-indigo-50 text-indigo-800 border-indigo-200';
    case 'Documents Under Review':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    default:
      return 'bg-orange-50 text-orange-800 border-orange-200';
  }
};

export const AdmissionAssistanceManagement: React.FC<AdmissionAssistanceManagementProps> = ({
  admissions,
  universities,
  onUpdateAdmission,
  onCreateAdmission,
  canEdit
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<string>('All');
  const [selectedCase, setSelectedCase] = useState<AdminAdmissionCase | null>(null);
  const [editedStage, setEditedStage] = useState<any>('Inquiry Submitted');
  const [editedNotes, setEditedNotes] = useState('');
  const [editedDocs, setEditedDocs] = useState<any[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [inlineSavingId, setInlineSavingId] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // New Case Modal State (clean empty placeholders, zero hardcoded city defaults)
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [newStudentName, setNewStudentName] = useState('');
  const [newStudentEmail, setNewStudentEmail] = useState('');
  const [newStudentPhone, setNewStudentPhone] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newUniId, setNewUniId] = useState(universities[0]?.id || '');
  const [newCourseName, setNewCourseName] = useState('');
  const [newIntake, setNewIntake] = useState('Autumn 2027');
  const [newQualification, setNewQualification] = useState('');
  const [newMarks, setNewMarks] = useState<string>('');

  const handleOpenDetail = (adm: AdminAdmissionCase) => {
    setSelectedCase(adm);
    setEditedStage(adm.status);
    setEditedNotes(adm.counselorNotes || '');
    setEditedDocs(JSON.parse(JSON.stringify(adm.documents || [])));
    setFeedbackMsg(null);
  };

  const handleInlineStageChange = async (adm: AdminAdmissionCase, nextStage: string) => {
    setInlineSavingId(adm.id);
    await onUpdateAdmission(adm.id, { status: nextStage as any });
    setInlineSavingId(null);
  };

  const handleSaveCase = async () => {
    if (!selectedCase) return;
    setIsSaving(true);
    setFeedbackMsg(null);
    try {
      const missingCount = editedDocs.filter((d) => d.required && d.status !== 'Verified').length;
      const success = await onUpdateAdmission(selectedCase.id, {
        status: editedStage,
        counselorNotes: editedNotes,
        documents: editedDocs,
        missingDocumentsCount: missingCount
      });
      if (success) {
        setFeedbackMsg({ type: 'success', text: 'Admission case & document checklist saved to database.' });
        setSelectedCase((prev) =>
          prev
            ? {
                ...prev,
                status: editedStage,
                counselorNotes: editedNotes,
                documents: editedDocs,
                missingDocumentsCount: missingCount
              }
            : null
        );
      } else {
        setFeedbackMsg({ type: 'error', text: 'Failed to update admission case.' });
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleDocStatusChange = (docId: string, newStatus: any) => {
    setEditedDocs((prev) => prev.map((d) => (d.id === docId ? { ...d, status: newStatus } : d)));
  };

  const handleCreateNewCase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStudentName.trim() || !newStudentPhone.trim()) return;
    setIsSaving(true);
    const selectedUni = universities.find((u) => u.id === newUniId);

    const success = await onCreateAdmission({
      studentName: newStudentName.trim(),
      studentEmail: newStudentEmail.trim(),
      studentPhone: newStudentPhone.trim(),
      permanentAddressNepal: newAddress.trim() || 'Nepal',
      selectedUniversityId: newUniId,
      selectedUniversityName: selectedUni ? selectedUni.name : 'Indian University',
      selectedCourseId: 'course-custom',
      selectedCourseName: newCourseName.trim() || 'Undergraduate Program',
      intake: newIntake.trim() || 'Autumn 2027',
      currentQualification: newQualification.trim() || 'NEB +2',
      marksPercentage: newMarks ? Number(newMarks) : 0,
      status: 'Inquiry Submitted',
      counselorNotes: 'Initiated from Owner Admission Tracking desk.',
      assignedStaff: 'UniKhoj Owner'
    });

    setIsSaving(false);
    if (success) {
      setIsNewModalOpen(false);
      setNewStudentName('');
      setNewStudentEmail('');
      setNewStudentPhone('');
      setNewAddress('');
      setNewCourseName('');
      setNewQualification('');
      setNewMarks('');
    }
  };

  const summary = useMemo(() => {
    const active = admissions.filter((a) => a.status !== 'Admission & Transit Complete').length;
    const offers = admissions.filter((a) => a.status === 'Provisional Offer Received').length;
    const completed = admissions.filter((a) => a.status === 'Admission & Transit Complete').length;
    const docsVerified = admissions.filter((a) => {
      const docs = a.documents || [];
      return docs.length > 0 && docs.every((d) => d.status === 'Verified');
    }).length;
    return { active, offers, completed, docsVerified };
  }, [admissions]);

  const filteredAdmissions = admissions.filter((a) => {
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      a.studentName.toLowerCase().includes(q) ||
      a.studentPhone.toLowerCase().includes(q) ||
      (a.selectedUniversityName || '').toLowerCase().includes(q) ||
      (a.selectedCourseName || '').toLowerCase().includes(q) ||
      a.id.toLowerCase().includes(q);

    const matchesStage = stageFilter === 'All' || a.status === stageFilter;
    return matchesSearch && matchesStage;
  });

  return (
    <div data-testid="admin-admissions-root" className="space-y-5">
      {/* Executive Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Admission Tracking Pipeline
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Track online admission files, verify student credentials, and update stages inline with instant DB sync.
          </p>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={() => setIsNewModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl bg-orange-600 hover:bg-orange-700 text-white transition-colors shadow-xs whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>New Admission File</span>
          </button>
        )}
      </div>

      {/* Compact Executive Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white/80 backdrop-blur-xl border border-white/90 rounded-2xl p-3.5 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Active Pipeline</span>
            <Clock className="w-4 h-4 text-orange-500" />
          </div>
          <div className="mt-1.5 text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
            {summary.active}
          </div>
        </div>
        <div className="bg-white/80 backdrop-blur-xl border border-white/90 rounded-2xl p-3.5 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Docs Fully Verified</span>
            <ShieldCheck className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="mt-1.5 text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
            {summary.docsVerified}
          </div>
        </div>
        <div className="bg-white/80 backdrop-blur-xl border border-white/90 rounded-2xl p-3.5 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Provisional Offers</span>
            <Award className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-1.5 text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
            {summary.offers}
          </div>
        </div>
        <div className="bg-white/80 backdrop-blur-xl border border-white/90 rounded-2xl p-3.5 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Admitted & Enrolled</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-1.5 text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
            {summary.completed}
          </div>
        </div>
      </div>

      {/* Frosted-Glass Filter Bar */}
      <div className="bg-white/80 backdrop-blur-xl border border-white/90 rounded-2xl p-3.5 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="flex-1 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search student name, phone, case ID, or university..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl bg-white/90 text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-400/50"
            />
          </div>

          <div className="sm:w-56">
            <select
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
              className="w-full py-2 px-3 text-xs border border-slate-200 rounded-xl bg-white/90 text-slate-800 font-semibold"
            >
              <option value="All">All Stages ({admissions.length})</option>
              {STAGES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap text-xs">
          <button
            type="button"
            onClick={() => setStageFilter('All')}
            className={`px-2.5 py-1 text-[11px] rounded-lg font-semibold transition-colors whitespace-nowrap shrink-0 ${
              stageFilter === 'All' ? 'bg-slate-900 text-white' : 'bg-slate-100/90 text-slate-600 hover:bg-slate-200/70'
            }`}
          >
            All ({admissions.length})
          </button>
          {STAGES.map((st) => {
            const count = admissions.filter((a) => a.status === st).length;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStageFilter(st)}
                className={`px-2.5 py-1 text-[11px] rounded-lg font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  stageFilter === st ? 'bg-blue-600 text-white' : 'bg-slate-100/90 text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                {st} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Cases Table */}
      <div className="bg-white/80 backdrop-blur-xl border border-white/90 rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50/80 text-slate-500 text-[11px] font-semibold border-b border-slate-200/70">
                <th className="py-3 px-4">Student & Case ID</th>
                <th className="py-3 px-3">University & Course</th>
                <th className="py-3 px-3">Intake & Marks</th>
                <th className="py-3 px-3">Documents</th>
                <th className="py-3 px-3">Stage (Inline Sync)</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredAdmissions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    No admission cases found for this filter.
                  </td>
                </tr>
              ) : (
                filteredAdmissions.map((adm) => {
                  const verifiedDocs = (adm.documents || []).filter((d) => d.status === 'Verified').length;
                  const totalDocs = (adm.documents || []).length || 5;
                  const waUrl = getAdminToStudentWhatsAppUrl({
                    studentPhone: adm.studentPhone,
                    studentName: adm.studentName,
                    targetUniversity: adm.selectedUniversityName,
                    targetCourse: adm.selectedCourseName
                  });
                  const callUrl = getStudentCallUrl(adm.studentPhone);

                  return (
                    <tr key={adm.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => handleOpenDetail(adm)}
                          className="font-bold text-slate-900 hover:text-orange-600 transition-colors block text-left"
                        >
                          {adm.studentName}
                        </button>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                          {adm.studentPhone} · {adm.id}
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <div className="font-semibold text-slate-800">{adm.selectedUniversityName}</div>
                        <div className="text-[11px] text-slate-500">{adm.selectedCourseName}</div>
                      </td>

                      <td className="py-3 px-3">
                        <div className="text-slate-700 font-medium">{adm.intake || 'Autumn 2027'}</div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                          {adm.marksPercentage ? `${adm.marksPercentage}%` : '—'}
                          {adm.currentQualification ? ` · ${adm.currentQualification}` : ''}
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <div className="inline-flex items-center gap-1.5 font-mono tabular-nums text-[11px] font-semibold text-slate-700">
                          <FileCheck2
                            className={`w-3.5 h-3.5 ${
                              verifiedDocs === totalDocs
                                ? 'text-emerald-600'
                                : verifiedDocs > 0
                                ? 'text-amber-600'
                                : 'text-slate-400'
                            }`}
                          />
                          <span>
                            {verifiedDocs}/{totalDocs} Verified
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <select
                          aria-label={`Admission stage for ${adm.studentName}`}
                          disabled={!canEdit || inlineSavingId === adm.id}
                          value={adm.status}
                          onChange={(e) => void handleInlineStageChange(adm, e.target.value)}
                          className={`py-1 px-2 rounded-lg text-[11px] font-semibold border cursor-pointer focus:outline-none focus:ring-2 focus:ring-orange-400/50 ${getStageTone(
                            adm.status
                          )}`}
                        >
                          {STAGES.map((st) => (
                            <option key={st} value={st} className="bg-white text-slate-900">
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            data-testid={`admission-wa-btn-${adm.id}`}
                            className="px-2.5 py-1 text-[11px] font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                            title={`Direct WhatsApp ${adm.studentName}`}
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>WhatsApp</span>
                          </a>
                          <a
                            href={callUrl}
                            className="p-1.5 text-slate-600 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors"
                            title={`Call ${adm.studentName}`}
                          >
                            <Phone className="w-3.5 h-3.5" />
                          </a>
                          <button
                            type="button"
                            onClick={() => handleOpenDetail(adm)}
                            className="px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors whitespace-nowrap shrink-0"
                          >
                            Docs & Notes
                          </button>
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

      {/* Case Detail / Document Checklist Modal */}
      {selectedCase && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white/95 backdrop-blur-xl border border-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="p-5 border-b border-slate-200/80 bg-slate-50/80 flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-slate-500">
                  <span>{selectedCase.id}</span>
                  <span>·</span>
                  <span>Intake: {selectedCase.intake}</span>
                </div>
                <h3 className="text-lg font-extrabold text-slate-900 mt-0.5">{selectedCase.studentName}</h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  {selectedCase.selectedCourseName} at{' '}
                  <span className="font-semibold text-slate-900">{selectedCase.selectedUniversityName}</span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={getAdminToStudentWhatsAppUrl({
                    studentPhone: selectedCase.studentPhone,
                    studentName: selectedCase.studentName,
                    targetUniversity: selectedCase.selectedUniversityName,
                    targetCourse: selectedCase.selectedCourseName
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold whitespace-nowrap"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </a>
                <button
                  type="button"
                  onClick={() => setSelectedCase(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {feedbackMsg && (
              <div
                className={`px-5 py-2 text-xs font-semibold ${
                  feedbackMsg.type === 'success' ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'
                }`}
              >
                {feedbackMsg.text}
              </div>
            )}

            <div className="p-5 overflow-y-auto space-y-5 text-xs flex-1">
              <div className="space-y-2">
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Admission Workflow Stage
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-1.5">
                  {STAGES.map((s, idx) => {
                    const isCurrent = editedStage === s;
                    const stageIndex = STAGES.indexOf(editedStage);
                    const isPassed = STAGES.indexOf(s) < stageIndex;

                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() => canEdit && setEditedStage(s)}
                        className={`p-2 rounded-xl text-left transition-all text-[11px] leading-tight border ${
                          isCurrent
                            ? 'bg-blue-50 border-blue-500 font-bold text-blue-900'
                            : isPassed
                            ? 'bg-slate-100 border-slate-200 text-slate-700'
                            : 'bg-white border-slate-200 text-slate-400'
                        }`}
                      >
                        <span className="block text-[10px] text-slate-400 mb-0.5 font-mono">0{idx + 1}</span>
                        <span>{s}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    Required Nepali Student Credentials
                  </h4>
                  <span className="text-slate-500 font-mono tabular-nums">
                    {editedDocs.filter((d) => d.status === 'Verified').length} / {editedDocs.length} Verified
                  </span>
                </div>

                <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100">
                  {editedDocs.map((doc) => (
                    <div key={doc.id} className="p-3 flex items-center justify-between flex-wrap gap-2">
                      <div>
                        <div className="font-semibold text-slate-900">{doc.name}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {doc.fileName ? (
                            <span className="font-mono text-slate-600">
                              {doc.fileName} ({doc.fileSize})
                            </span>
                          ) : (
                            <span className="italic text-slate-400">No file uploaded</span>
                          )}
                        </div>
                      </div>

                      <select
                        value={doc.status}
                        onChange={(e) => handleDocStatusChange(doc.id, e.target.value)}
                        disabled={!canEdit}
                        className="py-1 px-2.5 text-xs font-medium border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none"
                      >
                        <option value="Not Uploaded">Not Uploaded</option>
                        <option value="Uploaded">Uploaded (Pending Review)</option>
                        <option value="Verified">Verified ✓</option>
                        <option value="Needs Reupload">Needs Reupload</option>
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Counselor Notes & Transit Log
                </label>
                <textarea
                  value={editedNotes}
                  onChange={(e) => setEditedNotes(e.target.value)}
                  disabled={!canEdit}
                  rows={3}
                  className="w-full text-xs border border-slate-300 rounded-xl p-2.5 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-400/50"
                  placeholder="Notes regarding scholarship verification, university offer dispatch, or border transit..."
                />
              </div>
            </div>

            <div className="p-4 border-t border-slate-200 bg-slate-50/80 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setSelectedCase(null)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200 rounded-xl"
              >
                Close
              </button>

              {canEdit && (
                <button
                  type="button"
                  onClick={handleSaveCase}
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-orange-600 hover:bg-orange-700 text-white shadow-xs disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isSaving ? 'Saving...' : 'Save Changes'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create New Case Modal */}
      {isNewModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateNewCase}
            className="bg-white/95 backdrop-blur-xl border border-white rounded-2xl shadow-2xl max-w-lg w-full p-5 space-y-4"
          >
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-200">
              <h3 className="text-base font-extrabold text-slate-900">Create Admission File</h3>
              <button
                type="button"
                onClick={() => setIsNewModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Student Full Name *</label>
                <input
                  type="text"
                  required
                  value={newStudentName}
                  onChange={(e) => setNewStudentName(e.target.value)}
                  placeholder="e.g., Roshan Karki"
                  className="w-full p-2 border border-slate-300 rounded-xl bg-white text-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">WhatsApp / Phone *</label>
                  <input
                    type="text"
                    required
                    value={newStudentPhone}
                    onChange={(e) => setNewStudentPhone(e.target.value)}
                    placeholder="e.g., +977 9800000000"
                    className="w-full p-2 border border-slate-300 rounded-xl bg-white text-slate-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">City in Nepal</label>
                  <input
                    type="text"
                    value={newAddress}
                    onChange={(e) => setNewAddress(e.target.value)}
                    placeholder="e.g., Kathmandu"
                    className="w-full p-2 border border-slate-300 rounded-xl bg-white text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Selected University *</label>
                <select
                  value={newUniId}
                  onChange={(e) => setNewUniId(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-xl bg-white text-slate-900 font-medium"
                >
                  {universities.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.city})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Intended Course</label>
                  <input
                    type="text"
                    value={newCourseName}
                    onChange={(e) => setNewCourseName(e.target.value)}
                    placeholder="e.g., B.Tech Computer Science"
                    className="w-full p-2 border border-slate-300 rounded-xl bg-white text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Email Address</label>
                  <input
                    type="email"
                    value={newStudentEmail}
                    onChange={(e) => setNewStudentEmail(e.target.value)}
                    placeholder="e.g., student@gmail.com"
                    className="w-full p-2 border border-slate-300 rounded-xl bg-white text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Qualification</label>
                  <input
                    type="text"
                    value={newQualification}
                    onChange={(e) => setNewQualification(e.target.value)}
                    placeholder="e.g., NEB +2 Science"
                    className="w-full p-2 border border-slate-300 rounded-xl bg-white text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Marks %</label>
                  <input
                    type="number"
                    value={newMarks}
                    onChange={(e) => setNewMarks(e.target.value)}
                    placeholder="e.g., 82"
                    className="w-full p-2 border border-slate-300 rounded-xl bg-white text-slate-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Intake</label>
                  <input
                    type="text"
                    value={newIntake}
                    onChange={(e) => setNewIntake(e.target.value)}
                    placeholder="Autumn 2027"
                    className="w-full p-2 border border-slate-300 rounded-xl bg-white text-slate-900"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setIsNewModalOpen(false)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-4 py-2 text-xs font-bold bg-orange-600 hover:bg-orange-700 text-white rounded-xl shadow-xs"
              >
                Create Case
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
