// A date with a time. Inside the component a reading of the clock is `yyyy-MM-ddTHH:mm:ss`, and a moment
// is the number of milliseconds since 1970.
import { isCalendarDate, pad, parseDate } from './calendar-date';
import type { FormatContext, MomentCodec } from './codec';
import type { WholeText } from './edit';
import {
  type Field,
  regionalFormat,
  type ResolveYear,
  splitText,
  writable,
  writeFields,
} from './format';
import { guarded, type Report } from './guard';
import type { Reason } from './reading';
import { momentsOf, offsetAt, wallClock } from './zone';

export interface Reading {
  moment: number | null;
  reason: Reason | null;
  /** The clock shows this time twice on that day. */
  ambiguous: boolean;
}

export interface DateTimeRules {
  /** Zone of the screen. */
  zone: string;
  /** A moment as ISO text, or a date that includes the whole day. */
  min?: string;
  max?: string;
  /** Minutes between allowed times. */
  step?: number;
  repeatedTime?: 'first' | 'second';
  /** A moment shown twice by the clock. A time typed next to it stays in the same occurrence. */
  kept?: number;
  unavailableWeekdays?: number[];
  /** Receives the reading of the clock as `yyyy-MM-ddTHH:mm:ss`. */
  isUnavailable?: (value: string) => boolean;
  resolveYear?: ResolveYear;
  onError?: Report;
}

const TOKEN = /(yyyy|yy|dd|MM|HH|hh|mm|ss|a)([^\p{L}\p{N}]*)/gu;
const SHAPE = /^(?=.*d)(?=.*M)(?=.*y)[dMy]{3}(Hm|Hms|hma|hmsa)$/;

/** Reads a pattern such as `dd/MM/yyyy HH:mm`: the date, then the time. */
export function parseDateTimeFormat(pattern: string, resolveYear?: ResolveYear): Field[] {
  const tokens = [...pattern.matchAll(TOKEN)];
  const fields = tokens.map(
    ([, name, after]) =>
      ({
        kind: name[0],
        size: name === 'a' ? 2 : name.length,
        after,
        century: name === 'yy' ? resolveYear : undefined,
      }) as Field,
  );
  const whole = tokens.map(([token]) => token).join('') === pattern;
  if (!whole || !SHAPE.test(fields.map((field) => field.kind).join(''))) {
    throw new Error(`luanui: invalid date and time format "${pattern}"`);
  }
  if (!resolveYear && fields.some((field) => field.kind === 'y' && field.size === 2)) {
    throw new Error(`luanui: the date format "${pattern}" needs resolveYear`);
  }
  return fields;
}

export function regionalDateTimeFormat(region?: string): string {
  const { hour12 } = new Intl.DateTimeFormat(region, { hour: 'numeric' }).resolvedOptions();
  return `${regionalFormat(region)} ${hour12 ? 'hh:mm a' : 'HH:mm'}`;
}

/** What the clock of the zone shows at a moment, as `yyyy-MM-ddTHH:mm:ss`. */
export function wallOf(moment: number, zone: string): string {
  const { year, month, day, hour, minute, second } = wallClock(moment, zone);
  const time = [hour, minute, second].map((part) => pad(part, 2)).join(':');
  return `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}T${time}`;
}

export function writeDateTime(wall: string, fields: Field[]): string {
  const { year, month, day, hour, minute, second } = partsOf(wall);
  const half = hour < 12 ? 'AM' : 'PM';
  const twelve = hour % 12 || 12;
  return writeFields(
    { y: year, M: month, d: day, H: hour, h: twelve, m: minute, s: second, a: half },
    fields,
  );
}

const TEXT =
  /^\s*(\d{4}-\d\d-\d\d)[T ]([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d)(?:\.\d+)?)?\s*(Z|([+-])(\d\d):?(\d\d))?\s*$/;

/** Reads ISO text. Without an offset, it is a reading of the clock of the zone. */
export function momentOfText(value: unknown, zone: string): number | null {
  const match = TEXT.exec(String(value));
  const date = match && parseDate(match[1]);
  if (!date) return null;
  const [, , hour, minute, second = 0, offset, sign, offsetHour = 0, offsetMinute = 0] = match;
  const clock = { ...date, hour: +hour, minute: +minute, second: +second };
  if (!offset) return momentsOf(clock, zone)[0] ?? null;
  const ahead = (sign === '-' ? -1 : 1) * (+offsetHour * 60 + +offsetMinute);
  return momentsOf(clock, 'UTC')[0] - ahead * 60_000;
}

