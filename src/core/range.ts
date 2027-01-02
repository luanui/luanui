// A period with a start and an end. Each side is kept as `yyyy-MM-dd`, or with time as ISO text in UTC.
import { parseDate, writeDate } from './calendar-date';
import { type DateCodec, decode, encode, type FormatContext, type MomentCodec } from './codec';
import {
  deliver,
  keptMoment,
  momentOfText,
  parseDateTimeFormat,
  partsOf,
  readDateTime,
  readMoment,
  receive,
  wallOf,
  writeDateTime,
  writeMomentText,
} from './date-time';
import { parseFormat, type ResolveYear, writeText } from './format';
import { languageOf } from './language';
import type { Messages } from './messages';
import type { RangePicking } from './picker';
import { guarded, type Report } from './guard';
import { applyRules, readText, type Reading, type Reason } from './reading';
import { draftOf } from './time';
import { dayIn, startOfDay } from './zone';

export type RangeSide = 'start' | 'end';
export type EndMoment = 'next-day' | 'last-instant' | 'start-of-day';

export interface RangeConfig {
  withTime: boolean;
  format: string;
  locale?: string;
  /** Zone of what is shown and typed, with time. */
  zone: string;
  min?: string;
  max?: string;
  step?: number;
  repeatedTime?: 'first' | 'second';
  kept?: number;
  /** Days found free after a start, until the current task ends. */
  free?: { from: number; at: number; reason?: Reason | null };
  isUnavailable?: (value: string) => boolean;
  unavailableWeekdays?: number[];
  resolveYear?: ResolveYear;
  onError?: Report;
  minDays?: number;
  maxDays?: number;
  allowUnavailable?: boolean;
  valueFormat?: DateCodec & MomentCodec & { calendar?: boolean };
  outputFormat?: DateCodec & MomentCodec & { calendar?: boolean };
  valueZone?: string;
  outputZone?: string;
  endMoment?: EndMoment;
}

export interface Side {
  /** The valid value, or an empty text. */
  value: string;
  reason: Reason | null;
  /** What is complete on screen, also when refused, for the pickers. */
  draft: string;
  ambiguous: boolean;
}

const DAY = 86_400_000;

/** The settings in use, for the formats of the application. */
const contextOf = ({ format, locale, withTime, zone }: RangeConfig): FormatContext => ({
  format,
  locale,
  displayZone: withTime ? zone : undefined,
});

/** The same for a display format, with the moment a side has when it has a time. */
export const shownContext = (value: string, config: RangeConfig): FormatContext => ({
  ...contextOf(config),
  moment: config.withTime ? Date.parse(value) : undefined,
});

const side = (
  value = '',
  reason: Reason | null = null,
  draft = value,
  ambiguous = false,
): Side => ({
  value,
  reason,
  draft,
  ambiguous,
});

const failed: Reading = { value: null, reason: 'failed' };

const dayText = (moment: number, zone: string) => writeDate(dayIn(moment, zone));

/** Reads the text of one field, typed or pasted. */
export function readSide(text: string, config: RangeConfig): Side {
  if (!config.withTime) {
    const fields = parseFormat(config.format, config.resolveYear);
    const reading = guarded(() => readText(text, fields, config), failed, config.onError);
    const written = guarded(
      () => readText(text, fields, { resolveYear: config.resolveYear }).value || '',
      '',
    );
    return side(reading.value || '', reading.reason, written);
  }
  const fields = parseDateTimeFormat(config.format, config.resolveYear);
  // A moment with its offset, pasted or given back by a reset, is kept exactly.
  const exact = /(Z|[+-]\d\d:?\d\d)\s*$/.test(text) ? momentOfText(text, config.zone) : null;
  const reading = exact === null ? readDateTime(text, fields, config) : readMoment(exact, config);
  const value = reading.moment === null ? '' : new Date(reading.moment).toISOString();
  const draft = value
    ? wallOf(Date.parse(value), config.zone)
    : draftOf(text, fields, config.resolveYear);
  return side(value, reading.reason, draft, reading.ambiguous);
}

