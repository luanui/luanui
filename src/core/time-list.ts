// The times offered by the Time Select, as `HH:mm:ss`.
import { languageOf } from './language';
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

const texts = {
  en: { label: 'Time', empty: 'No times available.' },
  pt: { label: 'Horário', empty: 'Nenhum horário disponível.' },
  es: { label: 'Hora', empty: 'No hay horarios disponibles.' },
};

export const listTexts = (locale?: string) => texts[languageOf(locale)];

/** Calls the function of the application. Some frameworks would take a direct call for an event. */
export const isRefused = (time: string, rule?: (time: string) => boolean): boolean =>
  !!rule && rule(time);
