import React, { useState } from 'react';
import { X, Save, Award, Plus, Trash2, Upload, FileText, Globe } from 'lucide-react';
import { Scholarship, ScholarshipType, ScholarshipCoverage, PublishStatus } from '../../../types/index.ts';
import { COUNTRY_FLAG_MAP } from '../../../utils/platformEnhancements.ts';

interface ScholarshipEditModalProps {
  isOpen?: boolean;
  scholarship?: Scholarship | null;
  onClose: () => void;
  onSave: (sch: Scholarship) => void;
  onDelete?: (id: string) => void;
}

const SCHOLARSHIP_TYPES: ScholarshipType[] = [
  'Embassy of India Scheme',
  'Indian Government (ICCR)',
  'University SAARC Merit',
  'Global Government / Embassy Grant',
  'International University Merit',
  'Need-Based / Financial Aid'
];

const COVERAGE_TYPES: ScholarshipCoverage[] = [
  'Full Tuition + Living + Stipend',
  '100% Tuition Waiver',
  '50% Tuition Waiver',
  '25-50% Tuition Waiver',
  'Fixed Grant / Allowance'
];

const COUNTRIES = [
  'India',
  'USA',
  'UK',
  'Australia',
  'Japan',
  'South Korea',
  'Germany',
  'Canada',
  'Nepal',
  'Global'
];

