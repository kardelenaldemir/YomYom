import type { NotificationQuietHours } from './models';

export const PROGRESS_NOTIFICATION_MILESTONES = [50, 75] as const;

function parseClockTime(value: string): { hour: number; minute: number } | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;

  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;

  return { hour, minute };
}

function minuteOfDay(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

export function isWithinQuietHours(
  date: Date,
  quietHours: NotificationQuietHours,
): boolean {
  if (!quietHours.enabled) return false;

  const start = parseClockTime(quietHours.start);
  const end = parseClockTime(quietHours.end);
  if (!start || !end) return false;

  const startMinute = start.hour * 60 + start.minute;
  const endMinute = end.hour * 60 + end.minute;
  if (startMinute === endMinute) return false;

  const currentMinute = minuteOfDay(date);
  return startMinute < endMinute
    ? currentMinute >= startMinute && currentMinute < endMinute
    : currentMinute >= startMinute || currentMinute < endMinute;
}

export function moveOutsideQuietHours(
  requestedAt: Date,
  quietHours: NotificationQuietHours,
): Date {
  if (!isWithinQuietHours(requestedAt, quietHours)) {
    return new Date(requestedAt);
  }

  const end = parseClockTime(quietHours.end);
  if (!end) return new Date(requestedAt);

  const result = new Date(requestedAt);
  const endMinute = end.hour * 60 + end.minute;
  if (minuteOfDay(requestedAt) >= endMinute) {
    result.setDate(result.getDate() + 1);
  }
  result.setHours(end.hour, end.minute, 0, 0);
  return result;
}

export function getCrossedProgressMilestones(
  previousSteps: number,
  currentSteps: number,
  goal: number,
): number[] {
  if (
    !Number.isFinite(previousSteps) ||
    !Number.isFinite(currentSteps) ||
    !Number.isFinite(goal) ||
    goal <= 0 ||
    currentSteps <= previousSteps
  ) {
    return [];
  }

  const previousPercentage = (Math.max(0, previousSteps) / goal) * 100;
  const currentPercentage = (Math.max(0, currentSteps) / goal) * 100;

  return PROGRESS_NOTIFICATION_MILESTONES.filter(
    (milestone) =>
      previousPercentage < milestone && currentPercentage >= milestone,
  );
}

export function isDailyReminderInsideQuietHours(
  hour: number,
  minute: number,
  quietHours: NotificationQuietHours,
): boolean {
  const sample = new Date(2026, 0, 1, hour, minute, 0, 0);
  return isWithinQuietHours(sample, quietHours);
}
