import type { CalendarDate } from './calendar-date';

// A zone is 'UTC', 'local' for the one of the device, or a name such as 'America/Sao_Paulo'.

const utc = (year: number, month: number, day: number, hour = 0, minute = 0, second = 0) =>
  new Date(Date.UTC(2000, 0, 1, hour, minute, second)).setUTCFullYear(year, month - 1, day);

// Making one is slow. The zone of the device may change while the page is open, so it is not kept.
const formats: Record<string, Intl.DateTimeFormat> = {};

/** What the clock of the zone shows at a moment. */
export function wallClock(moment: number, zone: string) {
  const parts: Record<string, string> = {};
  let format = formats[zone];
  if (!format) {
    format = new Intl.DateTimeFormat('en-US', {
      timeZone: zone === 'local' ? undefined : zone,
      hourCycle: 'h23',
      era: 'short',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    });
    if (zone !== 'local') formats[zone] = format;
  }
  format.formatToParts(moment).forEach((part) => (parts[part.type] = part.value));
  return {
    year: parts.era === 'BC' ? 1 - +parts.year : +parts.year,
    month: +parts.month,
    day: +parts.day,
    hour: +parts.hour,
    minute: +parts.minute,
    second: +parts.second,
  };
}

/** Difference between the zone and UTC, in milliseconds. */
function difference(moment: number, zone: string): number {
  const at = wallClock(moment, zone);
  const shown = utc(at.year, at.month, at.day, at.hour, at.minute, at.second);
  return shown - Math.floor(moment / 1000) * 1000;
}

export const offsetAt = (moment: number, zone: string): number =>
  Math.round(difference(moment, zone) / 60000);

export function dayIn(moment: number, zone: string): CalendarDate {
  const { year, month, day } = wallClock(moment, zone);
  return { year, month, day };
}

/** First moment of a day, which is not midnight when the clock skips it. */
export function startOfDay(date: CalendarDate, zone: string): number {
  const midnight = utc(date.year, date.month, date.day);
  const moments = [-1, 1]
    .map((side) => midnight - difference(midnight + side * 86_400_000, zone))
    .filter((moment) => dayIn(moment, zone).day === date.day);
  if (!moments.length) throw new Error(`luanui: the day does not exist in ${zone}`);
  return Math.min(...moments);
}

/**
 * Moments at which the clock of the zone shows a reading, from the earliest. There is none when a clock
 * change skips it, and two when the change repeats it.
 */
export function momentsOf(reading: ReturnType<typeof wallClock>, zone: string): number[] {
  const { year, month, day, hour, minute, second } = reading;
  const asUtc = utc(year, month, day, hour, minute, second);
  // UTC has no clock changes. Asking the browser is slow when there are many readings.
  if (zone === 'UTC') return [asUtc];
  const moments = [-1, 1]
    .map((side) => asUtc - difference(asUtc + side * 86_400_000, zone))
    .filter((moment) => {
      const at = wallClock(moment, zone);
      return utc(at.year, at.month, at.day, at.hour, at.minute, at.second) === asUtc;
    });
  return [...new Set(moments)].sort((first, other) => first - other);
}
