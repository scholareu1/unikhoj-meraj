import React, { useState, useEffect } from 'react';
import { X, Building, Save, Upload, Plus, Trash2, Globe2 } from 'lucide-react';
import { University, UniversityType, PublishStatus } from '../../../types/index.ts';
import {
  COUNTRY_CATALOG,
  SupportedCountryCode,
  getCountryByCode,
  formatUsdAmount,
  resolveUniversityCountryCode
} from '../../../utils/countryCatalog.ts';

interface UniversityEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  university?: University | null;
  defaultCountryCode?: SupportedCountryCode;
  onSave: (uni: University) => void;
  onDelete?: (id: string) => void;
}

export const UniversityEditModal: React.FC<UniversityEditModalProps> = ({
  isOpen,
  onClose,
  university,
  defaultCountryCode = 'IN',
  onSave
}) => {
  const isEditing = !!university;

  const [countryCode, setCountryCode] = useState<SupportedCountryCode>(defaultCountryCode);

  const [name, setName] = useState('');
  const [shortName, setShortName] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [type, setType] = useState<UniversityType>('Private University');
  const [naacGrade, setNaacGrade] = useState<'A++' | 'A+' | 'A' | 'B++' | 'Unaccredited'>('A+');
  const [nirfRanking, setNirfRanking] = useState('');
  const [minAnnualTuition, setMinAnnualTuition] = useState(140000);
  const [yearlyFeeMin, setYearlyFeeMin] = useState<number>(25000);
  const [yearlyFeeMax, setYearlyFeeMax] = useState<number>(45000);
  const [yearlyFeeDisplay, setYearlyFeeDisplay] = useState('');
  const [intakeMonths, setIntakeMonths] = useState('Sep & Jan');
  const [nepaliStudents, setNepaliStudents] = useState(300);
  const [officialWebsite, setOfficialWebsite] = useState('https://');
  const [logoUrl, setLogoUrl] = useState('');
  const [bannerUrl, setBannerUrl] = useState('');
  const [overview, setOverview] = useState('');
  const [hostelNonAc, setHostelNonAc] = useState(85000);
  const [hostelAc, setHostelAc] = useState(110000);
  const [messDetails, setMessDetails] = useState('');
  const [deadlineDate, setDeadlineDate] = useState('2027-2028 Intake Open');
  const [facilities, setFacilities] = useState<string[]>([]);
  const [newFacility, setNewFacility] = useState('');
  const [publishStatus, setPublishStatus] = useState<PublishStatus>('published');
  const [isFeatured, setIsFeatured] = useState(false);
  const [equivalenceSupport, setEquivalenceSupport] = useState(true);
  const [borderPickup, setBorderPickup] = useState(true);
  const [validationError, setValidationError] = useState('');

  const countryMeta = getCountryByCode(countryCode);
  const isIndia = countryMeta.isIndia;

  useEffect(() => {
    setValidationError('');
    if (university) {
      const resolvedCc = resolveUniversityCountryCode(university);
      const resolvedMeta = getCountryByCode(resolvedCc);
      setCountryCode(resolvedCc);
      setName(university.name);
      setShortName(university.shortName);
      setCity(university.city);
      setState(university.state);
      setType(university.type);
      setNaacGrade(university.naacGrade);
      setNirfRanking(
        university.rankingValue !== undefined && university.rankingValue !== null && String(university.rankingValue).trim()
          ? String(university.rankingValue)
          : university.nirfRanking
            ? String(university.nirfRanking)
            : ''
      );
      const minCourseFee =
        university.courses && university.courses.length > 0
          ? Math.min(...university.courses.map(c => c.annualTuitionINR))
          : 140000;
      setMinAnnualTuition(minCourseFee);
      setYearlyFeeMin(university.yearlyFeeMin || 25000);
      setYearlyFeeMax(university.yearlyFeeMax || university.yearlyFeeMin || 45000);
      setYearlyFeeDisplay(university.yearlyFeeDisplay || '');
      setIntakeMonths(university.intakeMonths || resolvedMeta.intakeText);
      setNepaliStudents(university.nepalSupport?.nepaliStudentCount || (resolvedMeta.isIndia ? 300 : 120));
      setOfficialWebsite(university.officialWebsite);
      setLogoUrl(university.logoUrl);
      setBannerUrl(university.bannerUrl);
      setOverview(university.overview || '');
      setHostelNonAc(university.hostelFeesAnnualINR?.nonAc || 85000);
      setHostelAc(university.hostelFeesAnnualINR?.ac || 110000);
      setMessDetails(
        university.messDetails ||
          (resolvedMeta.isIndia
            ? 'North Indian, South Indian & dedicated Nepali food options available.'
            : 'On-campus dining halls & international student meal plans available.')
      );
      setDeadlineDate(university.admissionDeadlines?.session || `${resolvedMeta.intakeText} Open`);
      setFacilities(
        university.facilities?.length
          ? [...university.facilities]
          : ['Wi-Fi Campus', 'Hostel', 'Sports Complex', 'Library', 'Medical Center']
      );
      setPublishStatus(university.publishStatus || 'published');
      setIsFeatured(Boolean(university.isFeatured));
      setEquivalenceSupport(university.nepalSupport?.equivalenceSupport ?? resolvedMeta.isIndia);
      setBorderPickup(university.nepalSupport?.borderPickupAvailable ?? resolvedMeta.isIndia);
    } else {
      const targetMeta = getCountryByCode(defaultCountryCode);
      setCountryCode(targetMeta.code);
      setName('');
      setShortName('');
      setCity(targetMeta.isIndia ? 'Mohali' : '');
      setState(targetMeta.isIndia ? 'Punjab' : '');
      setType(targetMeta.isIndia ? 'Private University' : 'Central / Government');
      setNaacGrade(targetMeta.isIndia ? 'A++' : 'Unaccredited');
      setNirfRanking(targetMeta.isIndia ? '28' : '');
      setMinAnnualTuition(135000);
      setYearlyFeeMin(28000);
      setYearlyFeeMax(42000);
      setYearlyFeeDisplay('');
      setIntakeMonths(targetMeta.intakeText);
      setNepaliStudents(targetMeta.isIndia ? 400 : 80);
      setOfficialWebsite('https://');
      setLogoUrl('https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=120&auto=format&fit=crop&q=80');
      setBannerUrl('https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1200&auto=format&fit=crop&q=80');
      setOverview('');
      setHostelNonAc(85000);
      setHostelAc(110000);
      setMessDetails(
        targetMeta.isIndia
          ? 'North Indian, South Indian & dedicated Nepali food options available.'
          : 'On-campus dining halls, student residences & international support.'
      );
      setDeadlineDate(targetMeta.isIndia ? '2027-2028 Intake Open' : targetMeta.intakeText);
      setFacilities(['Wi-Fi Campus', 'Student Residences', 'Sports Complex', 'Library', 'International Office']);
      setPublishStatus('published');
      setIsFeatured(false);
      setEquivalenceSupport(targetMeta.isIndia);
      setBorderPickup(targetMeta.isIndia);
    }
  }, [university, isOpen, defaultCountryCode]);

  if (!isOpen) return null;

  const handleImageFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'logo' | 'banner'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        if (target === 'logo') setLogoUrl(reader.result);
        else setBannerUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent, overridePublishStatus?: PublishStatus) => {
    e.preventDefault();
    setValidationError('');
    if (!name.trim() || !city.trim()) {
      setValidationError('Please enter both University Name and City.');
      return;
    }

    const sName =
      shortName.trim() ||
      name
        .split(' ')
        .map(w => w[0])
        .join('')
        .slice(0, 4)
        .toUpperCase();
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

    const computedFeeMin = isIndia ? undefined : Math.max(0, Number(yearlyFeeMin) || 0);
    const computedFeeMax = isIndia
      ? undefined
      : Math.max(computedFeeMin || 0, Number(yearlyFeeMax) || 0);
    const computedFeeDisplay = isIndia
      ? undefined
      : yearlyFeeDisplay.trim() ||
        (computedFeeMin && computedFeeMax && computedFeeMax > computedFeeMin
          ? `${formatUsdAmount(computedFeeMin)} - ${formatUsdAmount(computedFeeMax)} / yr`
          : computedFeeMin
            ? `${formatUsdAmount(computedFeeMin)} / yr`
            : 'Fee on Request');
    const cleanRankStr = nirfRanking.trim();
    const numericRank = cleanRankStr && /^\d+$/.test(cleanRankStr) ? Number(cleanRankStr) : cleanRankStr || undefined;

    const updatedCourses =
      university?.courses && university.courses.length > 0
        ? university.courses.map((c, idx) =>
            idx === 0
              ? {
                  ...c,
                  annualTuitionINR: isIndia ? minAnnualTuition : c.annualTuitionINR,
                  annualTuitionUSD: !isIndia ? computedFeeMin : c.annualTuitionUSD
                }
              : c
          )
        : [
            {
              id: `course-${Date.now()}-1`,
              name: isIndia ? 'B.Tech Computer Science & Engineering' : 'B.Sc / M.Sc Computer Science & AI',
              degree: 'Bachelor',
              stream: 'Engineering & Tech',
              duration: isIndia ? '4 Years' : '3 - 4 Years',
              annualTuitionINR: isIndia ? minAnnualTuition : 0,
              annualTuitionUSD: !isIndia ? computedFeeMin : undefined,
              eligibility: isIndia ? 'Class 12 / NEB 60% with PCM' : 'NEB +2 / High School Diploma + IELTS/TOEFL',
              minPercentageNEB: 60,
              scholarshipUpTo: isIndia ? 'Up to 50% SAARC Waiver' : 'Merit Scholarships Available'
            },
            {
              id: `course-${Date.now()}-2`,
              name: 'Bachelor of Business Administration (BBA)',
              degree: 'Bachelor',
              stream: 'Management',
              duration: '3 Years',
              annualTuitionINR: isIndia ? Math.round(minAnnualTuition * 0.85) : 0,
              annualTuitionUSD: !isIndia && computedFeeMin ? Math.round(computedFeeMin * 0.9) : undefined,
              eligibility: isIndia ? 'Class 12 / NEB 50% Any Stream' : 'NEB +2 / High School Diploma + English Proficiency',
              minPercentageNEB: 50,
              scholarshipUpTo: isIndia ? 'Up to 30% SAARC Waiver' : 'International Merit Awards'
            }
          ];

    const payload: University = {
      id: university?.id || `${isIndia ? 'uni' : `intl-${countryMeta.code.toLowerCase()}`}-${Date.now()}`,
      name: name.trim(),
      shortName: sName,
      slug,
      city: city.trim(),
      state: state.trim() || countryMeta.name,
      country: countryMeta.name,
      countryCode: countryMeta.code,
      countryName: countryMeta.name,
      rankingType: countryMeta.rankingType,
      rankingValue: numericRank,
      currency: countryMeta.currency,
      yearlyFeeMin: computedFeeMin,
      yearlyFeeMax: computedFeeMax,
      yearlyFeeDisplay: computedFeeDisplay,
      tuitionFeeText: computedFeeDisplay || university?.tuitionFeeText,
      intakeMonths: intakeMonths.trim() || countryMeta.intakeText,
      established: university?.established || 2012,
      type,
      nirfRanking: numericRank,
      naacGrade: isIndia ? naacGrade : 'Unaccredited',
      logoUrl:
        logoUrl.trim() ||
        'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=120&auto=format&fit=crop&q=80',
      bannerUrl:
        bannerUrl.trim() ||
        'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1200&auto=format&fit=crop&q=80',
      campusSize: university?.campusSize || (isIndia ? '150 Acres' : 'Urban Campus'),
      officialWebsite: officialWebsite.trim(),
      verifiedStatus: true,
      verifiedDate: new Date().toISOString().split('T')[0],
      overview:
        overview.trim() ||
        (isIndia
          ? `${name.trim()} is an accredited institution welcoming Nepali scholars with SAARC tuition waivers.`
          : `${name.trim()} is a globally recognized institution in ${countryMeta.fullName} welcoming international students from Nepal.`),
      hostelFeesAnnualINR: {
        nonAc: isIndia ? Number(hostelNonAc) || 85000 : 0,
        ac: isIndia ? Number(hostelAc) || 110000 : 0
      },
      messDetails:
        messDetails.trim() ||
        (isIndia
          ? 'North Indian, South Indian & dedicated Nepali food options available.'
          : 'On-campus dining halls & international student meal plans available.'),
      facilities,
      placementStats: university?.placementStats || {
        averagePackageLPA: isIndia ? 7.5 : 0,
        highestPackageLPA: isIndia ? 54.75 : 0,
        topRecruiters: isIndia ? ['Amazon', 'Microsoft', 'Cognizant', 'Wipro'] : ['Google', 'Microsoft', 'Deloitte', 'Amazon'],
        placementRatePercent: 92
      },
      courses: updatedCourses,
      scholarshipsAvailable: university?.scholarshipsAvailable || (
        isIndia
          ? ['SAARC Merit Scholarship (20-50%)', 'COMPEX Scheme Compatible']
          : ['International Merit Scholarship', 'Graduate Assistantships']
      ),
      admissionDeadlines: {
        session: deadlineDate.trim() || (isIndia ? '2027-2028 Intake Open' : countryMeta.intakeText),
        deadlineDate: '',
        isOngoing: true
      },
      nepalSupport: {
        internationalDesk: true,
        nepaliStudentCount: Number(nepaliStudents) || (isIndia ? 300 : 80),
        nepaliAssociation: `${name.trim()} Nepali Students Welfare Society`,
        equivalenceSupport,
        borderPickupAvailable: borderPickup
      },
      isSampleData: false,
      dataSource: isIndia ? 'UniKhoj Verified Database' : 'UniKhoj Global Destinations Catalog (2027)',
      publishStatus: overridePublishStatus || publishStatus,
      isFeatured,
      featuredPriority: isFeatured ? (university?.featuredPriority ?? 1) : undefined,
      featuredAt: isFeatured ? (university?.featuredAt || new Date().toISOString()) : undefined
    };

    onSave(payload);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-fadeIn">
      <div
        className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-900 text-white">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-orange-500/20 text-orange-400 flex items-center justify-center font-bold">
              <Building className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-extrabold leading-tight">
                {isEditing ? `Edit University: ${university.shortName}` : 'Add New University'}
              </h2>
              <p className="text-[11px] text-slate-400 font-medium">
                Manage campus profile, fees, hostel details, facilities & public visibility
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={e => handleSubmit(e)} className="p-5 overflow-y-auto space-y-4 text-xs flex-1">
          {validationError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
              {validationError}
            </div>
          )}

          {/* Destination Country Selector */}
          <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200/80 grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
            <div>
              <label className="flex items-center gap-1.5 font-bold text-slate-800 mb-1">
                <Globe2 className="w-3.5 h-3.5 text-blue-600" />
                <span>Destination Country *</span>
              </label>
              <select
                data-testid="uni-edit-country-select"
                value={countryCode}
                onChange={e => {
                  const nextCc = e.target.value as SupportedCountryCode;
                  const nextMeta = getCountryByCode(nextCc);
                  setCountryCode(nextCc);
                  setIntakeMonths(nextMeta.intakeText);
                  if (!isEditing) {
                    setDeadlineDate(nextMeta.isIndia ? '2027-2028 Intake Open' : nextMeta.intakeText);
                  }
                }}
                className="w-full px-3 py-2 rounded-lg border border-blue-300 bg-white font-bold text-slate-900"
              >
                {COUNTRY_CATALOG.map(c => (
                  <option key={c.code} value={c.code}>
                    {c.fullName} ({c.code}) — {c.currency} / {c.rankingType}
                  </option>
                ))}
              </select>
            </div>
            <div className="text-[11px] text-slate-600 space-y-0.5 sm:pt-4">
              <div className="font-bold text-slate-800">
                Active Schema: <span className="text-blue-700">{countryMeta.currency} ({countryMeta.currencySymbol})</span> · <span className="text-amber-700">{countryMeta.rankingType} Ranking</span>
              </div>
              <div>
                {isIndia
                  ? 'Uses Indian NIRF ranking, NAAC grade, and INR annual tuition.'
                  : `Uses QS World Ranking, USD yearly tuition, and ${countryMeta.name} directory isolation.`}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">University Full Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder={isIndia ? 'e.g., Chandigarh University' : 'e.g., Massachusetts Institute of Technology'}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-orange-500 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Short Name / Code</label>
              <input
                type="text"
                value={shortName}
                onChange={e => setShortName(e.target.value)}
                placeholder={isIndia ? 'e.g., CU' : 'e.g., MIT'}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-orange-500 focus:outline-hidden"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">City *</label>
              <input
                type="text"
                required
                value={city}
                onChange={e => setCity(e.target.value)}
                placeholder={isIndia ? 'e.g., Mohali' : 'e.g., Cambridge'}
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {isIndia ? 'Indian State *' : `${countryMeta.regionLabel} *`}
              </label>
              <input
                type="text"
                required
                value={state}
                onChange={e => setState(e.target.value)}
                placeholder={isIndia ? 'e.g., Punjab' : `e.g., ${countryMeta.name}`}
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Public Visibility Status</label>
              <select
                value={publishStatus}
                onChange={e => setPublishStatus(e.target.value as PublishStatus)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-bold"
              >
                <option value="published">Published (Live)</option>
                <option value="draft">Draft (Hidden)</option>
                <option value="archived">Archived (Hidden)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Institution Type</label>
              <select
                value={type}
                onChange={e => setType(e.target.value as UniversityType)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
              >
                <option value="Private University">Private University</option>
                <option value="Deemed University">Deemed University</option>
                <option value="Central / Government">Central / Government</option>
                <option value="Institute of National Importance">Institute of National Importance</option>
              </select>
            </div>

            {isIndia ? (
              <div>
                <label className="block font-bold text-slate-700 mb-1">NAAC Grade</label>
                <select
                  value={naacGrade}
                  onChange={e => setNaacGrade(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="A++">A++</option>
                  <option value="A+">A+</option>
                  <option value="A">A</option>
                  <option value="B++">B++</option>
                  <option value="Unaccredited">Unaccredited</option>
                </select>
              </div>
            ) : (
              <div>
                <label className="block font-bold text-slate-700 mb-1">Main Intakes</label>
                <input
                  type="text"
                  value={intakeMonths}
                  onChange={e => setIntakeMonths(e.target.value)}
                  placeholder="e.g., Sep & Jan"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
            )}

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                {isIndia ? 'NIRF Ranking' : 'QS World Ranking'}
              </label>
              <input
                type="text"
                value={nirfRanking}
                onChange={e => setNirfRanking(e.target.value)}
                placeholder={isIndia ? 'e.g., 20' : 'e.g., 1 or 101-150'}
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>
          </div>

          {isIndia ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Starting Annual Tuition (INR ₹)</label>
                <input
                  type="number"
                  value={minAnnualTuition}
                  onChange={e => setMinAnnualTuition(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Nepali Students Enrolled</label>
                <input
                  type="number"
                  value={nepaliStudents}
                  onChange={e => setNepaliStudents(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Admission Intake Status</label>
                <input
                  type="text"
                  value={deadlineDate}
                  onChange={e => setDeadlineDate(e.target.value)}
                  placeholder="2027-2028 Intake Open"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Yearly Tuition Min (USD $)</label>
                <input
                  type="number"
                  value={yearlyFeeMin}
                  onChange={e => setYearlyFeeMin(Number(e.target.value))}
                  placeholder="e.g., 32000"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Yearly Tuition Max (USD $)</label>
                <input
                  type="number"
                  value={yearlyFeeMax}
                  onChange={e => setYearlyFeeMax(Number(e.target.value))}
                  placeholder="e.g., 55000"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Display Fee Label (optional)</label>
                <input
                  type="text"
                  value={yearlyFeeDisplay}
                  onChange={e => setYearlyFeeDisplay(e.target.value)}
                  placeholder={`${formatUsdAmount(yearlyFeeMin)} - ${formatUsdAmount(yearlyFeeMax)} / yr`}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
            </div>
          )}

          {/* Overview / Description */}
          <div>
            <label className="block font-bold text-slate-700 mb-1">University Overview & Description</label>
            <textarea
              rows={2}
              value={overview}
              onChange={e => setOverview(e.target.value)}
              placeholder="Describe accreditations, SAARC scholarships, and campus highlights for Nepali students..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300"
            />
          </div>

          {/* Hostel & Mess Details (India-only INR hostel pricing) */}
          {isIndia && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Hostel Non-AC (INR/yr)</label>
                <input
                  type="number"
                  value={hostelNonAc}
                  onChange={e => setHostelNonAc(Number(e.target.value))}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Hostel AC (INR/yr)</label>
                <input
                  type="number"
                  value={hostelAc}
                  onChange={e => setHostelAc(Number(e.target.value))}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Mess & Food Details</label>
                <input
                  type="text"
                  value={messDetails}
                  onChange={e => setMessDetails(e.target.value)}
                  placeholder="Nepali & North Indian mess"
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                />
              </div>
            </div>
          )}

          {/* Logo & Banner Upload / URL */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
            <div>
              <label className="block font-bold text-slate-700 mb-1">University Logo (URL or Upload)</label>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={logoUrl}
                  onChange={e => setLogoUrl(e.target.value)}
                  className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                />
                <label className="px-2.5 py-1.5 bg-slate-900 text-white rounded-lg font-semibold cursor-pointer inline-flex items-center gap-1 shrink-0">
                  <Upload className="w-3 h-3" />
                  <span>Logo</span>
                  <input type="file" accept="image/*" onChange={e => handleImageFileUpload(e, 'logo')} className="hidden" />
                </label>
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Campus Banner (URL or Upload)</label>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={bannerUrl}
                  onChange={e => setBannerUrl(e.target.value)}
                  className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                />
                <label className="px-2.5 py-1.5 bg-slate-900 text-white rounded-lg font-semibold cursor-pointer inline-flex items-center gap-1 shrink-0">
                  <Upload className="w-3 h-3" />
                  <span>Banner</span>
                  <input type="file" accept="image/*" onChange={e => handleImageFileUpload(e, 'banner')} className="hidden" />
                </label>
              </div>
            </div>
          </div>

          {/* Campus Facilities */}
          <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2">
            <label className="block font-bold text-slate-700">Campus Facilities</label>
            <div className="flex flex-wrap gap-1.5">
              {facilities.map((fac, idx) => (
                <span key={idx} className="inline-flex items-center gap-1 px-2 py-0.5 bg-white border border-slate-200 rounded-md text-slate-700 font-medium">
                  {fac}
                  <button
                    type="button"
                    onClick={() => setFacilities(facilities.filter((_, i) => i !== idx))}
                    className="text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newFacility}
                onChange={e => setNewFacility(e.target.value)}
                placeholder="Add facility (e.g., 24/7 International Hostel)"
                className="flex-1 px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newFacility.trim()) return;
                  setFacilities([...facilities, newFacility.trim()]);
                  setNewFacility('');
                }}
                className="px-3 py-1.5 bg-slate-900 text-white rounded-lg font-bold inline-flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> Add
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Official Website URL</label>
              <input
                type="url"
                value={officialWebsite}
                onChange={e => setOfficialWebsite(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>

            <div className="flex flex-col justify-center gap-1.5 pt-2">
              <label className="flex items-center gap-2 cursor-pointer px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-300/70">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={e => setIsFeatured(e.target.checked)}
                  className="rounded text-amber-600"
                />
                <span className="font-bold text-amber-900">⭐ Mark as Featured (Pin to Top of Directory)</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={equivalenceSupport}
                  onChange={e => setEquivalenceSupport(e.target.checked)}
                  className="rounded text-orange-600"
                />
                <span className="font-semibold text-slate-700">TU / NEB Equivalence Support</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={borderPickup}
                  onChange={e => setBorderPickup(e.target.checked)}
                  className="rounded text-orange-600"
                />
                <span className="font-semibold text-slate-700">Border / Railway Pickup Desk</span>
              </label>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50"
            >
              Cancel
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={e => handleSubmit(e, 'draft')}
                className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 font-bold"
              >
                Save as Draft
              </button>
              <button
                type="button"
                onClick={e => handleSubmit(e, 'published')}
                className="px-5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isEditing ? 'Save & Publish' : 'Add & Publish'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
