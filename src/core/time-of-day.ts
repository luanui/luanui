// A time of day, with no date and no zone. Inside the component it is `HH:mm:ss`.
import { pad } from './calendar-date';
import type { FormatContext, TimeCodec } from './codec';
import { to24 } from './edit';
import { type Field, fieldAt, splitText, writeFields } from './format';
import { languageOf } from './language';
import type { Messages } from './messages';
import type { Reason } from './reading';

export interface TimeReading {
  value: string | null;
  reason: Reason | null;
  /** The time written, also when a rule refuses it. */
  time: string;
}

export interface TimeRules {
  /** Times as `HH:mm`. A minimum after the maximum crosses midnight. */
  min?: string;
  max?: string;
  /** Minutes between allowed times, counted from midnight. */
  step?: number;
  isUnavailable?: (time: string) => boolean;
}

const TOKEN = /(HH|hh|mm|ss|a)([^\p{L}\p{N}]*)/gu;
const SHAPE = /^(Hms?|hms?a)$/;
const TEXT = /^\s*([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d)(?:\.\d+)?)?\s*$/;
const DAY = 86_400;

/** Reads a pattern such as `HH:mm` or `hh:mm:ss a`. */
export function parseTimeFormat(pattern: string): Field[] {
  const tokens = [...pattern.matchAll(TOKEN)];
  const fields = tokens.map(
    ([, name, after]) => ({ kind: name[0], size: name === 'a' ? 2 : name.length, after }) as Field,
  );
  const whole = tokens.map(([token]) => token).join('') === pattern;
  if (!whole || !SHAPE.test(fields.map((field) => field.kind).join(''))) {
    throw new Error(`luanui: invalid time format "${pattern}"`);
  }
  return fields;
}

export function regionalTimeFormat(region?: string): string {
  const { hour12 } = new Intl.DateTimeFormat(region, { hour: 'numeric' }).resolvedOptions();
  return hour12 ? 'hh:mm a' : 'HH:mm';
}

/** Reads `HH:mm` or `HH:mm:ss`. A fraction of a second, as some servers send, is left out. */
export function parseTime(value: unknown): string | null {
  const match = TEXT.exec(String(value));
  return match && `${match[1]}:${match[2]}:${match[3] || '00'}`;
}

export function partsOfTime(time: string) {
  const [hour, minute, second] = time.split(':').map(Number);
  return { hour, minute, second };
}

export const joinTime = ({ hour, minute, second = 0 }: ReturnType<typeof partsOfTime>): string =>
  [hour, minute, second].map((part) => pad(part, 2)).join(':');

/** Standard text, with seconds when the field shows them or they are not zero. */
export const timeText = (time: string, seconds: boolean): string =>
  seconds || !time.endsWith(':00') ? time : time.slice(0, 5);

export function writeTime(time: string, fields: Field[]): string {
  const { hour, minute, second } = partsOfTime(time);
  const half = hour < 12 ? 'AM' : 'PM';
  return writeFields({ H: hour, h: hour % 12 || 12, m: minute, s: second, a: half }, fields);
}

export const secondsOf = (time: string): number => {
  const { hour, minute, second } = partsOfTime(time);
  return hour * 3600 + minute * 60 + second;
};

/** A limit may be written as `9:00`, which would otherwise be left out without a word. */
export const limitTime = (limit: unknown): string | null =>
  parseTime(String(limit).replace(/^(?=\d:)/, '0'));

/** Says why a time cannot be chosen, or `null` when it can. */
export function checkTime(time: string, rules: TimeRules): Reason | null {
  const min = limitTime(rules.min);
  const max = limitTime(rules.max);
  const early = !!min && time < min;
  const late = !!max && time > max;
  if (min && max && min > max) {
    // The range goes around midnight, so only what is between the two limits is outside it.
    if (early && late) return 'before-min';
  } else if (early) return 'before-min';
  else if (late) return 'after-max';
  // A step of 1, the default, is no interval: any second is allowed.
  if (rules.step! > 1 && secondsOf(time) % (rules.step! * 60)) return 'off-interval';
  return rules.isUnavailable?.(time) ? 'unavailable' : null;
}

