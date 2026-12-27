// Each format is separate, so an application only receives the ones it imports.
import {
  type CalendarDate,
  isCalendarDate,
  pad,
  parseDate,
  writeDate,
} from '../core/calendar-date';
import type { DateCodec, MomentCodec } from '../core/codec';
import {
  momentOfText,
  parseDateTimeFormat,
  readDateTime,
  wallOf,
  writeDateTime,
  writeMomentText,
} from '../core/date-time';
import { parseFormat, writeText } from '../core/format';
import { readText } from '../core/reading';
import { dayIn, momentsOf, offsetAt, startOfDay, wallClock } from '../core/zone';

export * from './display';
export * from './time';
export type { CalendarDate, DateCodec, MomentCodec };
export type { TimeCodec, TimeParts } from '../core/codec';
export { dayIn, startOfDay };

/** Ticks of .NET count from year 1, in units of 100 nanoseconds. */
const TICKS_AT_1970 = 62_135_596_800_000;

const MOMENT =
  /^(\d{4}-\d\d-\d\d)T([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d(?:\.\d+)?)?(Z|([+-])(\d\d):?(\d\d))?$/;

function fromMoment(moment: number, zone: string): CalendarDate | null {
  if (!Number.isFinite(moment) || Math.abs(moment) > 8.64e15) return null;
  const date = dayIn(moment, zone);
  return isCalendarDate(date.year, date.month, date.day) ? date : null;
}

/** Reads a date with a time. Without an offset, the time belongs to the zone of the value. */
function fromText(value: unknown, zone: string): CalendarDate | null {
  const match = MOMENT.exec(String(value));
  const date = match && parseDate(match[1]);
  if (!date) return null;
  const [, , hour, minute, offset, sign, offsetHour = 0, offsetMinute = 0] = match;
  if (!offset) return date;
  const ahead = (sign === '-' ? -1 : 1) * (+offsetHour * 60 + +offsetMinute);
  const moment = startOfDay(date, 'UTC') + (+hour * 60 + +minute - ahead) * 60_000;
  return fromMoment(moment, zone);
}

export const isoDate: DateCodec<string> = {
  read: (value) => parseDate(value),
  write: writeDate,
};

export const aspNetDateOnly = isoDate;

/** Formats that also serve a date with a time, in the Date Time Input. */
type Both<Value> = DateCodec<Value> & MomentCodec<Value>;

const inRange = (moment: number) => (Math.abs(moment) <= 8.64e15 ? moment : null);

export const aspNetDateTime: Both<string> = {
  read: fromText,
  write: (date, zone) => writeDate(date) + 'T00:00:00' + (zone === 'UTC' ? 'Z' : ''),
  readMoment: momentOfText,
  writeMoment: (moment, zone) => wallOf(moment, zone) + (zone === 'UTC' ? 'Z' : ''),
};

export const aspNetDateTimeOffset: Both<string> = {
  read: fromText,
  readMoment: momentOfText,
  writeMoment: (moment, zone) => writeMomentText(moment, zone).replace('Z', '+00:00'),
  write: (date, zone) => {
    const moment = startOfDay(date, zone);
    const offset = offsetAt(moment, zone);
    const wall = new Date(moment + offset * 60_000).toISOString().slice(10, 19);
    const hours = pad(Math.floor(Math.abs(offset) / 60), 2);
    return `${writeDate(date)}${wall}${offset < 0 ? '-' : '+'}${hours}:${pad(Math.abs(offset) % 60, 2)}`;
  },
};

const fromJson = (value: unknown) => {
  const match = /^\/Date\((-?\d+)(?:[+-]\d{4})?\)\/$/.exec(String(value));
  return match && inRange(+match[1]);
};

export const aspNetJson: Both<string> = {
  read: (value, zone) => {
    const moment = fromJson(value);
    return moment === null ? null : fromMoment(moment, zone);
  },
  write: (date, zone) => `/Date(${startOfDay(date, zone)})/`,
  readMoment: fromJson,
  writeMoment: (moment) => `/Date(${moment})/`,
};

const fromTicks = (value: unknown) =>
  /^\d+$/.test(String(value)) ? inRange(Number(value) / 10_000 - TICKS_AT_1970) : null;

const toTicks = (moment: number) => {
  const milliseconds = moment + TICKS_AT_1970;
  return milliseconds ? milliseconds + '0000' : '0';
};

/** Text, because a JavaScript number cannot hold every tick. */
export const dotNetTicks: Both<string> = {
  read: (value, zone) => {
    const moment = fromTicks(value);
    return moment === null ? null : fromMoment(moment, zone);
  },
  write: (date, zone) => toTicks(startOfDay(date, zone)),
  readMoment: fromTicks,
  writeMoment: toTicks,
};

export const timestamp: Both<number> = {
  read: (value, zone) => (typeof value === 'number' ? fromMoment(value, zone) : null),
  write: startOfDay,
  readMoment: (value) => (typeof value === 'number' ? inRange(value) : null),
  writeMoment: (moment) => moment,
};

export const timestampSeconds: Both<number> = {
  read: (value, zone) => (typeof value === 'number' ? fromMoment(value * 1000, zone) : null),
  write: (date, zone) => startOfDay(date, zone) / 1000,
  readMoment: (value) => (typeof value === 'number' ? inRange(value * 1000) : null),
  writeMoment: (moment) => Math.floor(moment / 1000),
};

const isDate = (value: unknown): value is Date =>
  Object.prototype.toString.call(value) === '[object Date]';

export const jsDate: Both<Date> = {
  read: (value, zone) => (isDate(value) ? fromMoment(value.getTime(), zone) : null),
  write: (date, zone) => new Date(startOfDay(date, zone)),
  readMoment: (value) => (isDate(value) ? inRange(value.getTime()) : null),
  writeMoment: (moment) => new Date(moment),
};

/** Year, month and day. A date with a time also has hour, minute and second. */
export const dateParts: DateCodec<CalendarDate> & MomentCodec<object> & { calendar: true } = {
  // Its dates are days, not moments, as the Date Range Input needs to know.
  calendar: true,
  read: (value) => {
    const { year, month, day } = Object(value) as CalendarDate;
    return isCalendarDate(year, month, day) ? { year, month, day } : null;
  },
  write: (date) => ({ ...date }),
  readMoment: (value, zone) => {
    const parts = Object(value) as ReturnType<typeof wallClock>;
    const { year, month, day, hour, minute, second = 0 } = parts;
    const real = isCalendarDate(year, month, day) && hour >= 0 && hour < 24 && minute >= 0;
    if (!real || !(minute < 60) || !(second >= 0 && second < 60)) return null;
    return momentsOf({ year, month, day, hour, minute, second }, zone)[0] ?? null;
  },
  writeMoment: (moment, zone) => wallClock(moment, zone),
};
/** Text in a pattern such as `dd/MM/yyyy HH:mm`, a reading of the clock of the zone. */
export function patternDateTime(pattern: string): MomentCodec<string> {
  const fields = parseDateTimeFormat(pattern);
  return {
    readMoment: (value, zone) => readDateTime(String(value), fields, { zone }).moment,
    writeMoment: (moment, zone) => writeDateTime(wallOf(moment, zone), fields),
  };
}

/** Text in a pattern such as `dd/MM/yyyy`. */
export function patternText(pattern: string): DateCodec<string> {
  const fields = parseFormat(pattern);
  return {
    read: (value) => parseDate(readText(String(value), fields, {}).value),
    write: (date) => writeText(date, fields),
  };
}
