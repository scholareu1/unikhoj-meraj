/**
 * Pure validation & silent background mapping helpers for UniMatch Step 1 (Academic Percentage).
 */

export interface PercentageValidationResult {
  valid: boolean;
  value?: number;
  error?: string;
}

const NUMERIC_PATTERN = /^-?(?:\d+\.?\d*|\.\d+)$/;

/**
 * Validates and parses a user-typed academic percentage (0–100).
 * Keeps inline validation minimal and clear.
 */
export function parseAcademicPercentageInput(raw: string): PercentageValidationResult {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) {
    return {
      valid: false,
      error: 'Enter a percentage between 0 and 100.'
    };
  }

  if (!NUMERIC_PATTERN.test(trimmed)) {
    return {
      valid: false,
      error: 'Enter a valid number between 0 and 100.'
    };
  }

  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
    return {
      valid: false,
      error: 'Percentage must be between 0 and 100.'
    };
  }

  const normalized = Math.round(parsed * 100) / 100;
  return {
    valid: true,
    value: normalized
  };
}

/**
 * Silently derives an equivalent NEB 4.0 GPA from a percentage (0–100)
 * so downstream reports or legacy payloads remain intact without exposing GPA controls.
 */
export function deriveSilentNebGpaFromPercentage(percentage: number): number {
  const safe = Number.isFinite(percentage) ? Math.min(100, Math.max(0, percentage)) : 0;
  return Math.min(4.0, Math.max(0, Number((safe / 25).toFixed(2))));
}

/**
 * Formats a numeric percentage cleanly for input display (e.g. 78 -> "78", 82.5 -> "82.5").
 */
export function formatAcademicPercentage(percentage: number): string {
  if (!Number.isFinite(percentage)) return '';
  const rounded = Math.round(Math.min(100, Math.max(0, percentage)) * 100) / 100;
  return String(rounded);
}
