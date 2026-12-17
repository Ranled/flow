const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const LONG_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const SHORT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

function parseDate(value: string | Date): Date {
  return value instanceof Date ? new Date(value.getTime()) : new Date(value);
}

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function daysAgoIso(
  days: number,
  hour = 12,
  minute = 0,
  refDate: Date = new Date(),
): string {
  const target = new Date(
    refDate.getFullYear(),
    refDate.getMonth(),
    refDate.getDate() - days,
    hour,
    minute,
    0,
    0,
  );
  return target.toISOString();
}

export function toLocalDateKey(isoOrDate: string | Date): string {
  const d = parseDate(isoOrDate);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatShortDate(iso: string): string {
  const d = parseDate(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${SHORT_MONTHS[d.getMonth()]} ${d.getDate()}`;
}

export function formatShortWeekday(isoOrDate: string | Date): string {
  const d = parseDate(isoOrDate);
  if (Number.isNaN(d.getTime())) return '';
  return SHORT_WEEKDAYS[d.getDay()];
}

export function formatMonthLabel(ref: Date | string = new Date()): string {
  const d = parseDate(ref);
  if (Number.isNaN(d.getTime())) return '';
  return `${LONG_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatDayGroupLabel(iso: string, refDate: Date = new Date()): string {
  const d = parseDate(iso);
  if (Number.isNaN(d.getTime())) return '';

  const targetDay = startOfLocalDay(d);
  const today = startOfLocalDay(refDate);
  const diffDays = Math.round((today.getTime() - targetDay.getTime()) / 86_400_000);

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';

  const base = `${SHORT_MONTHS[d.getMonth()]} ${d.getDate()}`;
  if (d.getFullYear() !== refDate.getFullYear()) {
    return `${base}, ${d.getFullYear()}`;
  }
  return base;
}

export function formatTimeShort(iso: string): string {
  const d = parseDate(iso);
  if (Number.isNaN(d.getTime())) return '';
  const hours24 = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${minutes} ${period}`;
}

export function formatDateSpan(isos: string[]): string {
  const validDates = isos
    .map((iso) => parseDate(iso))
    .filter((d) => !Number.isNaN(d.getTime()))
    .sort((a, b) => a.getTime() - b.getTime());

  if (validDates.length === 0) {
    return 'No dates';
  }

  const first = validDates[0];
  const last = validDates[validDates.length - 1];

  const sameYear = first.getFullYear() === last.getFullYear();
  const sameMonth = sameYear && first.getMonth() === last.getMonth();
  const sameDay = sameMonth && first.getDate() === last.getDate();

  if (sameDay) {
    return `${SHORT_MONTHS[first.getMonth()]} ${first.getDate()}`;
  }
  if (sameMonth) {
    return `${SHORT_MONTHS[first.getMonth()]} ${first.getDate()}–${last.getDate()}`;
  }
  if (sameYear) {
    return `${SHORT_MONTHS[first.getMonth()]} ${first.getDate()} – ${SHORT_MONTHS[last.getMonth()]} ${last.getDate()}`;
  }
  return `${SHORT_MONTHS[first.getMonth()]} ${first.getDate()}, ${first.getFullYear()} – ${SHORT_MONTHS[last.getMonth()]} ${last.getDate()}, ${last.getFullYear()}`;
}

export function isSameMonth(iso: string, ref: Date | string = new Date()): boolean {
  const target = parseDate(iso);
  const reference = parseDate(ref);
  if (Number.isNaN(target.getTime()) || Number.isNaN(reference.getTime())) {
    return false;
  }
  return (
    target.getFullYear() === reference.getFullYear() &&
    target.getMonth() === reference.getMonth()
  );
}

export function getDaysLeftInMonth(refDate: Date = new Date()): number {
  const totalDays = new Date(refDate.getFullYear(), refDate.getMonth() + 1, 0).getDate();
  return Math.max(1, totalDays - refDate.getDate() + 1);
}
