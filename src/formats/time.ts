// Formats of the Time Input. Those that are moments need a date of reference.
import { parseDate } from '../core/calendar-date';
import type { TimeCodec, TimeParts } from '../core/codec';
import {
  joinTime,
  parseTime,
  parseTimeFormat,
  partsOfTime,
  readTime,
  writeTime,
} from '../core/time-of-day';
import { momentsOf, wallClock } from '../core/zone';

const fromText = (value: unknown) => {
  const time = parseTime(value);
  return time ? partsOfTime(time) : null;
};

/** `HH:mm:ss`, which .NET reads as `TimeOnly`. */
export const aspNetTimeOnly: TimeCodec<string> = { readTime: fromText, writeTime: joinTime };

const isTime = ({ hour, minute, second }: TimeParts) =>
  [hour, minute, second].every(Number.isInteger) &&
  hour >= 0 &&
  hour < 24 &&
  minute >= 0 &&
  minute < 60 &&
  second >= 0 &&
  second < 60;

/** Hour, minute and second. */
export const timeParts: TimeCodec<TimeParts> = {
  readTime: (value) => {
    const { hour, minute, second = 0 } = Object(value) as TimeParts;
    const parts = { hour, minute, second };
    return isTime(parts) ? parts : null;
  },
  writeTime: (time) => ({ ...time }),
};

/** Text in a pattern such as `HH:mm` or `hh:mm a`. */
export function patternTime(pattern: string): TimeCodec<string> {
  const fields = parseTimeFormat(pattern);
  return {
    readTime: (value) => fromText(readTime(String(value), fields, {}).value),
    writeTime: (time) => writeTime(joinTime(time), fields),
  };
}

/** A moment on a date of reference, counted in milliseconds. */
function momentOn(date: string, zone: string) {
  const day = parseDate(date);
  if (!day) throw new Error(`luanui: invalid date of reference "${date}"`);
  return {
    read(moment: number): TimeParts | null {
      if (!(Math.abs(moment) <= 8.64e15)) return null;
      const { hour, minute, second } = wallClock(moment, zone);
      return { hour, minute, second };
    },
    write(time: TimeParts): number {
      const [moment] = momentsOf({ ...day, ...time }, zone);
      if (moment === undefined) {
        throw new Error(`luanui: ${joinTime(time)} does not exist on ${date} in ${zone}`);
      }
      return moment;
    },
  };
}

const isDate = (value: unknown): value is Date =>
  Object.prototype.toString.call(value) === '[object Date]';

/** A JavaScript `Date` at that time of the date of reference. */
export function jsDateOn(date: string, zone = 'UTC'): TimeCodec<Date> {
  const on = momentOn(date, zone);
  return {
    readTime: (value) => (isDate(value) ? on.read(value.getTime()) : null),
    writeTime: (time) => new Date(on.write(time)),
  };
}

/** Milliseconds since 1970 at that time of the date of reference. */
export function timestampOn(date: string, zone = 'UTC'): TimeCodec<number> {
  const on = momentOn(date, zone);
  return {
    readTime: (value) => (typeof value === 'number' ? on.read(value) : null),
    writeTime: on.write,
  };
}