const reading = (moment: number | null, reason: Reason | null, ambiguous = false): Reading => ({
  moment,
  reason,
  ambiguous,
});

/** Says whether a limit is passed. `side` is -1 for the minimum and 1 for the maximum. */
function passes(moment: number, wall: string, zone: string, limit: string, side: number): boolean {
  if (parseDate(limit)) return side < 0 ? wall < limit : wall.slice(0, 10) > limit;
  let edge = momentOfText(limit, zone);
  // A time that the clock skips has no moment, and is compared as the clock shows it.
  if (edge === null) {
    edge = momentOfText(limit, 'UTC');
    moment = momentOfText(wall, 'UTC')!;
  }
  return edge !== null && (moment - edge) * side > 0;
}

function applyRules(moment: number, rules: DateTimeRules, ambiguous: boolean): Reading {
  const { zone, min, max, step, unavailableWeekdays, isUnavailable } = rules;
  const wall = wallOf(moment, zone);
  const refuse = (reason: Reason) => reading(null, reason);
  if (min && passes(moment, wall, zone, min, -1)) return refuse('before-min');
  if (max && passes(moment, wall, zone, max, 1)) return refuse('after-max');
  if (step && (+wall.slice(11, 13) * 60 + +wall.slice(14, 16)) % step) {
    return refuse('off-interval');
  }
  const weekday = new Date(wall.slice(0, 10)).getUTCDay();
  const refused = unavailableWeekdays?.includes(weekday)
    ? 'unavailable'
    : guarded<Reason | null>(
        () => (isUnavailable?.(wall) ? 'unavailable' : null),
        'failed',
        rules.onError,
      );
  return refused ? refuse(refused) : reading(moment, null, ambiguous);
}

/** The day of a limit in the zone of the screen. */
export function dayOfLimit(limit: string | undefined, zone: string): string | undefined {
  if (!limit || parseDate(limit)) return limit || undefined;
  const moment = momentOfText(limit, zone);
  if (moment !== null) return wallOf(moment, zone).slice(0, 10);
  // The day of a time that the clock skips.
  return momentOfText(limit, 'UTC') === null ? undefined : limit.slice(0, 10);
}

/** Says why a picker cannot choose a date, or a date with its time. */
export function checkWall(value: string, rules: DateTimeRules): Reason | null {
  if (value.length === 10) {
    const min = dayOfLimit(rules.min, rules.zone);
    const max = dayOfLimit(rules.max, rules.zone);
    if (min && value < min) return 'before-min';
    if (max && value > max) return 'after-max';
    return rules.unavailableWeekdays?.includes(new Date(value).getUTCDay()) ? 'unavailable' : null;
  }
  const moments = momentsOf(partsOf(value), rules.zone);
  if (!moments.length) return 'impossible';
  const later = moments.length > 1 && rules.repeatedTime === 'second';
  return applyRules(moments[later ? 1 : 0], rules, false).reason;
}

/** The parts of a reading of the clock, for a display format. */
export function partsOf(wall: string) {
  const [year, month, day, hour, minute, second] = wall.split(/\D/).map(Number);
  return { year, month, day, hour, minute, second };
}

/** Reads the text typed by the user. A rule of the century that fails gives `failed`. */
export const readDateTime = (text: string, fields: Field[], rules: DateTimeRules): Reading =>
  guarded(() => parseDateTime(text, fields, rules), reading(null, 'failed'), rules.onError);

