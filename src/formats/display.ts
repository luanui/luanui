// How a date is shown while the input is not being used.
import type { CalendarDate } from '../core/calendar-date';

export type DisplayFormat = (date: CalendarDate, locale?: string) => string;

const asDate = ({ year, month, day }: CalendarDate) => {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return date;
};

const format = (
  date: CalendarDate,
  locale: string | undefined,
  options: Intl.DateTimeFormatOptions,
) =>
  new Intl.DateTimeFormat(locale, { calendar: 'gregory', timeZone: 'UTC', ...options }).format(
    asDate(date),
  );

/** One of the formats of the region. */
export function displayStyle(style: 'short' | 'medium' | 'long' | 'full'): DisplayFormat {
  return (date, locale) => format(date, locale, { dateStyle: style });
}

/** A pattern such as `EEEE, d 'de' MMMM 'de' yyyy`. */
export function displayPattern(pattern: string): DisplayFormat {
  return (date, locale) =>
    pattern.replace(/'([^']*)'|E{3,4}|M{1,4}|d{1,2}|yyyy|yy/g, (token, quoted?: string) => {
      if (quoted !== undefined) return quoted;
      if (token[0] === 'E')
        return format(date, locale, { weekday: token.length === 4 ? 'long' : 'short' });
      if (token.length > 2 && token[0] === 'M') {
        return format(date, locale, { month: token.length === 4 ? 'long' : 'short' });
      }
      const value = { d: date.day, M: date.month, y: date.year }[token[0] as 'd' | 'M' | 'y'];
      return String(value)
        .padStart(token.length, '0')
        .slice(token[0] === 'y' ? -token.length : 0);
    });
}
