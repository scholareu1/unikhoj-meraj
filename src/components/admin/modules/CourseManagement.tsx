import React, { useState, useMemo } from 'react';
import {
  Search,
  Plus,
  Edit3,
  Trash2,
  X,
  Save,
  CheckCircle2,
  AlertTriangle,
  BookOpen
} from 'lucide-react';
import type { University, UniversityCourse } from '../../../types/index.ts';
import type { StandaloneCourseRecord } from '../../../utils/adminControlCenter.ts';
import { formatCurrency } from '../../../utils/matching.ts';

interface CourseManagementProps {
  universities: University[];
  standaloneCourses?: StandaloneCourseRecord[];
  onAddCourse?: (course: StandaloneCourseRecord) => Promise<void> | void;
  onUpdateCourse?: (course: StandaloneCourseRecord & { previousUniversityId?: string }) => Promise<void> | void;
  onDeleteCourse?: (courseId: string, universityId: string) => Promise<void> | void;
  onEditUniversity?: (uni: University) => void;
  onUpdateUniversity?: (uni: University) => void;
  canManageContent?: boolean;
  canEdit?: boolean;
}

interface FlattenedCourseRecord {
  courseId: string;
  courseName: string;
  degree: string;
  stream: string;
  duration: string;
  annualTuitionINR: number;
  minPercentageNEB: number;
  eligibility: string;
  scholarshipUpTo: string;
  universityId: string;
  universityName: string;
  universityShortName: string;
  pathway: 'After Class 10 (SEE)' | 'After Class 12 (NEB +2)' | 'After CTEVT 3-Yr Diploma' | 'Postgraduate (After Bachelor)';
}

const STREAM_OPTIONS = [
  'Engineering & Tech',
  'Management',
  'Medicine & Health',
  'Computer Applications & IT',
  'Pharmacy',
  'Polytechnic & Diploma',
  'Hospitality & Hotel Mgmt',
  'Applied Sciences',
  'Law & Humanities',
  'Design & Media'
];