export const ScholarshipEditModal: React.FC<ScholarshipEditModalProps> = ({
  isOpen = true,
  scholarship,
  onClose,
  onSave
}) => {
  const isEditing = !!scholarship;

  const [formData, setFormData] = useState<Scholarship>(() => {
    if (scholarship) {
      return {
        ...scholarship,
        country: scholarship.country || 'India',
        countryFlag: scholarship.countryFlag || COUNTRY_FLAG_MAP[scholarship.country || 'India'] || '🇮🇳',
        publishStatus: scholarship.publishStatus || 'published',
        eligibleNationalities: [...scholarship.eligibleNationalities],
        eligibleCourses: [...scholarship.eligibleCourses],
        eligibilityCriteria: [...scholarship.eligibilityCriteria],
        requiredDocuments: [...scholarship.requiredDocuments]
      };
    }
    return {
      id: `sch-custom-${Date.now()}`,
      title: '',
      provider: '',
      country: 'India',
      countryFlag: '🇮🇳',
      logoUrl: '',
      type: 'University SAARC Merit',
      coverage: '50% Tuition Waiver',
      fundingAmount: '',
      eligibleNationalities: ['Nepali Citizens'],
      eligibleCourses: ['B.Tech', 'BBA', 'BCA', 'MBA'],
      eligibilityCriteria: ['Minimum 65% in NEB +2 or equivalent', 'Valid Nepali Citizenship Certificate'],
      requiredDocuments: [
        'Class 10 / SEE Marksheet & Certificate',
        'Class 12 / NEB Transcript & Character Certificate',
        'Nepali Citizenship Certificate / Passport'
      ],
      applicationOpeningDate: 'February 2026',
      applicationClosingDate: 'July 31, 2026',
      officialLink: 'https://',
      status: 'Open',
      publishStatus: 'published',
      pdfGuideUrl: '',
      pdfGuideFileName: '',
      verifiedDate: new Date().toISOString().split('T')[0],
      description: '',
      isSampleData: false,
      officialSource: 'Official Scholarship Portal'
    };
  });

  const [newCourse, setNewCourse] = useState('');
  const [newCriterion, setNewCriterion] = useState('');
  const [newDoc, setNewDoc] = useState('');
  const [validationError, setValidationError] = useState('');

  React.useEffect(() => {
    setValidationError('');
    if (scholarship) {
      setFormData({
        ...scholarship,
        country: scholarship.country || 'India',
        countryFlag: scholarship.countryFlag || COUNTRY_FLAG_MAP[scholarship.country || 'India'] || '🇮🇳',
        publishStatus: scholarship.publishStatus || 'published',
        eligibleNationalities: [...scholarship.eligibleNationalities],
        eligibleCourses: [...scholarship.eligibleCourses],
        eligibilityCriteria: [...scholarship.eligibilityCriteria],
        requiredDocuments: [...scholarship.requiredDocuments]
      });
    } else {
      setFormData({
        id: `sch-custom-${Date.now()}`,
        title: '',
        provider: '',
        country: 'India',
        countryFlag: '🇮🇳',
        logoUrl: '',
        type: 'University SAARC Merit',
        coverage: '50% Tuition Waiver',
        fundingAmount: '',
        eligibleNationalities: ['Nepali Citizens'],
        eligibleCourses: ['B.Tech', 'BBA', 'BCA', 'MBA'],
        eligibilityCriteria: ['Minimum 65% in NEB +2 or equivalent', 'Valid Nepali Citizenship Certificate'],
        requiredDocuments: [
          'Class 10 / SEE Marksheet & Certificate',
          'Class 12 / NEB Transcript & Character Certificate',
          'Nepali Citizenship Certificate / Passport'
        ],
        applicationOpeningDate: 'February 2026',
        applicationClosingDate: 'July 31, 2026',
        officialLink: 'https://',
        status: 'Open',
        publishStatus: 'published',
        pdfGuideUrl: '',
        pdfGuideFileName: '',
        verifiedDate: new Date().toISOString().split('T')[0],
        description: '',
        isSampleData: false,
        officialSource: 'Official Scholarship Portal'
      });
    }
  }, [scholarship, isOpen]);

  if (!isOpen) return null;

  const handleCountryChange = (newCountry: string) => {
    setFormData({
      ...formData,
      country: newCountry,
      countryFlag: COUNTRY_FLAG_MAP[newCountry] || '🌍'
    });
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFormData(prev => ({ ...prev, logoUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePdfUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFormData(prev => ({
          ...prev,
          pdfGuideUrl: reader.result as string,
          pdfGuideFileName: file.name
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent, overridePublishStatus?: PublishStatus) => {
    e.preventDefault();
    setValidationError('');
    if (!formData.title.trim() || !formData.provider.trim()) {
      setValidationError('Please enter both Scholarship Title and Provider.');
      return;
    }
    const finalRecord: Scholarship = {
      ...formData,
      publishStatus: overridePublishStatus || formData.publishStatus || 'published',
      verifiedDate: new Date().toISOString().split('T')[0]
    };
    onSave(finalRecord);
    onClose();
  };

  const addItem = (
    field: 'eligibleCourses' | 'eligibilityCriteria' | 'requiredDocuments',
    val: string,
    setter: (v: string) => void
  ) => {
    if (!val.trim()) return;
    setFormData({
      ...formData,
      [field]: [...formData[field], val.trim()]
    });
    setter('');
  };

  const removeItem = (
    field: 'eligibleCourses' | 'eligibilityCriteria' | 'requiredDocuments',
    idx: number
  ) => {
    setFormData({
      ...formData,
      [field]: formData[field].filter((_, i) => i !== idx)
    });
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-slate-900/70 backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative bg-white rounded-2xl max-w-3xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden border border-slate-200 my-4"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="relative z-20 bg-[#0F172A] text-white px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Award className="w-5 h-5 text-orange-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold truncate">
                {isEditing ? `Edit Scholarship: ${scholarship.title}` : 'Add New Scholarship Scheme'}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                Manage status, eligibility, required documents, PDF brochure, and public visibility.
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="scholarship-modal-close-btn"
            aria-label="Close scholarship modal"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onClose();
            }}
            className="relative z-50 w-9 h-9 rounded-xl bg-white/10 hover:bg-rose-600 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5 pointer-events-none" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={e => handleSubmit(e)} className="p-6 overflow-y-auto space-y-5 flex-1">
          {validationError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {validationError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">Scholarship Title *</label>
              <input
                type="text"
                required
                value={formData.title}
                onChange={e => setFormData({ ...formData, title: e.target.value })}
                placeholder="e.g., COMPEX Scholarship Scheme 2026"
                className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Destination Country</label>
              <div className="flex items-center gap-2">
                <select
                  value={formData.country || 'India'}
                  onChange={e => handleCountryChange(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs bg-white font-semibold"
                >
                  {COUNTRIES.map(c => (
                    <option key={c} value={c}>
                      {COUNTRY_FLAG_MAP[c] || '🌍'} {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Provider / Authority *</label>
              <input
                type="text"
                required
                value={formData.provider}
                onChange={e => setFormData({ ...formData, provider: e.target.value })}
                placeholder="e.g., Embassy of India, Kathmandu"
                className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Scholarship Category</label>
              <select
                value={formData.type}
                onChange={e => setFormData({ ...formData, type: e.target.value as ScholarshipType })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs bg-white"
              >
                {SCHOLARSHIP_TYPES.map(t => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Coverage Level</label>
              <select
                value={formData.coverage}
                onChange={e => setFormData({ ...formData, coverage: e.target.value as ScholarshipCoverage })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs bg-white"
              >
                {COVERAGE_TYPES.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">Funding Amount / Benefits Details *</label>
              <input
                type="text"
                required
                value={formData.fundingAmount}
                onChange={e => setFormData({ ...formData, fundingAmount: e.target.value })}
                placeholder="e.g., 100% Tuition + Hostel + Monthly Stipend"
                className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Application Status</label>
              <select
                value={formData.status}
                onChange={e => setFormData({ ...formData, status: e.target.value as any })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs bg-white font-semibold"
              >
                <option value="Open">Open</option>
                <option value="Closing Soon">Closing Soon</option>
                <option value="Upcoming">Upcoming</option>
                <option value="Closed">Closed</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Application Opening</label>
              <input
                type="text"
                value={formData.applicationOpeningDate}
                onChange={e => setFormData({ ...formData, applicationOpeningDate: e.target.value })}
                placeholder="e.g., March 2026"
                className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Application Deadline *</label>
              <input
                type="text"
                required
                value={formData.applicationClosingDate}
                onChange={e => setFormData({ ...formData, applicationClosingDate: e.target.value })}
                placeholder="e.g., June 30, 2026"
                className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">CMS Visibility Status</label>
              <select
                value={formData.publishStatus || 'published'}
                onChange={e => setFormData({ ...formData, publishStatus: e.target.value as PublishStatus })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs bg-white font-bold"
              >
                <option value="published">Published (Live on Website)</option>
                <option value="draft">Draft (Hidden from Public)</option>
                <option value="archived">Archived (Expired / Hidden)</option>
              </select>
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-bold text-slate-700 mb-1">Official Application Portal URL *</label>
              <div className="relative">
                <Globe className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="url"
                  required
                  value={formData.officialLink}
                  onChange={e => setFormData({ ...formData, officialLink: e.target.value })}
                  className="w-full pl-9 pr-3.5 py-2 border border-slate-300 rounded-xl text-xs"
                />
              </div>
            </div>
          </div>

          {/* Institutional Logo & PDF Guide Upload Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Institution / Embassy Logo (URL or Upload)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={formData.logoUrl || ''}
                  onChange={e => setFormData({ ...formData, logoUrl: e.target.value })}
                  placeholder="https://... or upload image"
                  className="flex-1 px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                />
                <label className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload</span>
                  <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                </label>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Scholarship Guide / Brochure PDF (URL or Upload)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={formData.pdfGuideFileName || formData.pdfGuideUrl || ''}
                  onChange={e => setFormData({ ...formData, pdfGuideUrl: e.target.value, pdfGuideFileName: e.target.value })}
                  placeholder="Upload PDF brochure or paste URL"
                  className="flex-1 px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
                />
                <label className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-orange-600 hover:bg-orange-700 text-white rounded-lg text-xs font-semibold cursor-pointer shrink-0">
                  <FileText className="w-3.5 h-3.5" />
                  <span>PDF</span>
                  <input type="file" accept=".pdf,application/pdf" onChange={handlePdfUpload} className="hidden" />
                </label>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Scholarship Summary & Benefits *</label>
            <textarea
              rows={3}
              required
              value={formData.description}
              onChange={e => setFormData({ ...formData, description: e.target.value })}
              placeholder="Explain what this scholarship covers and how Nepali students benefit..."
              className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-xs"
            />
          </div>

          {/* Eligible Courses */}
          <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2">
            <label className="block text-xs font-bold text-slate-700">Eligible Courses</label>
            <div className="flex flex-wrap gap-1.5">
              {formData.eligibleCourses.map((c, idx) => (
                <span key={idx} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700">
                  {c}
                  <button type="button" onClick={() => removeItem('eligibleCourses', idx)} className="text-slate-400 hover:text-red-500">
                    <Trash2 className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newCourse}
                onChange={e => setNewCourse(e.target.value)}
                placeholder="Add eligible course (e.g., B.Pharm, B.Sc Nursing)"
                className="flex-1 px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
              />
              <button
                type="button"
                onClick={() => addItem('eligibleCourses', newCourse, setNewCourse)}
                className="px-3 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-bold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
          </div>

          {/* Eligibility Criteria */}
          <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2">
            <label className="block text-xs font-bold text-slate-700">Eligibility Criteria</label>
            <div className="space-y-1">
              {formData.eligibilityCriteria.map((c, idx) => (
                <div key={idx} className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-700">
                  <span>• {c}</span>
                  <button type="button" onClick={() => removeItem('eligibilityCriteria', idx)} className="text-slate-400 hover:text-red-500">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newCriterion}
                onChange={e => setNewCriterion(e.target.value)}
                placeholder="Add eligibility rule..."
                className="flex-1 px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
              />
              <button
                type="button"
                onClick={() => addItem('eligibilityCriteria', newCriterion, setNewCriterion)}
                className="px-3 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-bold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
          </div>

          {/* Required Documents */}
          <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2">
            <label className="block text-xs font-bold text-slate-700">Required Documents Checklist</label>
            <div className="space-y-1">
              {formData.requiredDocuments.map((d, idx) => (
                <div key={idx} className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-700">
                  <span>• {d}</span>
                  <button type="button" onClick={() => removeItem('requiredDocuments', idx)} className="text-slate-400 hover:text-red-500">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newDoc}
                onChange={e => setNewDoc(e.target.value)}
                placeholder="Add required document (e.g., NEB Migration Certificate)..."
                className="flex-1 px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
              />
              <button
                type="button"
                onClick={() => addItem('requiredDocuments', newDoc, setNewDoc)}
                className="px-3 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-bold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
          </div>
        </form>

        {/* Footer */}
        <div className="bg-slate-50 px-6 py-3.5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            data-testid="scholarship-modal-cancel-btn"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onClose();
            }}
            className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-100 cursor-pointer"
          >
            Cancel
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={e => handleSubmit(e, 'draft')}
              className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold cursor-pointer"
            >
              Save as Draft
            </button>
            <button
              type="button"
              data-testid="scholarship-modal-save-btn"
              onClick={e => handleSubmit(e, 'published')}
              className="px-5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{isEditing ? 'Save & Publish' : 'Create & Publish'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
