// Where things go in the Schedule. Times here are minutes from the midnight of a column, as the clock
// shows them, and days are `yyyy-MM-dd`.
import type { WorkingDay } from './types';

export interface Span {
  from: number;
  to: number;
}

/** Places spans that overlap side by side: the lane of each one and how many its group needs. */
export function lanesOf(spans: Span[]): { lane: number; lanes: number }[] {
  const places = spans.map(() => ({ lane: 0, lanes: 1 }));
  const order = spans
    .map((_, index) => index)
    .sort((a, b) => spans[a].from - spans[b].from || spans[b].to - spans[a].to);
  // The group being filled, where each of its lanes ends and where the group ends.
  let group: number[] = [];
  let ends: number[] = [];
  let reach = -Infinity;
  const close = () => group.forEach((index) => (places[index].lanes = ends.length));
  for (const index of order) {
    const { from, to } = spans[index];
    if (from >= reach) {
      close();
      group = [];
      ends = [];
    }
    const free = ends.findIndex((end) => end <= from);
    const lane = free < 0 ? ends.length : free;
    ends[lane] = to;
    places[index].lane = lane;
    group.push(index);
    reach = Math.max(reach, to);
  }
  close();
  return places;
}

/**
 * The part of an appointment inside the visible hours, never shorter than `least`, so it can be read and
 * touched. One entirely outside them stays at the edge.
 */
export function placeOf(start: number, end: number, visible: Span, least: number) {
  const from = Math.max(visible.from, Math.min(start, visible.to - least));
  return {
    from,
    to: Math.min(visible.to, Math.max(end, from + least)),
    before: start < visible.from,
    after: end > visible.to,
  };
}

/** Minutes of `HH:mm`. `24:00` is the end of the day. */
export const minutesOf = (time: string): number => +time.slice(0, 2) * 60 + +time.slice(3, 5);

/** Whether a whole span is worked. Without working hours, everything is. */
export function isWorked(span: Span, hours?: Partial<Record<number, WorkingDay>>, weekday = 0) {
  if (!hours) return true;
  const day = hours[weekday];
  return (
    !!day &&
    span.from >= minutesOf(day.start) &&
    span.to <= minutesOf(day.end) &&
    !day.breaks?.some(
      (pause) => span.from < minutesOf(pause.end) && span.to > minutesOf(pause.start),
    )
  );
}

export const shiftDay = (day: string, amount: number): string =>
  new Date(Date.parse(day) + amount * 86_400_000).toISOString().slice(0, 10);

export const weekdayOf = (day: string): number => new Date(day).getUTCDay();

/** The first day of the week of a region, where 0 is Sunday. */
export function firstDayOf(locale: string): number {
  type Info = { firstDay: number };
  const region = new Intl.Locale(locale) as unknown as { getWeekInfo?(): Info; weekInfo?: Info };
  const info = region.getWeekInfo ? region.getWeekInfo() : region.weekInfo;
  if (info) return info.firstDay % 7;
  // Browsers without this information: the Americas and parts of Asia start on Sunday.
  return /-(US|BR|CA|MX|JP|IL|IN|ZA)\b/.test(locale) ? 0 : 1;
}

export const weekOf = (day: string, first: number): string[] => {
  const start = shiftDay(day, -((weekdayOf(day) - first + 7) % 7));
  return Array.from({ length: 7 }, (_, index) => shiftDay(start, index));
};
