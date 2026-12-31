// What the pickers and extras need for a date with a time. Only the Date Time Input imports this file,
// so the Date Input does not carry it.
import { isCalendarDate, pad, parseDate } from './calendar-date';
import { partsOf, writeMomentText } from './date-time';
import { type Field, splitText } from './format';
import { languageOf } from './language';
import type { Choice, TimePicking, WheelColumn } from './picker';
import { momentsOf } from './zone';

const builtIn = {
  en: { time: 'Time', hour: 'Hour', minute: 'Minute', half: 'AM or PM', confirm: 'Confirm' },
  pt: { time: 'Hora', hour: 'Hora', minute: 'Minuto', half: 'AM ou PM', confirm: 'Confirmar' },
  es: { time: 'Hora', hour: 'Hora', minute: 'Minuto', half: 'AM o PM', confirm: 'Confirmar' },
};

const textsFor = (locale?: string, custom?: object) => ({
  ...builtIn[languageOf(locale)],
  ...custom,
});

const two = (value: number) => pad(value, 2);

const range = (from: number, to: number, step = 1) =>
  Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, index) => from + index * step);

const divisor = (one: number, other: number): number => (other ? divisor(other, one % other) : one);

/** The parts of the text already complete: `yyyy-MM-dd`, then `THH:mm:ss` when there is a time too. */
export function draftOf(text: string, fields: Field[], century?: (year: number) => number): string {
  const parts = splitText(text, fields);
  const at: Record<string, number> = { s: 0 };
  fields.forEach(({ kind, size }, index) => {
    if (parts[index].length < size) return;
    const number = +parts[index];
    at[kind] = kind === 'y' && size === 2 ? century!(number) : number;
    if (kind === 'a') at.a = parts[index] === 'PM' ? 12 : 0;
  });
  if (!isCalendarDate(at.y, at.M, at.d)) return '';
  const date = `${pad(at.y, 4)}-${two(at.M)}-${two(at.d)}`;
  const hour = at.h === undefined ? at.H : (at.h % 12) + at.a;
  return hour < 24 && at.m < 60 ? `${date}T${two(hour)}:${two(at.m)}:${two(at.s)}` : date;
}

/** Moves one part of a complete reading of the clock. */
function move(wall: string, kind: string, amount: number, step: number): string {
  const [year, month, day, hour, minute, second] = wall.split(/\D/).map(Number);
  const by = (part: string) => (kind === part ? amount : 0);
  const date = new Date(0);
  date.setUTCFullYear(year + by('y'), month - 1 + by('M'), 1);
  const length = new Date(date);
  length.setUTCMonth(length.getUTCMonth() + 1, 0);
  // A month with fewer days keeps the last one.
  date.setUTCDate(Math.min(day, length.getUTCDate()));
  date.setUTCDate(date.getUTCDate() + by('d'));
  date.setUTCHours(
    hour + by('H') + by('h') + by('a') * 12,
    minute + by('m') * step,
    second + by('s'),
  );
  return date.toISOString().slice(0, 19);
}

/** `shown` gives the moment on screen, as ISO text. */
export function timePicking(
  zone: string,
  step: number,
  fields: Field[],
  shown?: () => string | undefined,
): TimePicking {
  const twelve = fields.some((field) => field.kind === 'h');
  const interval = step || 1;
  // The minutes that some hour allows: with a step of 45, also 15 and 30.
  const minutes = divisor(interval, 60);

  return {
    zone,
    now() {
      const clock = new Intl.DateTimeFormat('en-US', {
        timeZone: zone === 'local' ? undefined : zone,
        hourCycle: 'h23',
        hour: 'numeric',
        minute: 'numeric',
      }).formatToParts(new Date());
      const part = (type: string) => +clock.find((item) => item.type === type)!.value;
      // The last allowed time of the day.
      let at = part('hour') * 60 + part('minute');
      at -= at % interval;
      return { H: Math.floor(at / 60), m: at % 60, s: 0 };
    },
    write: ({ H, m, s }: Choice) => `${two(H)}:${two(m)}:${two(s)}`,
    row({ time, locale, custom, chosen, done }) {
      const texts = textsFor(locale, custom);
      const row = document.createElement('div');
      row.className = 'lu-time';
      const label = document.createElement('label');
      // The field of the browser, with its own keyboard and announcements.
      const input = document.createElement('input');
      input.type = 'time';
      input.className = 'lu-time__field';
      input.step = String(interval * 60);
      input.value = time.slice(0, 5);
      input.addEventListener('input', () => {
        if (input.value) chosen(`${input.value}:00`);
      });
      label.append(texts.time, input);
      const confirm = document.createElement('button');
      confirm.type = 'button';
      confirm.className = 'lu-time__confirm';
      confirm.textContent = texts.confirm;
      confirm.addEventListener('click', done);
      row.append(label, confirm);
      return row;
    },
    columns(locale, custom) {
      const texts = textsFor(locale, custom);
      const hour: WheelColumn = twelve
        ? {
            name: 'h',
            label: texts.hour,
            values: range(1, 12),
            read: (choice) => choice.H % 12 || 12,
            write: (choice, value) => {
              choice.H = (value % 12) + (choice.H < 12 ? 0 : 12);
            },
            text: two,
          }
        : {
            name: 'H',
            label: texts.hour,
            values: range(0, 23),
            read: (choice) => choice.H,
            write: (choice, value) => {
              choice.H = value;
            },
            text: two,
          };
      const minute: WheelColumn = {
        name: 'm',
        label: texts.minute,
        values: range(0, 59, minutes),
        read: (choice) => choice.m - (choice.m % minutes),
        write: (choice, value) => {
          choice.m = value;
          choice.s = 0;
        },
        text: two,
      };
      if (!twelve) return [hour, minute];
      const half: WheelColumn = {
        name: 'a',
        label: texts.half,
        values: [0, 1],
        read: (choice) => (choice.H < 12 ? 0 : 1),
        write: (choice, value) => {
          choice.H = (choice.H % 12) + value * 12;
        },
        text: (value) => (value ? 'PM' : 'AM'),
      };
      return [hour, minute, half];
    },
    move(value, text, caret, amount) {
      // There is nothing to move before the date and the time are complete.
      if (!parseDate(value.slice(0, 10)) || value.length === 10) return '';
      const parts = splitText(text, fields);
      let end = 0;
      const index = fields.findIndex((field, at) => {
        end += parts[at].length + field.after.length;
        return caret < end;
      });
      const { kind } = fields[index < 0 ? fields.length - 1 : index];
      const momentsAt = (wall: string) => momentsOf(partsOf(wall), zone);
      let next = move(value, kind, amount, interval);
      // A time that the clock skips is passed over. A date that lands on one takes the hour after.
      const date = 'dMya'.includes(kind);
      while (!momentsAt(next).length) {
        next = move(next, date ? 'H' : kind, date ? 1 : amount, interval);
      }
      // In an hour that the clock shows twice, the arrows stay in the one on screen.
      const now = momentsAt(value);
      const at = now.indexOf(Date.parse(shown?.() || ''));
      const moments = momentsAt(next);
      return now[1] !== undefined && moments[1] !== undefined && at >= 0
        ? writeMomentText(moments[at], zone)
        : next;
    },
  };
}
