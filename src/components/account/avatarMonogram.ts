/**
 * Account-scoped avatar resolution & single-letter monogram utilities.
 * Never returns stock/auto-generated placeholder photos; renders ONLY a crisp
 * single uppercase initial unless the student manually uploaded a real photo.
 */

const LEGACY_STOCK_AVATAR_MARKER = 'photo-1535713875002-d1d0cf377fde';

export function getAvatarMonogram(name?: string | null): string {
  const cleaned = (name || '').trim();
  if (!cleaned) return 'U';
  const match = cleaned.match(/[A-Za-z0-9]/);
  return (match ? match[0] : cleaned.charAt(0)).toUpperCase();
}

export function resolveUploadedAvatarUrl(avatar?: string | null): string {
  const trimmed = (avatar || '').trim();
  if (!trimmed) return '';
  if (trimmed.includes(LEGACY_STOCK_AVATAR_MARKER)) return '';
  return trimmed;
}
