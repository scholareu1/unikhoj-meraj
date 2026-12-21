import type { UserAccount } from '../types/index.ts';

export interface ProfileVerificationResult {
  isVerified: boolean;
  statusLabel: 'Verified' | 'Unverified';
  missingFields: string[];
  completedCount: number;
  totalRequiredCount: number;
  completionPercentage: number;
}

/**
 * Evaluates whether a student's account profile qualifies as "Verified".
 *
 * Rules:
 * - Requires 100% of personal + contact + academic fields:
 *   Full Name, Email, WhatsApp / Phone, City in Nepal, Academic Qualification, and Target Course.
 * - Profile photo (`avatar`) is strictly OPTIONAL and never blocks verification.
 */
export function evaluateProfileVerification(
  user: Partial<UserAccount> | null | undefined
): ProfileVerificationResult {
  const missingFields: string[] = [];

  const fullName = (user?.name || '').trim();
  const email = (user?.email || '').trim();
  const phoneDigits = (user?.phone || '').replace(/[^\d]/g, '');
  const city = (user?.address || user?.cityInNepal || '').trim();
  const qualification = (
    user?.qualification ||
    user?.currentEducation ||
    user?.savedMatchProfile?.currentQualification ||
    ''
  ).trim();
  const targetCourse = (
    user?.courseInterest ||
    user?.savedMatchProfile?.preferredDegree ||
    ''
  ).trim();

  if (fullName.length < 2) {
    missingFields.push('Full Name');
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    missingFields.push('Email');
  }
  if (phoneDigits.length < 7) {
    missingFields.push('WhatsApp / Phone');
  }
  if (city.length < 2) {
    missingFields.push('City in Nepal');
  }
  if (!qualification) {
    missingFields.push('Qualification');
  }
  if (!targetCourse) {
    missingFields.push('Target Course');
  }

  const totalRequiredCount = 6;
  const completedCount = totalRequiredCount - missingFields.length;
  const completionPercentage = Math.round((completedCount / totalRequiredCount) * 100);
  const isVerified = missingFields.length === 0;

  return {
    isVerified,
    statusLabel: isVerified ? 'Verified' : 'Unverified',
    missingFields,
    completedCount,
    totalRequiredCount,
    completionPercentage
  };
}
