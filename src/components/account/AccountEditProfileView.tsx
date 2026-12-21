import React, { useState, useRef, useEffect } from 'react';
import {
  ArrowLeft,
  Camera,
  Loader2,
  Save,
  Trash2,
  AlertCircle
} from 'lucide-react';
import type { UserAccount } from '../../types/index.ts';
import { validateStudentProfileFields } from '../../utils/authValidation.ts';
import {
  sanitizeNepalPhoneInput,
  getNepalPhoneMaxLength,
  validateNepalPhone
} from '../../utils/phoneValidation.ts';
import { getAvatarMonogram, resolveUploadedAvatarUrl } from './avatarMonogram.ts';

const QUALIFICATION_OPTIONS = [
  'NEB +2 Science (PCM / PCB)',
  'NEB +2 Management / Commerce',
  'NEB +2 Humanities / Law',
  'A-Levels / CBSE / IB (10+2)',
  'Diploma / CTEVT (3 Years)',
  'Bachelor Graduate (For PG / MBA / MCA)'
];

const STREAM_OPTIONS = [
  'Science (PCM - Physics, Chem, Math)',
  'Science (PCB - Biology / Medical)',
  'Management / Commerce',
  'Humanities / Arts / Law',
  'Computer / IT / Diploma'
];

const COURSE_INTEREST_OPTIONS = [
  'B.Tech Computer Science & Engineering (AI/ML)',
  'B.Tech Civil / Mechanical / Electrical',
  'BBA (Bachelor of Business Administration)',
  'BCA (Bachelor of Computer Applications)',
  'MBBS / BDS (Medical)',
  'B.Sc Nursing / B.Pharm / Allied Health',
  'MBA / PGDM / MCA (Postgraduate)',
  'B.Sc Agriculture / Hotel Management (BHM)'
];

interface AccountEditProfileViewProps {
  currentUser: UserAccount;
  isUploadingAvatar: boolean;
  isSavingProfile: boolean;
  onBack: () => void;
  onAvatarFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveAvatar?: () => void;
  onSaveProfile: (updates: {
    name: string;
    phone: string;
    city: string;
    qualification: string;
    stream: string;
    courseInterest: string;
    marksPercentage?: number;
  }) => Promise<void>;
}

