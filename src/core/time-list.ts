// The times offered by the Time Select, as `HH:mm:ss`.
import { guarded, type Report } from './guard';
import { languageOf } from './language';
import type { Reason } from './reading';
import { joinTime, parseTime, partsOfTime } from './time-of-day';

const need = (value: string): string => {
  const time = parseTime(value);
  if (!time) throw new Error(`luanui: invalid time "${value}"`);
  return time;
};

const minutesOf = (time: string): number => {
  const { hour, minute } = partsOfTime(time);
  return hour * 60 + minute;
};

export interface TimeRange {
  start?: string;
  end?: string;
  /** Minutes between the times. 30 without one. */
  step?: number;
  /** A list of the application, used instead of the other three. */
  times?: string[];
}

export function listTimes({ start, end, step, times }: TimeRange): string[] {
  if (times) return times.map(need);
  const from = minutesOf(need(start || '00:00'));
  let to = minutesOf(need(end || '23:59'));
  // A start after the end goes around midnight.
  if (to < from) to += 1440;
  const interval = Math.max(1, Math.floor(step || 30));
  const list: string[] = [];
  for (let at = from; at <= to; at += interval) {
    list.push(joinTime({ hour: Math.floor(at / 60) % 24, minute: at % 60, second: 0 }));
  }
  return list;
}

/**
 * Finds the first time that starts with what was typed in one go, such as `230p` for `02:30 PM`. One
 * or two digits are the hour as written first: `10` is `10:00`, not `01:00`.
 */
export function typeAhead(): (texts: string[], key: string) => number {
  let typed = '';
  let last = 0;
  return (all, key) => {
    typed = (Date.now() - last > 1000 ? '' : typed) + key.toLowerCase();
    last = Date.now();
    // Digits and half of the day, without separators.
    const times = all.map((text) => text.toLowerCase().replace(/[^\dap]/g, ''));
    const written = times.findIndex((time) => typed.length < 3 && time.startsWith(typed));
    if (written >= 0) return written;
    // Also without the leading zero.
    return times.findIndex(
      (time) => time.startsWith(typed) || time.replace(/^0/, '').startsWith(typed),
    );
  };
}

const texts = {
  en: { label: 'Time', empty: 'No times available.' },
  pt: { label: 'Horário', empty: 'Nenhum horário disponível.' },
  es: { label: 'Hora', empty: 'No hay horarios disponibles.' },
};

export const listTexts = (locale?: string) => texts[languageOf(locale)];

/** Why the function of the application refuses a time. Some frameworks would take a direct call for an event. */
export const unavailableReason = (
  time: string,
  rule?: (time: string) => boolean,
  onError?: Report,
): Reason | null =>
  guarded<Reason | null>(() => (rule && rule(time) ? 'unavailable' : null), 'failed', onError);