export const CourseManagement: React.FC<CourseManagementProps> = ({
  universities,
  standaloneCourses = [],
  onAddCourse,
  onUpdateCourse,
  onDeleteCourse,
  onUpdateUniversity,
  canManageContent: canManageContentProp,
  canEdit
}) => {
  const canManageContent = canEdit ?? canManageContentProp ?? true;
  const [searchQuery, setSearchQuery] = useState('');
  const [streamFilter, setStreamFilter] = useState('All');
  const [pathwayFilter, setPathwayFilter] = useState('All');
  const [uniFilter, setUniFilter] = useState('All');
  const [feedbackToast, setFeedbackToast] = useState<string | null>(null);

  // Add/Edit Course Modal State
  const [isCourseModalOpen, setIsCourseModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<FlattenedCourseRecord | null>(null);
  const [selectedUniId, setSelectedUniId] = useState<string>(universities[0]?.id || '');
  const [courseName, setCourseName] = useState('');
  const [degree, setDegree] = useState('');
  const [stream, setStream] = useState('Engineering & Tech');
  const [duration, setDuration] = useState('');
  const [annualTuitionINR, setAnnualTuitionINR] = useState(160000);
  const [minPercentageNEB, setMinPercentageNEB] = useState(60);
  const [eligibility, setEligibility] = useState('');
  const [scholarshipUpTo, setScholarshipUpTo] = useState('');

  // Delete Confirmation Modal State
  const [deleteTarget, setDeleteTarget] = useState<FlattenedCourseRecord | null>(null);

  const triggerToast = (msg: string) => {
    setFeedbackToast(msg);
    setTimeout(() => setFeedbackToast(null), 3200);
  };

  const resolvePathway = (c: { degree: string; name: string; eligibility: string }): FlattenedCourseRecord['pathway'] => {
    const degLower = (c.degree || '').toLowerCase();
    const nameLower = (c.name || '').toLowerCase();
    const eligLower = (c.eligibility || '').toLowerCase();

    if (degLower.includes('diploma') || nameLower.includes('polytechnic') || nameLower.includes('after see')) {
      return 'After Class 10 (SEE)';
    }
    if (nameLower.includes('lateral') || eligLower.includes('diploma')) {
      return 'After CTEVT 3-Yr Diploma';
    }
    if (
      degLower.includes('mba') ||
      degLower.includes('mca') ||
      degLower.includes('m.tech') ||
      degLower.includes('m.sc') ||
      degLower.includes('master')
    ) {
      return 'Postgraduate (After Bachelor)';
    }
    return 'After Class 12 (NEB +2)';
  };

  const allCourses = useMemo<FlattenedCourseRecord[]>(() => {
    const list: FlattenedCourseRecord[] = [];
    const seenKeys = new Set<string>();
    const uniById = new Map(universities.map(u => [u.id, u]));

    // 1. Live standalone DB course records first so newly added courses surface at top
    standaloneCourses.forEach(sc => {
      const key = `${sc.universityId}::${sc.id}`;
      if (seenKeys.has(key)) return;
      seenKeys.add(key);
      const linkedUni = uniById.get(sc.universityId);
      list.push({
        courseId: sc.id,
        courseName: sc.name,
        degree: sc.degree,
        stream: sc.stream,
        duration: sc.duration,
        annualTuitionINR: sc.annualTuitionINR,
        minPercentageNEB: sc.minPercentageNEB,
        eligibility: sc.eligibility,
        scholarshipUpTo: sc.scholarshipUpTo,
        universityId: sc.universityId,
        universityName: linkedUni?.name || sc.universityName || 'University',
        universityShortName: linkedUni?.shortName || sc.universityShortName || 'UNI',
        pathway: resolvePathway(sc)
      });
    });

    // 2. All embedded university courses
    universities.forEach(uni => {
      uni.courses.forEach(c => {
        const key = `${uni.id}::${c.id}`;
        if (seenKeys.has(key)) return;
        seenKeys.add(key);
        list.push({
          courseId: c.id,
          courseName: c.name,
          degree: c.degree,
          stream: c.stream,
          duration: c.duration,
          annualTuitionINR: c.annualTuitionINR,
          minPercentageNEB: c.minPercentageNEB,
          eligibility: c.eligibility,
          scholarshipUpTo: c.scholarshipUpTo,
          universityId: uni.id,
          universityName: uni.name,
          universityShortName: uni.shortName,
          pathway: resolvePathway(c)
        });
      });
    });
    return list;
  }, [universities, standaloneCourses]);

  const streams = useMemo(() => {
    const s = new Set<string>(STREAM_OPTIONS);
    allCourses.forEach(c => s.add(c.stream));
    return ['All', ...Array.from(s).sort()];
  }, [allCourses]);

  const filteredCourses = useMemo(() => {
    return allCourses.filter(c => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        c.courseName.toLowerCase().includes(q) ||
        c.degree.toLowerCase().includes(q) ||
        c.universityName.toLowerCase().includes(q) ||
        c.universityShortName.toLowerCase().includes(q) ||
        c.stream.toLowerCase().includes(q);

      const matchesStream = streamFilter === 'All' || c.stream === streamFilter;
      const matchesPathway = pathwayFilter === 'All' || c.pathway === pathwayFilter;
      const matchesUni = uniFilter === 'All' || c.universityId === uniFilter;
      return matchesSearch && matchesStream && matchesPathway && matchesUni;
    });
  }, [allCourses, searchQuery, streamFilter, pathwayFilter, uniFilter]);

  const openAddCourseModal = () => {
    setEditingRecord(null);
    setSelectedUniId(universities[0]?.id || '');
    setCourseName('');
    setDegree('');
    setStream('Engineering & Tech');
    setDuration('');
    setAnnualTuitionINR(165000);
    setMinPercentageNEB(60);
    setEligibility('');
    setScholarshipUpTo('');
    setIsCourseModalOpen(true);
  };

  const openEditCourseModal = (rec: FlattenedCourseRecord) => {
    setEditingRecord(rec);
    setSelectedUniId(rec.universityId);
    setCourseName(rec.courseName);
    setDegree(rec.degree);
    setStream(rec.stream);
    setDuration(rec.duration);
    setAnnualTuitionINR(rec.annualTuitionINR);
    setMinPercentageNEB(rec.minPercentageNEB);
    setEligibility(rec.eligibility);
    setScholarshipUpTo(rec.scholarshipUpTo);
    setIsCourseModalOpen(true);
  };

  const handleSaveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseName.trim()) return;

    const targetUni = universities.find(u => u.id === selectedUniId);
    if (!targetUni) return;

    const courseId = editingRecord ? editingRecord.courseId : `crs-${Date.now()}`;
    const newCourseObj: UniversityCourse = {
      id: courseId,
      name: courseName.trim(),
      degree: degree.trim() || 'Bachelor',
      stream: stream.trim() || 'Engineering & Tech',
      duration: duration.trim() || '4 Years',
      annualTuitionINR: Number(annualTuitionINR) || 150000,
      minPercentageNEB: Number(minPercentageNEB) || 50,
      eligibility: eligibility.trim() || 'Class 12 / NEB Pass',
      scholarshipUpTo: scholarshipUpTo.trim() || 'SAARC Merit Waiver'
    };

    const standalonePayload: StandaloneCourseRecord = {
      ...newCourseObj,
      universityId: targetUni.id,
      universityName: targetUni.name,
      universityShortName: targetUni.shortName,
      updatedAt: new Date().toISOString()
    };

    if (editingRecord && onUpdateCourse) {
      await onUpdateCourse({
        ...standalonePayload,
        previousUniversityId: editingRecord.universityId !== selectedUniId ? editingRecord.universityId : undefined
      });
    } else if (!editingRecord && onAddCourse) {
      await onAddCourse(standalonePayload);
    } else if (onUpdateUniversity) {
      if (editingRecord && editingRecord.universityId !== selectedUniId) {
        const oldUni = universities.find(u => u.id === editingRecord.universityId);
        if (oldUni) {
          onUpdateUniversity({
            ...oldUni,
            courses: oldUni.courses.filter(c => c.id !== editingRecord.courseId)
          });
        }
        onUpdateUniversity({
          ...targetUni,
          courses: [newCourseObj, ...targetUni.courses]
        });
      } else if (editingRecord) {
        onUpdateUniversity({
          ...targetUni,
          courses: targetUni.courses.map(c => (c.id === editingRecord.courseId ? newCourseObj : c))
        });
      } else {
        onUpdateUniversity({
          ...targetUni,
          courses: [newCourseObj, ...targetUni.courses]
        });
      }
    }

    setIsCourseModalOpen(false);
    triggerToast(
      editingRecord
        ? `Updated course "${newCourseObj.name}" at ${targetUni.shortName} (synced live).`
        : `Added new course "${newCourseObj.name}" to ${targetUni.shortName} (synced live).`
    );
  };

  const handleConfirmDeleteCourse = async () => {
    if (!deleteTarget) return;
    if (onDeleteCourse) {
      await onDeleteCourse(deleteTarget.courseId, deleteTarget.universityId);
      triggerToast(`Deleted course "${deleteTarget.courseName}" from ${deleteTarget.universityShortName} (synced live).`);
    } else if (onUpdateUniversity) {
      const targetUni = universities.find(u => u.id === deleteTarget.universityId);
      if (targetUni) {
        onUpdateUniversity({
          ...targetUni,
          courses: targetUni.courses.filter(c => c.id !== deleteTarget.courseId)
        });
        triggerToast(`Deleted course "${deleteTarget.courseName}" from ${targetUni.shortName}.`);
      }
    }
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-5">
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
            <span className="font-bold text-slate-800">{allCourses.length} Total Programs</span>
            <span aria-hidden="true">·</span>
            <span>Connected across {universities.length} Universities</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Course & Program Management</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Add, edit, or delete courses, link programs to universities, and manage NEB eligibility, duration, and tuition fees.
          </p>
        </div>

        {canManageContent && (
          <button
            type="button"
            data-testid="admin-add-course-btn"
            onClick={openAddCourseModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg bg-orange-600 hover:bg-orange-700 text-white transition-colors shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Course</span>
          </button>
        )}
      </div>

      {/* Pathway Quick Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'After Class 10 (SEE)', desc: '3-Year Polytechnic Diploma' },
          { label: 'After Class 12 (NEB +2)', desc: 'B.Tech, BBA, BCA, Nursing, Pharm' },
          { label: 'After CTEVT 3-Yr Diploma', desc: 'B.Tech Lateral Entry (Direct 2nd Yr)' },
          { label: 'Postgraduate (After Bachelor)', desc: 'MBA, MCA, M.Tech, M.Sc' }
        ].map(p => {
          const count = allCourses.filter(c => c.pathway === p.label).length;
          const isSelected = pathwayFilter === p.label;
          return (
            <button
              key={p.label}
              type="button"
              onClick={() => setPathwayFilter(isSelected ? 'All' : p.label)}
              className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                isSelected
                  ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                  : 'bg-white/80 backdrop-blur-xl text-slate-900 border-white/90 hover:border-slate-300 shadow-xs'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`text-[11px] font-bold ${isSelected ? 'text-orange-400' : 'text-orange-600'}`}>
                  {p.label}
                </span>
                <span className="font-mono text-sm font-bold">{count}</span>
              </div>
              <div className={`text-xs mt-1 ${isSelected ? 'text-slate-300' : 'text-slate-500'}`}>
                {p.desc}
              </div>
            </button>
          );
        })}
      </div>

      {/* Search & Filters */}
      <div className="bg-white/80 backdrop-blur-xl border border-white/90 rounded-2xl p-4 shadow-xs">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="md:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search course name, degree (B.Tech, MBA, BCA), or university..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-orange-500"
            />
          </div>

          <div>
            <select
              value={uniFilter}
              onChange={e => setUniFilter(e.target.value)}
              className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 font-medium"
            >
              <option value="All">All Universities ({universities.length})</option>
              {universities.map(u => (
                <option key={u.id} value={u.id}>
                  {u.shortName} — {u.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <select
              value={streamFilter}
              onChange={e => setStreamFilter(e.target.value)}
              className="w-full py-2 px-3 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 font-medium"
            >
              {streams.map(st => (
                <option key={st} value={st}>
                  {st === 'All' ? 'All Academic Streams' : st}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Courses Table */}
      <div className="bg-white/80 backdrop-blur-xl border border-white/90 rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <th className="py-3 px-4">Program & Degree</th>
                <th className="py-3 px-4">University</th>
                <th className="py-3 px-4">Academic Pathway</th>
                <th className="py-3 px-4">Min NEB % & Eligibility</th>
                <th className="py-3 px-4">Annual Tuition (INR)</th>
                <th className="py-3 px-4">Scholarship Quota</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredCourses.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    No courses found matching your search or filter criteria.
                  </td>
                </tr>
              ) : (
                filteredCourses.map((c, idx) => (
                  <tr key={`${c.universityId}-${c.courseId}-${idx}`} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900">{c.courseName}</div>
                      <div className="text-[11px] text-slate-500">
                        {c.degree} · {c.stream} · {c.duration}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-800">{c.universityShortName}</div>
                      <div className="text-[11px] text-slate-500 truncate max-w-[180px]">{c.universityName}</div>
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="font-medium text-slate-700">{c.pathway}</span>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-mono font-bold text-slate-900">Min {c.minPercentageNEB}% NEB</div>
                      <div className="text-[11px] text-slate-500 truncate max-w-[200px]" title={c.eligibility}>
                        {c.eligibility}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-mono font-bold text-slate-900">
                        {formatCurrency(c.annualTuitionINR, 'INR')} / yr
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="text-emerald-700 font-semibold">{c.scholarshipUpTo}</div>
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      {canManageContent && (
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            data-testid={`admin-course-edit-${c.courseId}`}
                            onClick={() => openEditCourseModal(c)}
                            className="px-2.5 py-1 text-xs font-semibold rounded bg-slate-100 hover:bg-slate-200 text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            data-testid={`admin-course-delete-${c.courseId}`}
                            onClick={() => setDeleteTarget(c)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer"
                            title="Delete Course"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Course Modal */}
      {isCourseModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200">
            <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-orange-400" />
                <h3 className="text-sm font-bold">
                  {editingRecord ? `Edit Course: ${editingRecord.courseName}` : 'Add New University Course'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsCourseModalOpen(false)}
                className="p-1 text-slate-400 hover:text-white rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCourse} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Offering University *</label>
                <select
                  value={selectedUniId}
                  onChange={e => setSelectedUniId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-semibold"
                >
                  {universities.map(u => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.shortName})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">Program / Course Name *</label>
                  <input
                    type="text"
                    required
                    data-testid="admin-course-name-input"
                    value={courseName}
                    onChange={e => setCourseName(e.target.value)}
                    placeholder="e.g., B.Tech Artificial Intelligence & Data Science"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Degree Level *</label>
                  <input
                    type="text"
                    required
                    data-testid="admin-course-degree-input"
                    value={degree}
                    onChange={e => setDegree(e.target.value)}
                    placeholder="e.g., B.Tech / BBA / MBA"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Academic Stream</label>
                  <select
                    value={stream}
                    onChange={e => setStream(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    {STREAM_OPTIONS.map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Course Duration</label>
                  <input
                    type="text"
                    value={duration}
                    onChange={e => setDuration(e.target.value)}
                    placeholder="e.g., 4 Years"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Annual Tuition Fee (INR) *</label>
                  <input
                    type="number"
                    required
                    value={annualTuitionINR}
                    onChange={e => setAnnualTuitionINR(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Minimum NEB Percentage (%) *</label>
                  <input
                    type="number"
                    min={35}
                    max={95}
                    required
                    value={minPercentageNEB}
                    onChange={e => setMinPercentageNEB(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Eligibility Criteria *</label>
                <input
                  type="text"
                  required
                  data-testid="admin-course-eligibility-input"
                  value={eligibility}
                  onChange={e => setEligibility(e.target.value)}
                  placeholder="e.g., NEB +2 Science (PCM) with minimum 60%"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">SAARC Scholarship / Waiver Policy</label>
                <input
                  type="text"
                  value={scholarshipUpTo}
                  onChange={e => setScholarshipUpTo(e.target.value)}
                  placeholder="e.g., Up to 50% SAARC Merit Scholarship"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsCourseModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  data-testid="admin-course-save-btn"
                  className="px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{editingRecord ? 'Save Changes' : 'Add Course'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Course Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4 border border-slate-200">
            <div className="flex items-center gap-3 text-rose-600">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h3 className="text-base font-bold text-slate-900">Confirm Course Deletion</h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Are you sure you want to remove <span className="font-bold text-slate-900">"{deleteTarget.courseName}"</span> from{' '}
              <span className="font-bold text-slate-900">{deleteTarget.universityName}</span>?
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                data-testid="admin-course-confirm-delete-btn"
                onClick={handleConfirmDeleteCourse}
                className="px-3.5 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg cursor-pointer"
              >
                Delete Course
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