/** Reads the text typed by the user. */
export function readTime(text: string, fields: Field[], rules: TimeRules): TimeReading {
  const refuse = (reason: Reason | null): TimeReading => ({ value: null, reason, time: '' });
  if (!text) return refuse(null);
  const parts = splitText(text, fields);
  const at: Record<string, number> = { s: 0 };
  for (let index = 0; index < fields.length; index++) {
    const { kind, size } = fields[index];
    if (parts[index].length < size) return refuse('incomplete');
    at[kind] = kind === 'a' ? (parts[index] === 'PM' ? 12 : 0) : +parts[index];
  }
  const twelve = at.h !== undefined;
  const hour = twelve ? (at.h % 12) + at.a : at.H;
  const real = (!twelve || (at.h >= 1 && at.h <= 12)) && hour < 24 && at.m < 60 && at.s < 60;
  if (!real) return refuse('impossible');
  const time = joinTime({ hour, minute: at.m, second: at.s });
  const reason = checkTime(time, rules);
  return { value: reason ? null : time, reason, time };
}

/** The value of the application. A value that cannot be read gives `?`. */
export function receiveTime(value: unknown, codec?: TimeCodec, context?: FormatContext): string {
  if (value === undefined || value === null || value === '') return '';
  if (!codec) return parseTime(value) || '?';
  const parts = codec.readTime(value, context);
  return parts ? joinTime(parts) : '?';
}

export function deliverTime(
  time: string | null,
  seconds: boolean,
  codec?: TimeCodec,
  context?: FormatContext,
): unknown {
  if (!time) return null;
  if (!codec) return timeText(time, seconds);
  const parts = partsOfTime(time);
  return codec.writeTime(parts, { ...context!, parts });
}

/** Writes a pasted time in the pattern of the field. Of a date with a time, only the time is kept. */
export function wholeTime(pasted: string, fields: Field[]): string | undefined {
  const time = parseTime(to24(pasted).replace(/^\s*\d{4}-\d\d-\d\d[T ]([\d:.]+).*/, '$1'));
  return time ? writeTime(time, fields) : undefined;
}

/** Moves the part under the cursor, around midnight. An empty field starts at the time of the device. */
export function moveTime(
  time: string,
  text: string,
  fields: Field[],
  caret: number,
  amount: number,
  step: number,
): string {
  const interval = step || 1;
  if (!time) {
    const now = new Date();
    let minutes = now.getHours() * 60 + now.getMinutes();
    minutes -= minutes % interval;
    return joinTime({ hour: Math.floor(minutes / 60), minute: minutes % 60, second: 0 });
  }
  const { kind } = fieldAt(text, fields, caret);
  const size = interval * 60;
  const unit = { H: 3600, h: 3600, m: size, s: 1, a: 43_200 }[kind as 'H'];
  let wrapped = (((secondsOf(time) + amount * unit) % DAY) + DAY) % DAY;
  if (step > 1) {
    // The new time goes on to an allowed one, counted from midnight. The minutes have moved by a
    // whole interval, so they come back to it, and a time outside goes to the next one inside.
    const up = amount > 0 !== (kind === 'm');
    wrapped = (up ? Math.ceil(wrapped / size) : Math.floor(wrapped / size)) * size;
    if (wrapped >= DAY) wrapped = 0;
  }
  return joinTime({
    hour: Math.floor(wrapped / 3600),
    minute: Math.floor(wrapped / 60) % 60,
    second: wrapped % 60,
  });
}

const texts = {
  en: {
    incomplete: 'Complete the time.',
    impossible: 'This time does not exist.',
    'before-min': 'This time is too early.',
    'after-max': 'This time is too late.',
    unavailable: 'This time is not available.',
    unreadable: 'The saved time could not be read.',
    failed: 'This time could not be processed.',
  },
  pt: {
    incomplete: 'Complete o horário.',
    impossible: 'Este horário não existe.',
    'before-min': 'Este horário é anterior ao permitido.',
    'after-max': 'Este horário é posterior ao permitido.',
    unavailable: 'Este horário não está disponível.',
    unreadable: 'Não foi possível ler o horário salvo.',
    failed: 'Não foi possível processar este horário.',
  },
  es: {
    incomplete: 'Complete la hora.',
    impossible: 'Esta hora no existe.',
    'before-min': 'Esta hora es anterior a la permitida.',
    'after-max': 'Esta hora es posterior a la permitida.',
    unavailable: 'Esta hora no está disponible.',
    unreadable: 'No se pudo leer la hora guardada.',
    failed: 'No se pudo procesar esta hora.',
  },
};

/** The built-in messages that speak of a time instead of a date. */
export const timeMessages = (locale?: string): Messages => texts[languageOf(locale)];
