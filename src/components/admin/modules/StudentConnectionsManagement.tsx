import React, { useState } from 'react';
import {
  Users,
  Phone,
  CheckCircle2,
  MapPin,
  X,
  Plus,
  Edit3,
  Trash2,
  Eye,
  EyeOff
} from 'lucide-react';
import { SeniorMentor, University } from '../../../types/index.ts';
import { getAdminToStudentWhatsAppUrl, getStudentCallUrl } from '../../../config/business.ts';
import { sanitizeSafeUrl } from '../../../utils/adminControlCenter.ts';

interface StudentConnectionsManagementProps {
  mentors: SeniorMentor[];
  universities?: University[];
  appointments: any[];
  onSaveAppointment: (appt: any) => Promise<boolean>;
  onAddMentor?: (mentor: SeniorMentor) => void;
  onUpdateMentor?: (mentor: SeniorMentor) => void;
  onToggleMentorActive?: (id: string, nextActive: boolean) => void;
  onDeleteMentor?: (id: string) => void;
  canEdit: boolean;
}

export const StudentConnectionsManagement: React.FC<StudentConnectionsManagementProps> = ({
  mentors,
  universities = [],
  appointments,
  onSaveAppointment,
  onAddMentor,
  onUpdateMentor,
  onToggleMentorActive,
  onDeleteMentor,
  canEdit
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'requests' | 'mentors'>('mentors');
  const [selectedAppt, setSelectedAppt] = useState<any | null>(null);
  const [mentorAssigned, setMentorAssigned] = useState('');
  const [meetingLink, setMeetingLink] = useState('');
  const [meetingDate, setMeetingDate] = useState('');
  const [meetingStatus, setMeetingStatus] = useState('Meeting pending');
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Mentor CRUD Modal State (clean empty defaults — no pre-filled dummy values)
  const [isMentorModalOpen, setIsMentorModalOpen] = useState(false);
  const [editingMentor, setEditingMentor] = useState<SeniorMentor | null>(null);
  const [mentorName, setMentorName] = useState('');
  const [mentorCityNepal, setMentorCityNepal] = useState('');
  const [mentorUniversity, setMentorUniversity] = useState('');
  const [mentorCourse, setMentorCourse] = useState('');
  const [mentorYear, setMentorYear] = useState('');
  const [mentorLanguages, setMentorLanguages] = useState('');
  const [mentorAbout, setMentorAbout] = useState('');
  const [mentorVerified, setMentorVerified] = useState(true);

  const handleOpenAppt = (appt: any) => {
    setSelectedAppt(appt);
    setMentorAssigned(appt.mentorName || mentors[0]?.name || '');
    setMeetingLink(appt.meetingLink || '');
    setMeetingDate(appt.scheduledDate || '');
    setMeetingStatus(appt.status || 'Meeting pending');
    setFeedback(null);
  };

  const handleSaveAppt = async () => {
    if (!selectedAppt) return;
    setIsSaving(true);
    setFeedback(null);
    try {
      const success = await onSaveAppointment({
        ...selectedAppt,
        mentorName: mentorAssigned,
        meetingLink: meetingLink,
        scheduledDate: meetingDate,
        status: meetingStatus
      });
      if (success) {
        setFeedback('Connection appointment updated successfully.');
        setSelectedAppt((prev: any) =>
          prev
            ? {
                ...prev,
                mentorName: mentorAssigned,
                meetingLink: meetingLink,
                scheduledDate: meetingDate,
                status: meetingStatus
              }
            : null
        );
      }
    } finally {
      setIsSaving(false);
    }
  };

  const openAddMentorModal = () => {
    setEditingMentor(null);
    setMentorName('');
    setMentorCityNepal('');
    setMentorUniversity('');
    setMentorCourse('');
    setMentorYear('');
    setMentorLanguages('');
    setMentorAbout('');
    setMentorVerified(true);
    setIsMentorModalOpen(true);
  };

  const openEditMentorModal = (m: SeniorMentor) => {
    setEditingMentor(m);
    setMentorName(m.name);
    setMentorCityNepal(m.fromCityNepal);
    setMentorUniversity(m.currentUniversity);
    setMentorCourse(m.course);
    setMentorYear(m.yearOfStudy);
    setMentorLanguages((m.languages || []).join(', '));
    setMentorAbout(m.about || '');
    setMentorVerified(m.verifiedBadge !== false);
    setIsMentorModalOpen(true);
  };

  const handleSaveMentorForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mentorName.trim() || !mentorUniversity.trim()) return;
    const matchedUni = universities.find(
      (u) => u.name.trim().toLowerCase() === mentorUniversity.trim().toLowerCase()
    );
    const parsedLanguages = mentorLanguages
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload: SeniorMentor = {
      id: editingMentor ? editingMentor.id : `mentor-custom-${Date.now()}`,
      name: mentorName.trim(),
      fromCityNepal: mentorCityNepal.trim() || 'Nepal',
      currentUniversity: mentorUniversity.trim(),
      universityId:
        matchedUni?.id ||
        editingMentor?.universityId ||
        `uni-${mentorUniversity.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      course: mentorCourse.trim() || 'Undergraduate',
      yearOfStudy: mentorYear.trim() || 'Senior Student',
      avatarUrl: editingMentor?.avatarUrl || '',
      verifiedBadge: mentorVerified,
      isActive: editingMentor ? editingMentor.isActive !== false : true,
      languages: parsedLanguages.length > 0 ? parsedLanguages : ['Nepali', 'English'],
      helpfulAnswersCount: editingMentor?.helpfulAnswersCount ?? 0,
      about: mentorAbout.trim() || 'Verified Nepali senior student mentor in India.',
      contactConsentGiven: true
    };

    if (editingMentor) {
      onUpdateMentor?.(payload);
      setFeedback(`Updated mentor profile for ${payload.name} (synced live to Connect with Students).`);
    } else {
      onAddMentor?.(payload);
      setFeedback(`Added new senior mentor ${payload.name} (synced live to Connect with Students).`);
    }
    setIsMentorModalOpen(false);
  };

  const handleToggleActive = (m: SeniorMentor) => {
    const nextActive = m.isActive === false;
    if (onToggleMentorActive) {
      onToggleMentorActive(m.id, nextActive);
    } else if (onUpdateMentor) {
      onUpdateMentor({ ...m, isActive: nextActive });
    }
    setFeedback(
      nextActive
        ? `Activated ${m.name} — now visible on Connect with Students.`
        : `Paused ${m.name} — hidden from public Connect with Students directory.`
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 font-medium mb-1">
            <span>Option 4 Student Mediation</span>
            <span aria-hidden="true">·</span>
            <span>{mentors.length} Verified Senior Mentors</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Student-to-Student Connections</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Coordinate mentorship calls between Nepali applicants and verified senior Nepali students in India.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Sub-tab buttons */}
          <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-lg text-xs">
            <button
              onClick={() => setActiveSubTab('requests')}
              className={`px-3 py-1.5 font-semibold rounded-md transition-colors ${
                activeSubTab === 'requests' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Connection Requests ({appointments.length})
            </button>
            <button
              onClick={() => setActiveSubTab('mentors')}
              className={`px-3 py-1.5 font-semibold rounded-md transition-colors ${
                activeSubTab === 'mentors' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Senior Mentors Directory ({mentors.length})
            </button>
          </div>

          {canEdit && (
            <button
              type="button"
              data-testid="admin-add-mentor-btn"
              onClick={() => {
                setActiveSubTab('mentors');
                openAddMentorModal();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Senior Mentor</span>
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-semibold text-emerald-900 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{feedback}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="text-emerald-700 hover:text-emerald-900">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Tab 1: Connection Requests Table */}
      {activeSubTab === 'requests' && (
        <div className="bg-white/80 backdrop-blur-xl border border-white/90 rounded-2xl shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between text-xs">
            <span className="font-bold text-slate-900">Student Appointment Requests</span>
            <span className="text-slate-500">Mediated via Zoom or WhatsApp Video</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <th className="py-3 px-4">Student &amp; Contact</th>
                  <th className="py-3 px-4">Target University &amp; Topic</th>
                  <th className="py-3 px-4">Assigned Senior Mentor</th>
                  <th className="py-3 px-4">Meeting Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {appointments.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500">
                      No student connection requests pending at this time.
                    </td>
                  </tr>
                ) : (
                  appointments.map((appt, i) => {
                    const stPhone = appt.phone || appt.studentPhone || '+977 9841000000';
                    const waUrl = getAdminToStudentWhatsAppUrl({
                      studentPhone: stPhone,
                      studentName: appt.studentName || 'Student',
                      targetUniversity: appt.targetUniversity || appt.universityName || 'Indian University',
                      targetCourse: appt.topic || 'Senior Mentor Session'
                    });
                    const callUrl = getStudentCallUrl(stPhone);

                    return (
                      <tr key={appt.id || i} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900">{appt.studentName || 'Student Applicant'}</div>
                          <div className="text-[11px] font-mono text-slate-600">{stPhone}</div>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-800">{appt.targetUniversity || appt.universityName || 'General Guidance'}</div>
                          <div className="text-[11px] text-slate-500 italic">"{appt.topic || appt.questionOrTopic || 'Hostel life & campus environment'}"</div>
                        </td>

                        <td className="py-3.5 px-4">
                          <span className="font-medium text-slate-700">{appt.mentorName || 'Awaiting assignment'}</span>
                        </td>

                        <td className="py-3.5 px-4">
                          <span className="font-medium text-slate-800">{appt.status || 'Meeting pending'}</span>
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2 py-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded transition-colors inline-flex items-center gap-1"
                              title={`WhatsApp ${appt.studentName || 'Student'}`}
                            >
                              <Phone className="w-3 h-3" />
                              <span>WhatsApp</span>
                            </a>
                            <a
                              href={callUrl}
                              className="p-1.5 text-slate-700 hover:bg-slate-100 border border-slate-200 rounded transition-colors"
                              title={`Call ${appt.studentName || 'Student'}`}
                            >
                              <Phone className="w-3.5 h-3.5" />
                            </a>
                            <button
                              onClick={() => handleOpenAppt(appt)}
                              className="px-2.5 py-1 text-xs font-semibold rounded bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                            >
                              Mediate Call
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
      )}

      {/* Tab 2: Mentors Directory */}
      {activeSubTab === 'mentors' && (
        mentors.length === 0 ? (
          <div
            data-testid="admin-mentors-empty-state"
            className="bg-white/80 backdrop-blur-xl border border-white/90 rounded-2xl p-10 text-center shadow-xs space-y-3"
          >
            <div className="w-12 h-12 rounded-2xl bg-slate-100 border border-slate-200 text-slate-500 mx-auto flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <h2 className="text-base font-bold text-slate-900">0 Student Mentors Listed</h2>
            <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
              No placeholder mentors are seeded by default. Add a verified senior Nepali student here and they will immediately appear on the public Connect with Students directory.
            </p>
            {canEdit && (
              <button
                type="button"
                data-testid="admin-add-first-mentor-btn"
                onClick={openAddMentorModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add First Student Mentor</span>
              </button>
            )}
          </div>
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {mentors.map(m => {
            const isActive = m.isActive !== false;
            const safeAvatar = sanitizeSafeUrl(m.avatarUrl);
            return (
            <div
              key={m.id}
              className={`bg-white/80 backdrop-blur-xl border border-white/90 rounded-2xl p-5 shadow-xs flex flex-col justify-between transition-opacity ${
                isActive ? '' : 'opacity-75'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    {safeAvatar ? (
                      <img
                        src={safeAvatar}
                        alt={m.name}
                        className="w-12 h-12 rounded-full object-cover border border-slate-200"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-slate-900 text-white font-bold text-xs flex items-center justify-center border border-slate-200 shrink-0">
                        {(m.name || 'US').slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm">{m.name}</h3>
                      <p className="text-xs text-slate-500 flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        <span>From {m.fromCityNepal}</span>
                      </p>
                    </div>
                  </div>

                  {canEdit && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        data-testid={`admin-mentor-edit-${m.id}`}
                        onClick={() => openEditMentorModal(m)}
                        className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors cursor-pointer"
                        title="Edit Mentor"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        data-testid={`admin-mentor-delete-${m.id}`}
                        onClick={() => {
                          onDeleteMentor?.(m.id);
                          setFeedback(`Removed mentor ${m.name} from public directory.`);
                        }}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors cursor-pointer"
                        title="Delete Mentor"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="text-xs space-y-1 bg-slate-50/80 p-2.5 rounded-xl border border-slate-200/60">
                  <div className="font-semibold text-slate-800">{m.currentUniversity}</div>
                  <div className="text-slate-600">{m.course} · {m.yearOfStudy}</div>
                </div>

                <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                  {m.about}
                </p>

                <div className="text-[11px] text-slate-500">
                  Languages: <span className="font-medium text-slate-700">{(m.languages || []).join(', ')}</span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs mt-3">
                {canEdit ? (
                  <button
                    type="button"
                    data-testid={`admin-mentor-toggle-active-${m.id}`}
                    onClick={() => handleToggleActive(m)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                        : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-emerald-50 hover:text-emerald-800'
                    }`}
                  >
                    {isActive ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                    <span>{isActive ? 'Active (Public)' : 'Paused (Hidden)'}</span>
                  </button>
                ) : (
                  <span className="text-emerald-700 font-medium flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    {isActive ? 'Active' : 'Paused'}
                  </span>
                )}

                <span className="text-slate-500 font-mono text-[11px]">{m.helpfulAnswersCount} Answers</span>
              </div>
            </div>
            );
          })}
        </div>
        )
      )}

      {/* Add / Edit Senior Mentor Modal */}
      {isMentorModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveMentorForm}
            className="bg-white rounded-xl shadow-2xl max-w-lg w-full p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900">
                {editingMentor ? `Edit Senior Mentor: ${editingMentor.name}` : 'Add New Verified Senior Mentor'}
              </h3>
              <button
                type="button"
                onClick={() => setIsMentorModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Mentor Full Name *</label>
                <input
                  type="text"
                  required
                  data-testid="admin-mentor-name-input"
                  value={mentorName}
                  onChange={(e) => setMentorName(e.target.value)}
                  placeholder="e.g. Rohan Thapa"
                  className="w-full p-2.5 border border-slate-300 rounded-lg bg-white text-slate-900"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Hometown in Nepal *</label>
                <input
                  type="text"
                  required
                  data-testid="admin-mentor-city-input"
                  value={mentorCityNepal}
                  onChange={(e) => setMentorCityNepal(e.target.value)}
                  placeholder="e.g. Pokhara / Kathmandu"
                  className="w-full p-2.5 border border-slate-300 rounded-lg bg-white text-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Current Indian University *</label>
                <input
                  type="text"
                  required
                  list="admin-mentor-universities-list"
                  data-testid="admin-mentor-uni-input"
                  value={mentorUniversity}
                  onChange={(e) => setMentorUniversity(e.target.value)}
                  placeholder="e.g. SR University, Warangal"
                  className="w-full p-2.5 border border-slate-300 rounded-lg bg-white text-slate-900"
                />
                <datalist id="admin-mentor-universities-list">
                  {universities.map(u => (
                    <option key={u.id} value={u.name} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Degree &amp; Branch *</label>
                <input
                  type="text"
                  required
                  data-testid="admin-mentor-course-input"
                  value={mentorCourse}
                  onChange={(e) => setMentorCourse(e.target.value)}
                  placeholder="e.g. B.Tech CSE"
                  className="w-full p-2.5 border border-slate-300 rounded-lg bg-white text-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Year of Study</label>
                <input
                  type="text"
                  value={mentorYear}
                  onChange={(e) => setMentorYear(e.target.value)}
                  placeholder="e.g. 3rd Year"
                  className="w-full p-2.5 border border-slate-300 rounded-lg bg-white text-slate-900"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Languages (comma-separated)</label>
                <input
                  type="text"
                  value={mentorLanguages}
                  onChange={(e) => setMentorLanguages(e.target.value)}
                  placeholder="e.g. Nepali, English, Hindi"
                  className="w-full p-2.5 border border-slate-300 rounded-lg bg-white text-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Mentor Bio / Guidance Focus</label>
              <textarea
                rows={3}
                value={mentorAbout}
                onChange={(e) => setMentorAbout(e.target.value)}
                placeholder="Share how this senior mentor helps Nepali students..."
                className="w-full p-2.5 border border-slate-300 rounded-lg bg-white text-slate-900"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setIsMentorModalOpen(false)}
                className="px-3.5 py-2 font-semibold text-slate-700 hover:bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                data-testid="admin-mentor-save-btn"
                className="px-4 py-2 font-bold bg-orange-600 hover:bg-orange-700 text-white rounded-lg shadow-xs cursor-pointer"
              >
                {editingMentor ? 'Save Mentor Changes' : 'Publish Senior Mentor'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Mediate Call Modal */}
      {selectedAppt && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900">Mediate Student Connection Call</h3>
              <button onClick={() => setSelectedAppt(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Applicant Name</label>
                <input
                  type="text"
                  disabled
                  value={selectedAppt.studentName || 'Student'}
                  className="w-full p-2 border border-slate-200 rounded-lg bg-slate-50 text-slate-700 font-medium"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Assign Senior Mentor</label>
                <select
                  value={mentorAssigned}
                  onChange={(e) => setMentorAssigned(e.target.value)}
                  disabled={!canEdit}
                  className="w-full p-2 border border-slate-300 rounded-lg bg-white text-slate-900 font-medium"
                >
                  {mentors.map(m => (
                    <option key={m.id} value={m.name}>{m.name} ({m.currentUniversity} - {m.course})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Scheduled Date &amp; Time (Nepal Time)</label>
                <input
                  type="text"
                  value={meetingDate}
                  onChange={(e) => setMeetingDate(e.target.value)}
                  disabled={!canEdit}
                  placeholder="e.g. Saturday 4:00 PM NPT"
                  className="w-full p-2 border border-slate-300 rounded-lg bg-white text-slate-900"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Zoom / Google Meet Link</label>
                <input
                  type="url"
                  value={meetingLink}
                  onChange={(e) => setMeetingLink(e.target.value)}
                  disabled={!canEdit}
                  placeholder="https://meet.google.com/..."
                  className="w-full p-2 border border-slate-300 rounded-lg bg-white text-slate-900 font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Appointment Status</label>
                <select
                  value={meetingStatus}
                  onChange={(e) => setMeetingStatus(e.target.value)}
                  disabled={!canEdit}
                  className="w-full p-2 border border-slate-300 rounded-lg bg-white text-slate-900 font-medium"
                >
                  <option value="Meeting pending">Meeting pending</option>
                  <option value="Mentor assigned">Mentor assigned</option>
                  <option value="Meeting confirmed">Meeting confirmed</option>
                  <option value="Completed">Completed</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setSelectedAppt(null)}
                className="px-3.5 py-2 font-semibold text-slate-700 hover:bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
              {canEdit && (
                <button
                  type="button"
                  onClick={handleSaveAppt}
                  disabled={isSaving}
                  className="px-4 py-2 font-bold bg-orange-600 hover:bg-orange-700 text-white rounded-lg shadow-xs"
                >
                  {isSaving ? 'Saving...' : 'Confirm Call Details'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
