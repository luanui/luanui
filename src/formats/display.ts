// How a date is shown while the input is not being used.
import type { CalendarDate } from '../core/calendar-date';
import type { FormatContext, TimeParts } from '../core/codec';

/** An input with time also gives the hour, minute and second. */
type Shown = CalendarDate & { hour?: number; minute?: number; second?: number };

/** How the Time Input shows its value while it is not being used. */
export type TimeDisplayFormat = (
  time: TimeParts,
  locale?: string,
  context?: FormatContext,
) => string;

export type DisplayFormat = (date: Shown, locale?: string, context?: FormatContext) => string;

const asDate = ({ year = 2000, month = 1, day = 1, hour = 0, minute = 0 }: Partial<Shown>) => {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(hour, minute);
  return date;
};

const format = (
  date: Partial<Shown>,
  locale: string | undefined,
  options: Intl.DateTimeFormatOptions,
) =>
  new Intl.DateTimeFormat(locale, { calendar: 'gregory', timeZone: 'UTC', ...options }).format(
    asDate(date),
  );

/** One of the formats of the region. */
export function displayStyle(
  style: 'short' | 'medium' | 'long' | 'full',
): DisplayFormat & TimeDisplayFormat {
  return (date: Partial<Shown>, locale?: string) =>
    format(
      date,
      locale,
      // A time alone has no year.
      date.year === undefined
        ? { timeStyle: style === 'short' ? 'short' : 'medium' }
        : { dateStyle: style, ...(date.hour !== undefined && { timeStyle: 'short' }) },
    );
}

/** A pattern such as `EEEE, d 'de' MMMM 'de' yyyy`, with `HH:mm` or `hh:mm a` for a time. */
export function displayPattern(pattern: string): DisplayFormat & TimeDisplayFormat {
  return (date: Partial<Shown>, locale?: string) =>
    pattern.replace(
      /'([^']*)'|E{3,4}|M{1,4}|d{1,2}|yyyy|yy|HH|hh|mm|ss|a/g,
      (token, quoted?: string) => {
        if (quoted !== undefined) return quoted;
        if ('Hhmsa'.includes(token[0])) {
          const { hour, minute, second = 0 } = date;
          // A date without time keeps these letters as they are.
          if (hour === undefined) return token;
          if (token === 'a') return hour < 12 ? 'AM' : 'PM';
          const time = { H: hour, h: hour % 12 || 12, m: minute!, s: second };
          return String(time[token[0] as 'H' | 'h' | 'm' | 's']).padStart(2, '0');
        }
        // And a time without date keeps those of the date.
        if (date.year === undefined) return token;
        if (token[0] === 'E')
          return format(date, locale, { weekday: token.length === 4 ? 'long' : 'short' });
        if (token.length > 2 && token[0] === 'M') {
          return format(date, locale, { month: token.length === 4 ? 'long' : 'short' });
        }
        const value = { d: date.day, M: date.month, y: date.year }[token[0] as 'd' | 'M' | 'y'];
        return String(value)
          .padStart(token.length, '0')
          .slice(token[0] === 'y' ? -token.length : 0);
      },
    );
}