export const AccountEditProfileView: React.FC<AccountEditProfileViewProps> = ({
  currentUser,
  isUploadingAvatar,
  isSavingProfile,
  onBack,
  onAvatarFileChange,
  onRemoveAvatar,
  onSaveProfile
}) => {
  const avatarFileInputRef = useRef<HTMLInputElement | null>(null);

  const [nameInput, setNameInput] = useState(currentUser.name || '');
  const [phoneInput, setPhoneInput] = useState(currentUser.phone || '');
  const [cityInput, setCityInput] = useState(currentUser.address || currentUser.cityInNepal || '');
  const [eduInput, setEduInput] = useState(currentUser.qualification || currentUser.currentEducation || '');
  const [streamInput, setStreamInput] = useState(
    currentUser.preferredStream || currentUser.savedMatchProfile?.stream || ''
  );
  const [courseInput, setCourseInput] = useState(
    currentUser.courseInterest || currentUser.savedMatchProfile?.preferredDegree || ''
  );
  const [percentageInput, setPercentageInput] = useState(
    typeof currentUser.marksPercentage === 'number'
      ? String(currentUser.marksPercentage)
      : typeof currentUser.savedMatchProfile?.percentage === 'number'
      ? String(currentUser.savedMatchProfile.percentage)
      : ''
  );
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    setNameInput(currentUser.name || '');
    setPhoneInput(currentUser.phone || '');
    setCityInput(currentUser.address || currentUser.cityInNepal || '');
    setEduInput(currentUser.qualification || currentUser.currentEducation || '');
    setStreamInput(currentUser.preferredStream || currentUser.savedMatchProfile?.stream || '');
    setCourseInput(currentUser.courseInterest || currentUser.savedMatchProfile?.preferredDegree || '');
    setPercentageInput(
      typeof currentUser.marksPercentage === 'number'
        ? String(currentUser.marksPercentage)
        : typeof currentUser.savedMatchProfile?.percentage === 'number'
        ? String(currentUser.savedMatchProfile.percentage)
        : ''
    );
  }, [currentUser]);

  const uploadedAvatarUrl = resolveUploadedAvatarUrl(currentUser.avatar);
  const monogramLetter = getAvatarMonogram(nameInput || currentUser.name);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const validation = validateStudentProfileFields({
      fullName: nameInput,
      city: cityInput,
      qualification: eduInput,
      targetCourse: courseInput
    });
    if (!validation.isValid) {
      setErrorMsg(validation.errorMessage || 'Please complete all required fields.');
      return;
    }

    const phoneCheck = validateNepalPhone(phoneInput);
    if (!phoneCheck.valid) {
      setErrorMsg(phoneCheck.error!);
      return;
    }

    let parsedPct: number | undefined;
    if (percentageInput.trim()) {
      const num = Number(percentageInput.trim());
      if (Number.isNaN(num) || num < 0 || num > 100) {
        setErrorMsg('Please enter an academic percentage between 0 and 100.');
        return;
      }
      parsedPct = Math.round(num * 100) / 100;
    }

    await onSaveProfile({
      name: nameInput.trim(),
      phone: phoneCheck.normalized,
      city: cityInput.trim(),
      qualification: eduInput.trim(),
      stream: streamInput.trim(),
      courseInterest: courseInput.trim(),
      marksPercentage: parsedPct
    });
  };

  const inputBaseClass =
    'w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 transition-colors';

  return (
    <div data-testid="account-edit-profile-screen" className="space-y-2.5 sm:space-y-3 animate-fadeIn">
      {/* Compact Header Bar */}
      <div className="bg-white border border-slate-200/90 rounded-xl px-3.5 py-2 sm:py-2.5 flex items-center justify-between gap-2 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            data-testid="account-subpage-back-btn"
            onClick={onBack}
            aria-label="Back to Account"
            className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>
          <h1 className="text-sm font-semibold text-slate-900 tracking-tight truncate">
            Edit Profile
          </h1>
        </div>
      </div>

      {/* Native, Clutter-Free Form Surface */}
      <form
        onSubmit={handleSubmit}
        data-testid="account-edit-profile-form"
        className="bg-white border border-slate-200/90 rounded-xl p-3.5 sm:p-5 space-y-3 sm:space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
      >
        {errorMsg && (
          <div
            role="alert"
            data-testid="edit-profile-error"
            className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2"
          >
            <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Single-Letter Monogram & Optional Photo Upload/Remove */}
        <div className="flex items-center justify-between gap-3 pb-2.5 sm:pb-3.5 border-b border-slate-200/80">
          <div className="flex items-center gap-3 min-w-0">
            <input
              ref={avatarFileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              data-testid="edit-profile-avatar-input"
              onChange={onAvatarFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => avatarFileInputRef.current?.click()}
              disabled={isUploadingAvatar}
              aria-label="Upload profile photo"
              className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-slate-900 text-white flex items-center justify-center text-base font-semibold relative overflow-hidden shrink-0 cursor-pointer group border border-slate-200"
            >
              {uploadedAvatarUrl ? (
                <img
                  src={uploadedAvatarUrl}
                  alt={currentUser.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span data-testid="edit-profile-avatar-monogram">{monogramLetter}</span>
              )}
              <div className="absolute inset-0 bg-slate-900/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                {isUploadingAvatar ? (
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                ) : (
                  <Camera className="w-4 h-4 text-white" />
                )}
              </div>
            </button>

            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 truncate">
                {nameInput || currentUser.name}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Optional JPG, PNG, or WebP photo
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => avatarFileInputRef.current?.click()}
              disabled={isUploadingAvatar}
              className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {isUploadingAvatar ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Camera className="w-3.5 h-3.5 text-slate-500" />
              )}
              <span>{uploadedAvatarUrl ? 'Change' : 'Upload Photo'}</span>
            </button>

            {uploadedAvatarUrl && onRemoveAvatar && (
              <button
                type="button"
                data-testid="edit-profile-remove-avatar-btn"
                onClick={onRemoveAvatar}
                disabled={isUploadingAvatar}
                aria-label="Remove profile photo"
                className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-red-50 hover:text-red-600 hover:border-red-200 text-slate-600 text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove</span>
              </button>
            )}
          </div>
        </div>

        {/* Essential Fields Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3.5">
          <div>
            <label
              htmlFor="edit-profile-name"
              className="block text-[11px] font-medium text-slate-600 mb-1"
            >
              Full Name *
            </label>
            <input
              id="edit-profile-name"
              type="text"
              required
              data-testid="account-input-name"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="e.g., Aayush Adhikari"
              className={inputBaseClass}
            />
          </div>

          <div>
            <label
              htmlFor="edit-profile-city"
              className="block text-[11px] font-medium text-slate-600 mb-1"
            >
              City in Nepal *
            </label>
            <input
              id="edit-profile-city"
              type="text"
              required
              data-testid="account-input-city"
              value={cityInput}
              onChange={(e) => setCityInput(e.target.value)}
              placeholder="e.g., Kathmandu"
              className={inputBaseClass}
            />
          </div>

          <div>
            <label
              htmlFor="edit-profile-phone"
              className="block text-[11px] font-medium text-slate-600 mb-1"
            >
              WhatsApp / Phone *
            </label>
            <input
              id="edit-profile-phone"
              type="tel"
              inputMode="tel"
              data-testid="account-input-phone"
              maxLength={getNepalPhoneMaxLength(phoneInput)}
              value={phoneInput}
              onChange={(e) => setPhoneInput(sanitizeNepalPhoneInput(e.target.value))}
              placeholder="98XXXXXXXX or +97798XXXXXXXX"
              className={inputBaseClass}
            />
          </div>

          <div>
            <label
              htmlFor="edit-profile-percentage"
              className="block text-[11px] font-medium text-slate-600 mb-1"
            >
              Academic Percentage
            </label>
            <div className="relative">
              <input
                id="edit-profile-percentage"
                type="text"
                inputMode="decimal"
                data-testid="account-input-percentage"
                value={percentageInput}
                onChange={(e) => {
                  const cleaned = e.target.value.replace(/[^0-9.]/g, '');
                  setPercentageInput(cleaned);
                }}
                placeholder="e.g., 82.5"
                className={`${inputBaseClass} pr-8 tabular-nums`}
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-400 pointer-events-none">
                %
              </span>
            </div>
          </div>

          <div>
            <label
              htmlFor="edit-profile-qualification"
              className="block text-[11px] font-medium text-slate-600 mb-1"
            >
              Qualification *
            </label>
            <select
              id="edit-profile-qualification"
              required
              data-testid="account-input-qualification"
              value={QUALIFICATION_OPTIONS.includes(eduInput) ? eduInput : eduInput ? '__custom__' : ''}
              onChange={(e) => {
                if (e.target.value !== '__custom__') setEduInput(e.target.value);
              }}
              className={`${inputBaseClass} cursor-pointer ${!eduInput ? 'text-slate-400' : ''}`}
            >
              <option value="" disabled>
                Select qualification...
              </option>
              {!QUALIFICATION_OPTIONS.includes(eduInput) && eduInput && (
                <option value="__custom__" className="text-slate-900">
                  {eduInput}
                </option>
              )}
              {QUALIFICATION_OPTIONS.map((q) => (
                <option key={q} value={q} className="text-slate-900">
                  {q}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="edit-profile-stream"
              className="block text-[11px] font-medium text-slate-600 mb-1"
            >
              Academic Stream
            </label>
            <select
              id="edit-profile-stream"
              data-testid="account-input-stream"
              value={STREAM_OPTIONS.includes(streamInput) ? streamInput : streamInput ? '__custom__' : ''}
              onChange={(e) => {
                if (e.target.value !== '__custom__') setStreamInput(e.target.value);
              }}
              className={`${inputBaseClass} cursor-pointer ${!streamInput ? 'text-slate-400' : ''}`}
            >
              <option value="">Select stream...</option>
              {!STREAM_OPTIONS.includes(streamInput) && streamInput && (
                <option value="__custom__" className="text-slate-900">
                  {streamInput}
                </option>
              )}
              {STREAM_OPTIONS.map((s) => (
                <option key={s} value={s} className="text-slate-900">
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="edit-profile-course"
              className="block text-[11px] font-medium text-slate-600 mb-1"
            >
              Target Course *
            </label>
            <select
              id="edit-profile-course"
              required
              data-testid="account-input-course"
              value={COURSE_INTEREST_OPTIONS.includes(courseInput) ? courseInput : courseInput ? '__custom__' : ''}
              onChange={(e) => {
                if (e.target.value !== '__custom__') setCourseInput(e.target.value);
              }}
              className={`${inputBaseClass} cursor-pointer ${!courseInput ? 'text-slate-400' : ''}`}
            >
              <option value="" disabled>
                Select target course...
              </option>
              {!COURSE_INTEREST_OPTIONS.includes(courseInput) && courseInput && (
                <option value="__custom__" className="text-slate-900">
                  {courseInput}
                </option>
              )}
              {COURSE_INTEREST_OPTIONS.map((c) => (
                <option key={c} value={c} className="text-slate-900">
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Clean Action Row */}
        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200/80">
          <button
            type="button"
            onClick={onBack}
            className="h-9 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            type="submit"
            data-testid="account-save-profile-btn"
            disabled={isSavingProfile}
            className="h-9 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer active:scale-[0.98] disabled:opacity-50 whitespace-nowrap"
          >
            {isSavingProfile ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>{isSavingProfile ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
