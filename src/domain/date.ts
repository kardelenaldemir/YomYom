import type { ISODateKey } from './models';

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

export function isDateKey(value: string): value is ISODateKey {
  if (!DATE_KEY_PATTERN.test(value)) {
    return false;
  }

  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function toDateKey(
  date: Date = new Date(),
  timeZone?: string,
): ISODateKey {
  if (timeZone) {
    try {
      const parts = new Intl.DateTimeFormat('en-CA', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        timeZone,
      }).formatToParts(date);
      const part = (type: Intl.DateTimeFormatPartTypes): string | undefined =>
        parts.find((item) => item.type === type)?.value;
      const year = part('year');
      const month = part('month');
      const day = part('day');

      if (year && month && day) {
        return `${year}-${month}-${day}`;
      }
    } catch {
      // An invalid or unsupported IANA zone falls back to the device calendar.
    }
  }

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )}`;
}

export function parseDateKey(dateKey: ISODateKey): Date {
  if (!isDateKey(dateKey)) {
    throw new Error(`Invalid ISO date key: ${dateKey}`);
  }

  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

export function addDays(
  dateKey: ISODateKey,
  amount: number,
): ISODateKey {
  const date = parseDateKey(dateKey);
  date.setUTCDate(date.getUTCDate() + Math.trunc(amount));
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(
    date.getUTCDate(),
  )}`;
}

export function differenceInCalendarDays(
  laterDate: ISODateKey,
  earlierDate: ISODateKey,
): number {
  const difference =
    parseDateKey(laterDate).getTime() - parseDateKey(earlierDate).getTime();
  return Math.round(difference / 86_400_000);
}

export function compareDateKeys(
  left: ISODateKey,
  right: ISODateKey,
): number {
  return left.localeCompare(right);
}

export function startOfDeviceDay(date: Date = new Date()): Date {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    0,
    0,
    0,
    0,
  );
}

export function getIsoWeekStart(dateKey: ISODateKey): ISODateKey {
  const date = parseDateKey(dateKey);
  const day = date.getUTCDay();
  const daysSinceMonday = day === 0 ? 6 : day - 1;
  return addDays(dateKey, -daysSinceMonday);
}

export function enumerateDateKeys(
  startDate: ISODateKey,
  endDate: ISODateKey,
): ISODateKey[] {
  if (compareDateKeys(startDate, endDate) > 0) {
    return [];
  }

  const result: ISODateKey[] = [];
  let cursor = startDate;
  while (compareDateKeys(cursor, endDate) <= 0) {
    result.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return result;
}
