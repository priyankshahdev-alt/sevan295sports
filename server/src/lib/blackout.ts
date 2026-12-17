export const BLACKOUT_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Extracts the calendar date (YYYY-MM-DD) from a match schedule value.
 * Matches can be stored as a plain date, an ISO date-time, or "TBD".
 */
export function scheduleDateKey(scheduledAt: string | null | undefined): string | null {
  if (!scheduledAt) return null;
  const trimmed = scheduledAt.trim();
  if (!trimmed || /^tbd$/i.test(trimmed)) return null;
  const match = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
  if (!match) return null;
  return match[1];
}

export function isBlackoutDate(value: string | null | undefined): value is string {
  return Boolean(value && BLACKOUT_DATE_PATTERN.test(value.trim()));
}

/** Minutes since midnight for a YYYY-MM-DDTHH:MM schedule value or HH:MM string. */
export function scheduleTimeMinutes(value: string | null | undefined): number | null {
  if (!value) return null;
  const trimmed = value.trim();
  const match = trimmed.match(/T(\d{2}):(\d{2})/) ?? trimmed.match(/^(\d{2}):(\d{2})$/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export function timeToMinutes(value: string): number | null {
  const match = value.trim().match(/^(\d{2}):(\d{2})$/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export function minutesToTime(total: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(total)));
  const hours = Math.floor(clamped / 60);
  const minutes = clamped % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export function dateKeyToUtcDate(dateKey: string): Date | null {
  if (!BLACKOUT_DATE_PATTERN.test(dateKey)) return null;
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

export function dateKeyWeekday(dateKey: string): number | null {
  const date = dateKeyToUtcDate(dateKey);
  return date ? date.getUTCDay() : null;
}

export function addDaysToKey(dateKey: string, days: number): string {
  const date = dateKeyToUtcDate(dateKey);
  if (!date) return dateKey;
  date.setUTCDate(date.getUTCDate() + days);
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

export function daysBetweenKeys(a: string, b: string): number | null {
  const da = dateKeyToUtcDate(a);
  const db = dateKeyToUtcDate(b);
  if (!da || !db) return null;
  return Math.round(Math.abs(da.getTime() - db.getTime()) / 86_400_000);
}

/**
 * Today's date in the server's local timezone as YYYY-MM-DD.
 */
export function todayKey(): string {
  const now = new Date();
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