function parseDateTime(text: string, fields: Field[], rules: DateTimeRules): Reading {
  if (!text) return reading(null, null);
  const parts = splitText(text, fields);
  const at: Record<string, number> = { s: 0 };
  for (let index = 0; index < fields.length; index++) {
    const { kind, size } = fields[index];
    if (parts[index].length < size) return reading(null, 'incomplete');
    const number = +parts[index];
    at[kind] = kind === 'y' && size === 2 ? rules.resolveYear!(number) : number;
    if (kind === 'a') at.a = parts[index] === 'PM' ? 12 : 0;
  }
  const twelve = at.h !== undefined;
  const hour = twelve ? (at.h % 12) + at.a : at.H;
  const real =
    isCalendarDate(at.y, at.M, at.d) &&
    (!twelve || (at.h >= 1 && at.h <= 12)) &&
    hour < 24 &&
    at.m < 60 &&
    at.s < 60;
  if (!real) return reading(null, 'impossible');
  const clock = { year: at.y, month: at.M, day: at.d, hour, minute: at.m, second: at.s };
  const moments = momentsOf(clock, rules.zone);
  if (!moments.length) return reading(null, 'impossible');
  const twice = moments.length > 1;
  let which = twice && rules.repeatedTime === 'second' ? 1 : 0;
  const { kept, zone } = rules;
  if (twice && kept !== undefined) {
    const offset = offsetAt(kept, zone);
    const same = moments.findIndex(
      (moment) => Math.abs(moment - kept) < 3_600_000 && offsetAt(moment, zone) === offset,
    );
    if (same >= 0) which = same;
  }
  return applyRules(moments[which], rules, twice);
}

/** What `kept` becomes after a text is read. An incomplete or refused text keeps the last one. */
export function keptMoment(
  read: Pick<Reading, 'moment' | 'ambiguous'>,
  text: string,
  last?: number,
): number | undefined {
  if (read.ambiguous) return read.moment!;
  return read.moment === null && text ? last : undefined;
}

/** Reads a moment received from the application, which is kept as it is. */
export function readMoment(moment: number, rules: DateTimeRules): Reading {
  const clock = wallClock(moment, rules.zone);
  return applyRules(moment, rules, momentsOf(clock, rules.zone).length > 1);
}

/** A moment as ISO text, with the offset of the zone it is written for. */
export function writeMomentText(moment: number, zone: string): string {
  const offset = offsetAt(moment, zone);
  const hours = pad(Math.floor(Math.abs(offset) / 60), 2);
  const ahead = `${offset < 0 ? '-' : '+'}${hours}:${pad(Math.abs(offset) % 60, 2)}`;
  // An offset has whole minutes. Where a very old one has seconds, the clock is written from the
  // rounded offset, so that the text is still the same moment.
  return wallOf(moment + offset * 60_000, 'UTC') + (zone === 'UTC' ? 'Z' : ahead);
}

/** The value of the application as ISO text in UTC. A value that cannot be read gives `?`. */
export function receive(
  value: unknown,
  codec?: MomentCodec,
  zone = 'UTC',
  context?: FormatContext,
): string {
  if (value === undefined || value === null || value === '') return '';
  const moment = codec ? codec.readMoment(value, zone, context) : momentOfText(value, zone);
  return moment === null || !(Math.abs(moment) <= 8.64e15) ? '?' : new Date(moment).toISOString();
}

export function deliver(
  moment: number | null,
  codec?: MomentCodec,
  zone = 'UTC',
  context?: FormatContext,
): unknown {
  if (moment === null) return null;
  if (!codec) return writeMomentText(moment, zone);
  const parts = wallClock(moment, zone);
  return codec.writeMoment(moment, zone, { ...context!, moment, parts });
}

/** Writes a pasted ISO date with time, moment or reading of the clock, in the pattern of the field. */
export const wholeDateTime =
  (zone: string): WholeText =>
  (pasted, fields) => {
    // A day chosen before its time.
    const date = parseDate(pasted);
    if (date) {
      const three = fields
        .slice(0, 3)
        .map((field, index) => ({ ...field, after: index < 2 ? field.after : '' }));
      return writeFields({ d: date.day, M: date.month, y: date.year }, writable(three, date.year));
    }
    // Without an offset it is written as it is, as in UTC, which skips no time. A time that the clock
    // of the zone skips is then refused.
    const at = TEXT.exec(pasted)?.[5] ? zone : 'UTC';
    const moment = momentOfText(pasted, at);
    if (moment === null) return;
    const wall = wallOf(moment, at);
    return writeDateTime(wall, writable(fields, +wall.slice(0, 4)));
  };

/** The name of a zone, also for the one of the device. */
export const zoneName = (zone: string): string =>
  zone === 'local' ? new Intl.DateTimeFormat().resolvedOptions().timeZone : zone;
