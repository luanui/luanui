// Each format is separate, so an application only receives the ones it imports.
import {
  type CalendarDate,
  isCalendarDate,
  pad,
  parseDate,
  writeDate,
} from '../core/calendar-date';
import type { DateCodec } from '../core/codec';
import { parseFormat, writeText } from '../core/format';
import { readText } from '../core/reading';
import { dayIn, offsetAt, startOfDay } from '../core/zone';

export * from './display';
export type { CalendarDate, DateCodec };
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

export const aspNetDateTime: DateCodec<string> = {
  read: fromText,
  write: (date, zone) => writeDate(date) + 'T00:00:00' + (zone === 'UTC' ? 'Z' : ''),
};

export const aspNetDateTimeOffset: DateCodec<string> = {
  read: fromText,
  write: (date, zone) => {
    const moment = startOfDay(date, zone);
    const offset = offsetAt(moment, zone);
    const wall = new Date(moment + offset * 60_000).toISOString().slice(10, 19);
    const hours = pad(Math.floor(Math.abs(offset) / 60), 2);
    return `${writeDate(date)}${wall}${offset < 0 ? '-' : '+'}${hours}:${pad(Math.abs(offset) % 60, 2)}`;
  },
};

export const aspNetJson: DateCodec<string> = {
  read: (value, zone) => {
    const match = /^\/Date\((-?\d+)(?:[+-]\d{4})?\)\/$/.exec(String(value));
    return match && fromMoment(+match[1], zone);
  },
  write: (date, zone) => `/Date(${startOfDay(date, zone)})/`,
};

/** Text, because a JavaScript number cannot hold every tick. */
export const dotNetTicks: DateCodec<string> = {
  read: (value, zone) =>
    /^\d+$/.test(String(value)) ? fromMoment(Number(value) / 10_000 - TICKS_AT_1970, zone) : null,
  write: (date, zone) => {
    const milliseconds = startOfDay(date, zone) + TICKS_AT_1970;
    return milliseconds ? milliseconds + '0000' : '0';
  },
};

export const timestamp: DateCodec<number> = {
  read: (value, zone) => (typeof value === 'number' ? fromMoment(value, zone) : null),
  write: startOfDay,
};

export const timestampSeconds: DateCodec<number> = {
  read: (value, zone) => (typeof value === 'number' ? fromMoment(value * 1000, zone) : null),
  write: (date, zone) => startOfDay(date, zone) / 1000,
};

export const jsDate: DateCodec<Date> = {
  read: (value, zone) =>
    Object.prototype.toString.call(value) === '[object Date]'
      ? fromMoment(value.getTime(), zone)
      : null,
  write: (date, zone) => new Date(startOfDay(date, zone)),
};

export const dateParts: DateCodec<CalendarDate> = {
  read: (value) => {
    const { year, month, day } = Object(value) as CalendarDate;
    return isCalendarDate(year, month, day) ? { year, month, day } : null;
  },
  write: (date) => ({ ...date }),
};

/** Text in a pattern such as `dd/MM/yyyy`. */
export function patternText(pattern: string): DateCodec<string> {
  const fields = parseFormat(pattern);
  return {
    read: (value) => parseDate(readText(String(value), fields, {}).value),
    write: (date) => writeText(date, fields),
  };
}
