/** A day with no time and no zone. */
export interface CalendarDate {
  year: number;
  month: number;
  day: number;
}

export function isCalendarDate(year: number, month: number, day: number): boolean {
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return year >= 1 && year <= 9999 && day >= 1 && day <= days[month - 1];
}

/** Reads `yyyy-MM-dd`. Any other text, including a date with a time, gives `null`. */
export function parseDate(value: unknown): CalendarDate | null {
  const match = /^(\d{4})-(\d\d)-(\d\d)$/.exec(String(value));
  if (!match || !isCalendarDate(+match[1], +match[2], +match[3])) return null;
  return { year: +match[1], month: +match[2], day: +match[3] };
}

export const pad = (number: number, size: number) => String(number).padStart(size, '0');

export function writeDate(date: CalendarDate): string {
  return pad(date.year, 4) + '-' + pad(date.month, 2) + '-' + pad(date.day, 2);
}
