import { type CalendarDate, parseDate, writeDate } from './calendar-date';

/** How a date comes from the application, or goes to it. */
export interface DateCodec<Value = unknown> {
  /** Gives `null` when the value is not understood. */
  read(value: Value, zone: string): CalendarDate | null;
  write(date: CalendarDate, zone: string): Value;
}

/** A date that is received as a moment, or delivered as one, uses UTC unless told otherwise. */
const DEFAULT_ZONE = 'UTC';

/** The value of the application as standard text. A value that cannot be read is not a date. */
export function decode(value: unknown, codec?: DateCodec, zone = DEFAULT_ZONE): string {
  if (value === undefined || value === null || value === '') return '';
  if (!codec) return typeof value === 'string' ? value : '?';
  const date = codec.read(value, zone);
  return date ? writeDate(date) : '?';
}

export function encode(iso: string, codec?: DateCodec, zone = DEFAULT_ZONE): unknown {
  if (!iso) return null;
  return codec ? codec.write(parseDate(iso)!, zone) : iso;
}

/** What a form sends: the output when it is text or a number, and standard text otherwise. */
export function formText(output: unknown, iso: string): string {
  return typeof output === 'string' || typeof output === 'number' ? String(output) : iso;
}

/** Compares values by content, because frameworks may wrap the objects they receive. */
export function valueKey(value: unknown): string {
  if (value === undefined || value === null) return '';
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

/** A time of day with no date and no zone. */
export interface TimeParts {
  hour: number;
  minute: number;
  second: number;
}

/** How a time comes from the application, or goes to it. */
export interface TimeCodec<Value = unknown> {
  /** Gives `null` when the value is not understood. */
  readTime(value: Value): TimeParts | null;
  writeTime(time: TimeParts): Value;
}

/** How a date with a time comes from the application, or goes to it. */
export interface MomentCodec<Value = unknown> {
  /** Gives the milliseconds since 1970, or `null` when the value is not understood. */
  readMoment(value: Value, zone: string): number | null;
  writeMoment(moment: number, zone: string): Value;
}
