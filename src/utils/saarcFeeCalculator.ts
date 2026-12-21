export const TUITION_MIN_INR = 50000;
export const TUITION_MAX_INR = 500000;
export const TUITION_STEP_INR = 10000;

export const SAARC_WAIVER_OPTIONS = [0, 20, 35, 50, 100] as const;

export interface HostelOptionItem {
  value: number;
  label: string;
}

export const HOSTEL_MESS_OPTIONS: HostelOptionItem[] = [
  { value: 0, label: '₹0 (Day Scholar / Self-Arranged)' },
  { value: 65000, label: '₹65,000 (Standard Non-AC)' },
  { value: 85000, label: '₹85,000 (3-Seater + Mess)' },
  { value: 110000, label: '₹1,10,000 (AC Room + Mess)' },
  { value: 135000, label: '₹1,35,000 (2-Seater AC Premium)' }
];

export interface CourseDurationOptionItem {
  value: number;
  label: string;
}

export const COURSE_DURATION_OPTIONS: CourseDurationOptionItem[] = [
  { value: 2, label: '2 Years (MBA / MCA / M.Tech / M.Sc)' },
  { value: 3, label: '3 Years (BBA / BCA / B.Sc / B.Com / BA)' },
  { value: 4, label: '4 Years (B.Tech / B.Pharm / B.Sc Nursing / BHM)' },
  { value: 5, label: '5 Years (B.Arch / BA LLB / BBA LLB / Pharm.D)' },
  { value: 5.5, label: '5.5 Years (MBBS / BDS)' }
];

export function formatINR(amountINR: number): string {
  const safeAmount = Math.max(0, Math.round(Number(amountINR) || 0));
  return `₹${safeAmount.toLocaleString('en-IN')}`;
}

export interface SaarcFeeBreakdownResult {
  grossAnnualTuitionINR: number;
  scholarshipPct: number;
  annualSavingsINR: number;
  netAnnualTuitionINR: number;
  hostelAnnualINR: number;
  totalAnnualWithHostelINR: number;
  durationYears: number;
  totalDegreeCostINR: number;
  totalScholarshipSavedINR: number;
  grossAnnualTuitionFormatted: string;
  annualSavingsFormatted: string;
  netAnnualTuitionFormatted: string;
  hostelAnnualFormatted: string;
  totalAnnualWithHostelFormatted: string;
  totalDegreeCostFormatted: string;
  totalScholarshipSavedFormatted: string;
}

export function calculateSaarcFeeBreakdown(params: {
  tuitionINR: number;
  hostelINR: number;
  scholarshipPct: number;
  durationYears: number;
}): SaarcFeeBreakdownResult {
  const grossAnnualTuitionINR = Math.min(
    TUITION_MAX_INR,
    Math.max(TUITION_MIN_INR, Math.round(Number(params.tuitionINR) || TUITION_MIN_INR))
  );
  const scholarshipPct = Math.min(100, Math.max(0, Number(params.scholarshipPct) || 0));
  const hostelAnnualINR = Math.max(0, Math.round(Number(params.hostelINR) || 0));
  const durationYears = Math.max(1, Number(params.durationYears) || 4);

  const netAnnualTuitionINR = Math.round(grossAnnualTuitionINR * (1 - scholarshipPct / 100));
  const annualSavingsINR = grossAnnualTuitionINR - netAnnualTuitionINR;
  const totalAnnualWithHostelINR = netAnnualTuitionINR + hostelAnnualINR;
  const totalDegreeCostINR = Math.round(totalAnnualWithHostelINR * durationYears);
  const totalScholarshipSavedINR = Math.round(annualSavingsINR * durationYears);

  return {
    grossAnnualTuitionINR,
    scholarshipPct,
    annualSavingsINR,
    netAnnualTuitionINR,
    hostelAnnualINR,
    totalAnnualWithHostelINR,
    durationYears,
    totalDegreeCostINR,
    totalScholarshipSavedINR,
    grossAnnualTuitionFormatted: formatINR(grossAnnualTuitionINR),
    annualSavingsFormatted: formatINR(annualSavingsINR),
    netAnnualTuitionFormatted: formatINR(netAnnualTuitionINR),
    hostelAnnualFormatted: formatINR(hostelAnnualINR),
    totalAnnualWithHostelFormatted: formatINR(totalAnnualWithHostelINR),
    totalDegreeCostFormatted: formatINR(totalDegreeCostINR),
    totalScholarshipSavedFormatted: formatINR(totalScholarshipSavedINR)
  };
}
