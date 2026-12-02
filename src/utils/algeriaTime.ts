/**
 * Unified Algeria timezone utilities (GMT+1 / Africa/Algiers — no DST year-round).
 * Guarantees consistent Algeria local date & time across all browser/device/server timezones.
 */
export const ALGERIA_TIME_ZONE = 'Africa/Algiers';
const ALGERIA_UTC_OFFSET_MS = 60 * 60 * 1000; // Permanent UTC+1

function toValidDate(input: Date | string | number): Date | null {
  const d = input instanceof Date ? input : new Date(input);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatAlgeriaDate(
  input: Date | string | number,
  options: Intl.DateTimeFormatOptions = {}
): string {
  const d = toValidDate(input);
  if (!d) return '';
  try {
    return d.toLocaleDateString('ar-DZ', {
      timeZone: ALGERIA_TIME_ZONE,
      ...options
    });
  } catch {
    return d.toLocaleDateString('ar-DZ', options);
  }
}

export function formatAlgeriaTime(
  input: Date | string | number,
  options: Intl.DateTimeFormatOptions = {}
): string {
  const d = toValidDate(input);
  if (!d) return '';
  try {
    return d.toLocaleTimeString('ar-DZ', {
      timeZone: ALGERIA_TIME_ZONE,
      ...options
    });
  } catch {
    return d.toLocaleTimeString('ar-DZ', options);
  }
}

export function formatAlgeriaDateTime(
  input: Date | string | number,
  options: Intl.DateTimeFormatOptions = {}
): string {
  const d = toValidDate(input);
  if (!d) return '';
  try {
    return d.toLocaleString('ar-DZ', {
      timeZone: ALGERIA_TIME_ZONE,
      ...options
    });
  } catch {
    return d.toLocaleString('ar-DZ', options);
  }
}

/**
 * Returns YYYY-MM-DD in Algeria timezone (GMT+1).
 */
export function getAlgeriaDateKey(input: Date | string | number = new Date()): string {
  const d = toValidDate(input);
  if (!d) return '';
  const shifted = new Date(d.getTime() + ALGERIA_UTC_OFFSET_MS);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Returns epoch milliseconds of 00:00:00 in Algeria (GMT+1) for the given day.
 */
export function getAlgeriaStartOfDayMs(input: Date | string | number = new Date()): number {
  const d = toValidDate(input) || new Date();
  const shifted = new Date(d.getTime() + ALGERIA_UTC_OFFSET_MS);
  const utcMidnightOfAlgeriaDay = Date.UTC(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth(),
    shifted.getUTCDate(),
    0,
    0,
    0,
    0
  );
  return utcMidnightOfAlgeriaDay - ALGERIA_UTC_OFFSET_MS;
}

/**
 * Returns day of week (0 = Sunday .. 6 = Saturday) in Algeria (GMT+1).
 */
export function getAlgeriaDayOfWeek(input: Date | string | number = new Date()): number {
  const d = toValidDate(input) || new Date();
  const shifted = new Date(d.getTime() + ALGERIA_UTC_OFFSET_MS);
  return shifted.getUTCDay();
}
