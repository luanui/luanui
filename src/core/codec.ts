import { type CalendarDate, parseDate, writeDate } from './calendar-date';

/** What a format of the application receives besides the value. */
export interface FormatContext {
  /** Typing format of the input, such as `dd/MM/yyyy`. */
  format: string;
  locale?: string;
  /** Zone of what is shown and typed, in an input with time. */
  displayZone?: string;
  /** The parts of the value, when it goes out. */
  parts?: Partial<CalendarDate & TimeParts>;
  /** The exact moment, in milliseconds since 1970, when there is one. */
  moment?: number;
}

/** How a date comes from the application, or goes to it. */
export interface DateCodec<Value = unknown> {
  /** Gives `null` when the value is not understood. */
  read(value: Value, zone: string, context?: FormatContext): CalendarDate | null;
  write(date: CalendarDate, zone: string, context?: FormatContext): Value;
}

/** A date that is received as a moment, or delivered as one, uses UTC unless told otherwise. */
const DEFAULT_ZONE = 'UTC';

/** The value of the application as standard text. A value that cannot be read is not a date. */
export function decode(
  value: unknown,
  codec?: DateCodec,
  zone = DEFAULT_ZONE,
  context?: FormatContext,
): string {
  if (value === undefined || value === null || value === '') return '';
  if (!codec) return typeof value === 'string' ? value : '?';
  const date = codec.read(value, zone, context);
  return date ? writeDate(date) : '?';
}

export function encode(
  iso: string,
  codec?: DateCodec,
  zone = DEFAULT_ZONE,
  context?: FormatContext,
): unknown {
  if (!iso) return null;
  if (!codec) return iso;
  const date = parseDate(iso)!;
  return codec.write(date, zone, { ...context!, parts: date });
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

/** How long after the last delivery what was delivered may still be written back. */
const ECHO_TIME = 10_000;

/**
 * What was delivered and may still come back as an echo. After a while only the empty value may:
 * taken as new, it would erase what is being written.
 */
export const stillOwed = <Key>(owed: Key[], since = 0): Key[] =>
  Date.now() - since < ECHO_TIME ? owed : owed.filter((key) => !key);

/** A time of day with no date and no zone. */
export interface TimeParts {
  hour: number;
  minute: number;
  second: number;
}

/** How a time comes from the application, or goes to it. */
export interface TimeCodec<Value = unknown> {
  /** Gives `null` when the value is not understood. */
  readTime(value: Value, context?: FormatContext): TimeParts | null;
  writeTime(time: TimeParts, context?: FormatContext): Value;
}

/** How a date with a time comes from the application, or goes to it. */
export interface MomentCodec<Value = unknown> {
  /** Gives the milliseconds since 1970, or `null` when the value is not understood. */
  readMoment(value: Value, zone: string, context?: FormatContext): number | null;
  writeMoment(moment: number, zone: string, context?: FormatContext): Value;
}
