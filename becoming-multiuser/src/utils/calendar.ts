import type { YearLifecycleStatus } from '../types';

/**
 * Computes lifecycle state strictly in the user's local timezone.
 * - Next year and beyond remain locked until January 1 of that year (00:00 local).
 * - Special product rule: upcoming 2027 setup is allowed right now as a playable "preview"
 *   until January 1, 2027; 2028+ remain strictly locked.
 * - Past years remain accessible forever.
 */
export function getYearLifecycle(year: number, now: Date = new Date()): YearLifecycleStatus {
  const currentYear = now.getFullYear();

  if (year < currentYear) {
    return 'past';
  }

  if (year === currentYear) {
    return 'active';
  }

  // Allow initial setup & preview for the upcoming 2027 world only when currently in 2026
  if (currentYear === 2026 && year === 2027) {
    return 'preview';
  }

  return 'locked';
}

export function isYearLocked(year: number, now: Date = new Date()): boolean {
  return getYearLifecycle(year, now) === 'locked';
}

export function getUnlockDateForYear(year: number): Date {
  return new Date(year, 0, 1, 0, 0, 0, 0);
}

export function getDaysUntilUnlock(year: number, now: Date = new Date()): number {
  const target = getUnlockDateForYear(year);
  const diffMs = target.getTime() - now.getTime();
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}

export function getRecapUnlockDate(year: number): Date {
  return new Date(year, 11, 15, 0, 0, 0, 0);
}

export function isRecapOfficiallyUnlocked(year: number, now: Date = new Date()): boolean {
  return now >= getRecapUnlockDate(year);
}

export function formatDateShort(date: Date): string {
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatRelativeDate(timestamp?: number | null): string {
  if (!timestamp) return '';
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/** Latest year users may create; the challenge's 2027 preview is the only exception. */
export function getLatestOpenYear(now: Date = new Date()): number {
  return now.getFullYear() === 2026 ? 2027 : now.getFullYear();
}

export function getOpenYearOptions(defaultYear: number, now: Date = new Date()): number[] {
  const latest = getLatestOpenYear(now);
  return [...new Set([latest - 2, latest - 1, latest, defaultYear])]
    .filter((year) => Number.isInteger(year) && !isYearLocked(year, now))
    .sort((a, b) => a - b);
}

export function getNextLockedYears(now: Date = new Date()): number[] {
  const latest = getLatestOpenYear(now);
  return [latest + 1, latest + 2];
}