/** The text of the field for a value. */
export function writeSide(value: string, config: RangeConfig): string {
  if (!value) return '';
  if (!config.withTime) {
    return writeText(parseDate(value)!, parseFormat(config.format, config.resolveYear));
  }
  const fields = parseDateTimeFormat(config.format, config.resolveYear);
  return writeDateTime(wallOf(Date.parse(value), config.zone), fields);
}

/** A value of the application that is kept as it is, judged by the rules. */
export function judgeSide(value: string, config: RangeConfig): Side {
  if (!value) return side();
  if (!config.withTime) {
    return side(value, guarded(() => applyRules(value, config), failed, config.onError).reason);
  }
  const reading = readMoment(Date.parse(value), config);
  return side(value, reading.reason, wallOf(Date.parse(value), config.zone), reading.ambiguous);
}

/** Whether a date without time goes and comes as a moment. */
const isMoment = (codec: RangeConfig['valueFormat']) => !!codec?.writeMoment && !codec.calendar;

/** One side of the value of the application. A value that cannot be read gives `?`. */
function receiveSide(value: unknown, which: RangeSide, config: RangeConfig): string {
  const { valueFormat: codec, valueZone = 'UTC' } = config;
  if (config.withTime) return receive(value, codec, valueZone, contextOf(config));
  if (value === undefined || value === null || value === '') return '';
  if (which === 'end' && isMoment(codec) && (config.endMoment || 'next-day') === 'next-day') {
    const moment = codec!.readMoment(value, valueZone, contextOf(config));
    // The start of the next day belongs to the day before.
    return moment === null ? '?' : dayText(moment - 1, valueZone);
  }
  const date = decode(value, codec, valueZone, contextOf(config));
  return parseDate(date) ? date : '?';
}

/** The value of the application as the values of both sides. */
export function receiveRange(value: unknown, config: RangeConfig): [string, string] {
  if (value === undefined || value === null || value === '') return ['', ''];
  if (typeof value !== 'object') return ['?', '?'];
  const { start, end } = value as Record<RangeSide, unknown>;
  const both: [string, string] = [
    receiveSide(start, 'start', config),
    receiveSide(end, 'end', config),
  ];
  return both.includes('?') ? ['?', '?'] : both;
}

export function deliverSide(value: string, which: RangeSide, config: RangeConfig): unknown {
  if (!value) return null;
  const { outputFormat: codec, outputZone = 'UTC' } = config;
  if (config.withTime) return deliver(Date.parse(value), codec, outputZone, contextOf(config));
  if (which === 'end' && isMoment(codec)) {
    const end = config.endMoment || 'next-day';
    if (end !== 'start-of-day') {
      const next = startOfDay(dayIn(Date.parse(value) + DAY, 'UTC'), outputZone);
      return deliver(end === 'next-day' ? next : next - 1, codec, outputZone, contextOf(config));
    }
  }
  return encode(value, codec, outputZone, contextOf(config));
}

/** What a form sends when the output is neither text nor a number. */
export const standardSide = (value: string, config: RangeConfig): string =>
  config.withTime && value ? writeMomentText(Date.parse(value), config.outputZone || 'UTC') : value;

const dayOfSide = (value: string, config: RangeConfig) =>
  config.withTime ? wallOf(Date.parse(value), config.zone).slice(0, 10) : value;

/** Says why two valid sides are not a period, or `null` when they are. */
export function judgeRange(start: string, end: string, config: RangeConfig): Reason | null {
  const { withTime, minDays, maxDays, unavailableWeekdays, isUnavailable } = config;
  if (withTime ? Date.parse(end) <= Date.parse(start) : end < start) return 'wrong-order';
  const first = dayOfSide(start, config);
  const last = dayOfSide(end, config);
  const days = (Date.parse(last) - Date.parse(first)) / DAY + 1;
  if (minDays && days < minDays) return 'too-short';
  if (maxDays && days > maxDays) return 'too-long';
  // With time, the function of the application speaks of times, so only weekdays count in between.
  const refused = !withTime && isUnavailable;
  if (config.allowUnavailable || !(unavailableWeekdays?.length || refused)) return null;
  // A picker asks about every day after the same start, so each day is looked at only once.
  const from = Date.parse(first);
  let free = config.free;
  if (free?.from !== from) {
    free = config.free = { from, at: from + DAY };
    // The function of the application may answer otherwise later.
    queueMicrotask(() => (config.free = undefined));
  }
  const stop = Date.parse(last);
  while (!free.reason && free.at < stop) {
    const day = new Date(free.at).toISOString().slice(0, 10);
    free.reason = guarded<Reason | null>(
      () =>
        unavailableWeekdays?.includes(new Date(day).getUTCDay()) || (refused && refused(day))
          ? 'unavailable'
          : null,
      'failed',
      config.onError,
    );
    if (!free.reason) free.at += DAY;
  }
  return free.at < stop ? free.reason! : null;
}

