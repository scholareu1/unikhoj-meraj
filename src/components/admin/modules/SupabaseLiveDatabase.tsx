import React, { useState, useEffect } from 'react';
import { 
  Database, 
  RefreshCw, 
  Search, 
  Filter, 
  Download, 
  Trash2, 
  Phone, 
  Mail, 
  ExternalLink, 
  CheckCircle2, 
  Clock, 
  Building2, 
  GraduationCap, 
  Layers, 
  Activity,
  AlertCircle,
  Sparkles,
  ArrowRight,
  ShieldCheck
} from 'lucide-react';
import { 
  inquiryService, 
  unimatchService, 
  featureLogService,
  universityService,
  AdmissionInquiryPayload, 
  UniMatchSubmissionPayload, 
  FeatureLogPayload 
} from '../../../services/supabaseService.ts';
import { isSupabaseConfigured } from '../../../services/supabaseClient.ts';
import { sanitizeUserFacingError } from '../../../utils/errorSanitizer.ts';
import { useUniKhoj } from '../../../context/UniKhojContext.tsx';
import { getAdminToStudentWhatsAppUrl, getStudentCallUrl } from '../../../config/business.ts';

export const SupabaseLiveDatabase: React.FC = () => {
  const { universities, scholarships } = useUniKhoj();
  const [activeSubTab, setActiveSubTab] = useState<'inquiries' | 'unimatch' | 'feature_logs' | 'sync'>('inquiries');
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Data states
  const [inquiries, setInquiries] = useState<AdmissionInquiryPayload[]>([]);
  const [unimatchSubmissions, setUnimatchSubmissions] = useState<UniMatchSubmissionPayload[]>([]);
  const [featureLogs, setFeatureLogs] = useState<FeatureLogPayload[]>([]);

  // Filter states
  const [sourceFilter, setSourceFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [syncStatus, setSyncStatus] = useState<{ loading: boolean; message?: string; success?: boolean } | null>(null);

  const isConfigured = isSupabaseConfigured();

  // Load all tables
  const loadAllData = async () => {
    setIsLoading(true);
    try {
      const [inqData, umData, flData] = await Promise.all([
        inquiryService.fetchAdmissionInquiries(),
        unimatchService.fetchUniMatchSubmissions(),
        featureLogService.fetchFeatureLogs()
      ]);
      setInquiries(inqData);
      setUnimatchSubmissions(umData);
      setFeatureLogs(flData);
    } catch (e) {
      console.error('Error fetching Supabase tables:', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAllData();
  }, []);

  // Update status for an admission inquiry
  const handleUpdateStatus = async (id: string, status: string) => {
    await inquiryService.updateInquiryStatus(id, status);
    setInquiries(prev => prev.map(item => item.id === id ? { ...item, status } : item));
  };

  // Delete an inquiry
  const handleDeleteInquiry = async (id: string) => {
    if (confirm('Delete this admission inquiry record?')) {
      await inquiryService.deleteInquiry(id);
      setInquiries(prev => prev.filter(item => item.id !== id));
    }
  };

  // Trigger Catalog Sync to Supabase
  const handleSyncCatalog = async () => {
    setSyncStatus({ loading: true });
    const res = await universityService.seedLocalLibraryToSupabase(universities, scholarships);
    setSyncStatus({
      loading: false,
      success: res.success,
      message: res.message
    });
  };

  // CSV Export
  const exportTableCsv = (tableType: 'inquiries' | 'unimatch' | 'logs') => {
    let headers: string[] = [];
    let rows: string[][] = [];
    let filename = '';

    if (tableType === 'inquiries') {
      headers = ['ID', 'Full Name', 'Phone', 'Email', 'Percentage/GPA', 'Target Course', 'Target University', 'Source Feature', 'Status', 'Created At'];
      rows = inquiries.map(i => [
        i.id || '',
        `"${i.full_name}"`,
        `"${i.phone}"`,
        `"${i.email}"`,
        `"${i.percentage_gpa || ''}"`,
        `"${i.target_course || ''}"`,
        `"${i.target_university}"`,
        `"${i.source_feature}"`,
        `"${i.status || 'Pending'}"`,
        `"${i.created_at || ''}"`
      ]);
      filename = `supabase_admission_inquiries_${new Date().toISOString().split('T')[0]}.csv`;
    } else if (tableType === 'unimatch') {
      headers = ['ID', 'Student Name', 'Phone', 'Nationality', 'Board', 'Percentage/GPA', 'Stream', 'Budget', 'Hostel', 'Career Aspirations', 'Created At'];
      rows = unimatchSubmissions.map(u => [
        u.id || '',
        `"${u.student_name}"`,
        `"${u.phone}"`,
        `"${u.nationality || 'Nepal'}"`,
        `"${u.board || ''}"`,
        `"${u.percentage_gpa || ''}"`,
        `"${u.stream || ''}"`,
        `"${u.budget || ''}"`,
        `"${u.hostel_preference || ''}"`,
        `"${u.career_aspirations || ''}"`,
        `"${u.created_at || ''}"`
      ]);
      filename = `supabase_unimatch_submissions_${new Date().toISOString().split('T')[0]}.csv`;
    } else {
      headers = ['ID', 'Feature Name', 'Action Details', 'Compared Entities', 'Created At'];
      rows = featureLogs.map(l => [
        l.id || '',
        `"${l.feature_name}"`,
        `"${l.action_details || ''}"`,
        `"${(l.compared_universities || []).join(', ')}"`,
        `"${l.created_at || ''}"`
      ]);
      filename = `supabase_feature_logs_${new Date().toISOString().split('T')[0]}.csv`;
    }

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Filtered lists
  const filteredInquiries = inquiries.filter(i => {
    const q = searchQuery.toLowerCase().trim();
    const matchSearch = !q || 
      (i.full_name || '').toLowerCase().includes(q) ||
      (i.phone || '').toLowerCase().includes(q) ||
      (i.email || '').toLowerCase().includes(q) ||
      (i.target_university || '').toLowerCase().includes(q) ||
      (i.target_course || '').toLowerCase().includes(q);

    const matchSource = sourceFilter === 'All' || i.source_feature === sourceFilter;
    const matchStatus = statusFilter === 'All' || (i.status || 'Pending') === statusFilter;

    return matchSearch && matchSource && matchStatus;
  });

  const filteredUniMatch = unimatchSubmissions.filter(u => {
    const q = searchQuery.toLowerCase().trim();
    return !q ||
      (u.student_name || '').toLowerCase().includes(q) ||
      (u.phone || '').toLowerCase().includes(q) ||
      (u.stream || '').toLowerCase().includes(q) ||
      (u.board || '').toLowerCase().includes(q);
  });

  const filteredLogs = featureLogs.filter(l => {
    const q = searchQuery.toLowerCase().trim();
    return !q ||
      l.feature_name.toLowerCase().includes(q) ||
      (l.action_details || '').toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Top Header Card */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-800 border border-blue-200/60 mb-1.5">
            <Database className="w-3.5 h-3.5 text-blue-600" />
            <span>Live Cloud Database</span>
            <span className={`w-2 h-2 rounded-full ${isConfigured ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
            <span className="text-[10px] uppercase font-mono">{isConfigured ? 'Live Connection Active' : 'Offline / Resilient Mode'}</span>
          </div>

          <h2 className="text-xl sm:text-2xl font-bold font-display text-slate-900">
            Real-Time Database Tables
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time synchronization for <code>admission_inquiries</code>, <code>unimatch_submissions</code>, and <code>feature_logs</code> tables.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadAllData}
            disabled={isLoading}
            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-blue-600' : ''}`} />
            <span>{isLoading ? 'Fetching Tables...' : 'Refresh Data'}</span>
          </button>
        </div>
      </div>

      {/* Sub Tabs */}
      <div className="flex border-b border-slate-200 gap-2 overflow-x-auto">
        <button
          type="button"
          onClick={() => { setActiveSubTab('inquiries'); setSearchQuery(''); }}
          className={`pb-3 px-3 text-xs sm:text-sm font-bold border-b-2 flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
            activeSubTab === 'inquiries'
              ? 'border-blue-600 text-blue-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>Admission Inquiries</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-blue-100 text-blue-800 font-mono">
            {inquiries.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => { setActiveSubTab('unimatch'); setSearchQuery(''); }}
          className={`pb-3 px-3 text-xs sm:text-sm font-bold border-b-2 flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
            activeSubTab === 'unimatch'
              ? 'border-orange-500 text-orange-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Sparkles className="w-4 h-4 text-orange-500" />
          <span>UniMatch Submissions</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-orange-100 text-orange-800 font-mono">
            {unimatchSubmissions.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => { setActiveSubTab('feature_logs'); setSearchQuery(''); }}
          className={`pb-3 px-3 text-xs sm:text-sm font-bold border-b-2 flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
            activeSubTab === 'feature_logs'
              ? 'border-purple-600 text-purple-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Activity className="w-4 h-4 text-purple-600" />
          <span>Feature Activity Logs</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-purple-100 text-purple-800 font-mono">
            {featureLogs.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('sync')}
          className={`pb-3 px-3 text-xs sm:text-sm font-bold border-b-2 flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
            activeSubTab === 'sync'
              ? 'border-emerald-600 text-emerald-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Database className="w-4 h-4 text-emerald-600" />
          <span>Database Schema & Sync</span>
        </button>
      </div>

      {/* TAB 1: ADMISSION INQUIRIES */}
      {activeSubTab === 'inquiries' && (
        <div className="space-y-4">
          {/* Controls Bar */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col md:flex-row items-center justify-between gap-3 shadow-xs">
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search by student, phone, or university..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:bg-white outline-hidden"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
              <select
                value={sourceFilter}
                onChange={e => setSourceFilter(e.target.value)}
                className="px-2.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 outline-hidden"
              >
                <option value="All">All Source Features</option>
                <option value="Free Expert Career Advice">Free Expert Career Advice</option>
                <option value="Explore Universities">Explore Universities</option>
                <option value="Scholarships">Scholarships</option>
                <option value="Compare">Compare</option>
                <option value="UniMatch">UniMatch</option>
                <option value="Direct Admission">Direct Admission</option>
              </select>

              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value)}
                className="px-2.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 outline-hidden"
              >
                <option value="All">All Statuses</option>
                <option value="Pending">Pending</option>
                <option value="Contacted">Contacted</option>
                <option value="Verified">Verified</option>
                <option value="Application Sent">Application Sent</option>
                <option value="Closed">Closed</option>
              </select>

              <button
                type="button"
                onClick={() => exportTableCsv('inquiries')}
                className="px-3 py-2 text-xs font-bold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          {/* Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">WhatsApp & Email</th>
                    <th className="py-3 px-4">Marks / GPA</th>
                    <th className="py-3 px-4">Target University & Course</th>
                    <th className="py-3 px-4">Source</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredInquiries.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-8 text-slate-400">
                        No admission inquiries found matching your filters.
                      </td>
                    </tr>
                  ) : (
                    filteredInquiries.map(inq => (
                      <tr key={inq.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900">{inq.full_name}</div>
                          <div className="text-[10px] text-slate-400 font-mono">{inq.id}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-1.5 font-medium text-slate-800">
                            <Phone className="w-3 h-3 text-emerald-600" />
                            <span>{inq.phone}</span>
                          </div>
                          <div className="flex items-center gap-1.5 text-slate-500 text-[11px] mt-0.5">
                            <Mail className="w-3 h-3 text-slate-400" />
                            <span>{inq.email}</span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-slate-700">
                          {inq.percentage_gpa || 'N/A'}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900 line-clamp-1">{inq.target_university}</div>
                          <div className="text-slate-500 text-[11px] line-clamp-1">{inq.target_course || 'General'}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                            {inq.source_feature}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <select
                            value={inq.status || 'Pending'}
                            onChange={e => handleUpdateStatus(inq.id!, e.target.value)}
                            className={`px-2 py-1 text-[11px] font-bold rounded-lg border outline-hidden ${
                              inq.status === 'Verified' ? 'bg-emerald-50 text-emerald-700 border-emerald-300' :
                              inq.status === 'Contacted' ? 'bg-blue-50 text-blue-700 border-blue-300' :
                              inq.status === 'Application Sent' ? 'bg-purple-50 text-purple-700 border-purple-300' :
                              'bg-amber-50 text-amber-700 border-amber-300'
                            }`}
                          >
                            <option value="Pending">Pending</option>
                            <option value="Contacted">Contacted</option>
                            <option value="Verified">Verified</option>
                            <option value="Application Sent">Application Sent</option>
                            <option value="Closed">Closed</option>
                          </select>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <a
                              href={getAdminToStudentWhatsAppUrl({
                                studentPhone: inq.phone,
                                studentName: inq.full_name,
                                targetUniversity: inq.target_university,
                                targetCourse: inq.target_course
                              })}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                              title="Chat on WhatsApp"
                            >
                              <Phone className="w-4 h-4" />
                            </a>

                            <a
                              href={getStudentCallUrl(inq.phone)}
                              className="p-1.5 text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
                              title="Call Student"
                            >
                              <Phone className="w-4 h-4" />
                            </a>

                            <button
                              type="button"
                              onClick={() => handleDeleteInquiry(inq.id!)}
                              className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                              title="Delete record"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: UNIMATCH SUBMISSIONS */}
      {activeSubTab === 'unimatch' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col md:flex-row items-center justify-between gap-3 shadow-xs">
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search by student name, phone, or stream..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-orange-500 focus:bg-white outline-hidden"
              />
            </div>

            <button
              type="button"
              onClick={() => exportTableCsv('unimatch')}
              className="px-3 py-2 text-xs font-bold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">WhatsApp Contact</th>
                    <th className="py-3 px-4">Board & Marks</th>
                    <th className="py-3 px-4">Target Stream</th>
                    <th className="py-3 px-4">Tuition Budget</th>
                    <th className="py-3 px-4">Hostel & Aspirations</th>
                    <th className="py-3 px-4">Top Match</th>
                    <th className="py-3 px-4 text-right">Connect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUniMatch.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="text-center py-8 text-slate-400">
                        No UniMatch submissions found.
                      </td>
                    </tr>
                  ) : (
                    filteredUniMatch.map(um => {
                      const topMatch = um.matched_universities?.[0];
                      return (
                        <tr key={um.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3.5 px-4">
                            <div className="font-bold text-slate-900">{um.student_name}</div>
                            <div className="text-[10px] text-slate-400">{um.nationality || 'Nepal'}</div>
                          </td>
                          <td className="py-3.5 px-4 font-medium text-slate-800">
                            {um.phone}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-slate-900">{um.percentage_gpa}</div>
                            <div className="text-[10px] text-slate-500">{um.board}</div>
                          </td>
                          <td className="py-3.5 px-4 font-medium text-slate-700">
                            {um.stream}
                          </td>
                          <td className="py-3.5 px-4 font-bold text-slate-900">
                            {um.budget}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="text-[11px] text-slate-700 font-medium">{um.hostel_preference}</div>
                            <div className="text-[10px] text-slate-400 truncate max-w-[150px]">{um.career_aspirations}</div>
                          </td>
                          <td className="py-3.5 px-4">
                            {topMatch ? (
                              <div className="flex items-center gap-1.5">
                                <span className="font-bold text-orange-600 bg-orange-50 px-1.5 py-0.5 rounded-md text-[10px] border border-orange-200">
                                  {topMatch.matchScore}%
                                </span>
                                <span className="font-medium text-slate-800 truncate max-w-[120px]">{topMatch.name}</span>
                              </div>
                            ) : (
                              <span className="text-slate-400 text-[10px]">Pending</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <a
                                href={getAdminToStudentWhatsAppUrl({
                                  studentPhone: um.phone,
                                  studentName: um.student_name,
                                  targetUniversity: topMatch?.name || 'Indian Universities',
                                  targetCourse: um.stream || 'Degree Program'
                                })}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-bold inline-flex items-center gap-1"
                              >
                                <Phone className="w-3 h-3" />
                                <span>WhatsApp</span>
                              </a>
                              <a
                                href={getStudentCallUrl(um.phone)}
                                className="p-1.5 text-slate-700 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors"
                                title="Call Student"
                              >
                                <Phone className="w-3.5 h-3.5" />
                              </a>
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
        </div>
      )}

      {/* TAB 3: FEATURE ACTIVITY LOGS */}
      {activeSubTab === 'feature_logs' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col md:flex-row items-center justify-between gap-3 shadow-xs">
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search user activity logs..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-purple-500 focus:bg-white outline-hidden"
              />
            </div>

            <button
              type="button"
              onClick={() => exportTableCsv('logs')}
              className="px-3 py-2 text-xs font-bold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-4">Feature Name</th>
                    <th className="py-3 px-4">Action Details</th>
                    <th className="py-3 px-4">Compared Universities / Entities</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredLogs.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="text-center py-8 text-slate-400">
                        No activity logs recorded yet.
                      </td>
                    </tr>
                  ) : (
                    filteredLogs.map(log => (
                      <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-4 font-mono text-slate-400 text-[11px] whitespace-nowrap">
                          {log.created_at ? new Date(log.created_at).toLocaleString('en-GB') : 'Just now'}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                            log.feature_name.includes('Compare') ? 'bg-indigo-50 text-indigo-700 border border-indigo-200' :
                            log.feature_name.includes('Scholarship') ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                            log.feature_name.includes('UniMatch') ? 'bg-orange-50 text-orange-700 border border-orange-200' :
                            'bg-blue-50 text-blue-700 border border-blue-200'
                          }`}>
                            {log.feature_name}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-medium text-slate-800">
                          {log.action_details}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex flex-wrap gap-1">
                            {(log.compared_universities || []).map((u: any, idx: number) => (
                              <span key={idx} className="px-1.5 py-0.2 rounded text-[10px] bg-slate-100 text-slate-700">
                                {typeof u === 'string' ? u : u.name || JSON.stringify(u)}
                              </span>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: DATABASE SCHEMA & SYNC */}
      {activeSubTab === 'sync' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Catalog Sync Card */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Database className="w-5 h-5 text-blue-600" />
              <span>Sync Verified Catalog to Cloud</span>
            </h3>

            <p className="text-xs text-slate-600 leading-relaxed">
              Backup all <strong>{universities.length} Universities</strong> and <strong>{scholarships.length} Scholarships</strong> directly to the live cloud <code>universities</code> and <code>scholarships</code> tables.
            </p>

            {syncStatus?.message && (
              <div className={`p-3 rounded-xl text-xs flex items-center gap-2 ${
                syncStatus.success ? 'bg-emerald-50 border border-emerald-200 text-emerald-800' : 'bg-rose-50 border border-rose-200 text-rose-800'
              }`}>
                {syncStatus.success ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
                <span>
                  {syncStatus.success
                    ? syncStatus.message
                    : sanitizeUserFacingError(syncStatus.message, 'Unable to synchronize catalog right now.')}
                </span>
              </div>
            )}

            <button
              type="button"
              disabled={syncStatus?.loading}
              onClick={handleSyncCatalog}
              className="w-full py-3 px-4 rounded-xl text-xs sm:text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60 shadow-md shadow-blue-600/20"
            >
              <Database className="w-4 h-4" />
              <span>{syncStatus?.loading ? 'Synchronizing Tables...' : 'Execute Cloud Catalog Sync'}</span>
            </button>
          </div>

          {/* Table Schema Reference Card */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              <span>Configured Table Schemas</span>
            </h3>

            <div className="space-y-2 text-xs">
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="font-mono font-bold text-blue-700">public.admission_inquiries</span>
                <p className="text-[11px] text-slate-500 mt-0.5">full_name, phone, email, percentage_gpa, target_course, target_university, source_feature, message, status</p>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="font-mono font-bold text-orange-700">public.unimatch_submissions</span>
                <p className="text-[11px] text-slate-500 mt-0.5">student_name, phone, nationality, board, percentage_gpa, stream, budget, hostel_preference, career_aspirations, matched_universities</p>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="font-mono font-bold text-purple-700">public.feature_logs</span>
                <p className="text-[11px] text-slate-500 mt-0.5">feature_name, action_details, compared_universities, created_at</p>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="font-mono font-bold text-emerald-700">public.universities & public.scholarships</span>
                <p className="text-[11px] text-slate-500 mt-0.5">Accredited university catalogs, TU equivalence recognition, and Embassy grant data</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