/** The text of a side read before, written again with the settings in use. */
export function rewriteSide(value: string, draft: string, text: string, config: RangeConfig) {
  if (value) return writeSide(value, config);
  // What is complete but refused. With time, a draft of only the date is not the whole text.
  if (!draft || (config.withTime && draft.length === 10)) return text;
  return config.withTime
    ? writeDateTime(draft, parseDateTimeFormat(config.format, config.resolveYear))
    : writeSide(draft, config);
}

/** See `keptMoment`. */
export const keptSide = (side: Side, text: string, last?: number) =>
  keptMoment(
    { moment: side.value ? Date.parse(side.value) : null, ambiguous: side.ambiguous },
    text,
    last,
  );

export const partsOfSide = (value: string, config: RangeConfig) =>
  config.withTime ? partsOf(wallOf(Date.parse(value), config.zone)) : parseDate(value)!;

const texts = {
  en: {
    start: 'Start',
    end: 'End',
    'wrong-order': 'The end must come after the start.',
    'too-short': 'This period is too short.',
    'too-long': 'This period is too long.',
  },
  pt: {
    start: 'Início',
    end: 'Fim',
    'wrong-order': 'O fim precisa vir depois do início.',
    'too-short': 'Este período é curto demais.',
    'too-long': 'Este período é longo demais.',
  },
  es: {
    start: 'Inicio',
    end: 'Fin',
    'wrong-order': 'El fin debe ser posterior al inicio.',
    'too-short': 'Este periodo es demasiado corto.',
    'too-long': 'Este periodo es demasiado largo.',
  },
};

export const rangeTexts = (locale?: string) => texts[languageOf(locale)];

/** The names of the fields go along and are never looked up as a reason. */
export const rangeMessages = (locale?: string): Messages => rangeTexts(locale);

export interface RangeChoosing extends RangePicking {
  /** The dates and the names the input has now. */
  update(start: string, end: string, labels: { start: string; end: string }): void;
}

/**
 * Lets a picker choose both dates: the start, and then the end. A date before the start starts again.
 * The one opened from the end keeps the start there is. The days in between are marked before the end is chosen.
 */
export function rangePicking(side: RangeSide): RangeChoosing {
  let from = '';
  let to = '';
  let names = { start: '', end: '' };
  let first = '';
  let hovered = '';
  const mark = (cell: HTMLElement, date: string) => {
    const start = first || from;
    const end = first ? hovered : to;
    cell.toggleAttribute('data-between', !!start && date > start && date < end);
    cell.setAttribute('aria-selected', String(date === start || (date === end && end === to)));
  };
  return {
    update(start, end, labels) {
      from = start;
      to = end;
      names = labels;
    },
    from: () => first,
    // A selected end is named by what it is, whichever is being chosen.
    title: (date) =>
      (date ? date === (first || from) || (!first && date !== to) : !first)
        ? names.start
        : names.end,
    reset() {
      first = side === 'end' ? from : '';
      hovered = first && to;
    },
    mark,
    preview(box, date) {
      if (!first || date === hovered) return;
      hovered = date;
      box
        .querySelectorAll<HTMLElement>('[data-date]')
        .forEach((day) => mark(day.parentElement!, day.dataset.date!));
    },
    pick(date) {
      if (!first || date < first) {
        first = date;
        hovered = '';
        return '';
      }
      const both = `${first}/${date}`;
      // In a picker that stays open, the next date starts another period.
      first = '';
      return both;
    },
  };
}
