import { type CalendarDate, pad } from './calendar-date';
import { guarded } from './guard';

export interface Field {
  /** Day, month, year, hour of 24 and of 12, minute, second and half of the day. */
  kind: 'd' | 'M' | 'y' | 'H' | 'h' | 'm' | 's' | 'a';
  size: number;
  /** Separator between this field and the next one. */
  after: string;
  /** Rule of a year of two digits. */
  century?: ResolveYear;
}

export type ResolveYear = (twoDigits: number) => number;

const PATTERN = /^(dd|MM|yyyy|yy)([^\p{L}\p{N}]*)(dd|MM|yyyy|yy)([^\p{L}\p{N}]*)(dd|MM|yyyy|yy)$/u;

/** Reads a pattern such as `dd/MM/yyyy`. An invalid pattern is a developer error. */
export function parseFormat(pattern: string, resolveYear?: ResolveYear): Field[] {
  const match = PATTERN.exec(pattern) || [];
  const fields = [1, 3, 5].map((index) => {
    const name = match[index] || '';
    const century = name === 'yy' ? resolveYear : undefined;
    return { kind: name[0], size: name.length, after: match[index + 1] || '', century } as Field;
  });
  if (new Set(fields.map((field) => field.kind)).size < 3) {
    throw new Error(`luanui: invalid date format "${pattern}"`);
  }
  if (!resolveYear && fields.some((field) => field.kind === 'y' && field.size === 2)) {
    throw new Error(`luanui: the date format "${pattern}" needs resolveYear`);
  }
  return fields;
}

/** Numeric pattern used in a region, or in the region of the device. */
export function regionalFormat(region?: string): string {
  const names: Record<string, string> = { day: 'dd', month: 'MM', year: 'yyyy' };
  return new Intl.DateTimeFormat(region, {
    calendar: 'gregory',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
    .formatToParts(0)
    .map((part) => names[part.type] || part.value.replace(/[\p{L}\p{N}\p{Cf}]/gu, ''))
    .join('')
    .replace(/^[^dMy]+|[^dMy]+$/g, '');
}

/** Digits of each field. A field may be short when a separator follows it. */
export function splitText(text: string, fields: Field[]): string[] {
  let at = 0;
  return fields.map((field) => {
    const allowed = field.kind === 'a' ? /^([AP]M)?/ : /^\d*/;
    const digits = allowed.exec(text.slice(at, at + field.size))![0];
    at += digits.length;
    if (text.startsWith(field.after, at)) at += field.after.length;
    return digits;
  });
}

/** The field the cursor is in, from the parts of the text. */
export function fieldAt(text: string, fields: Field[], caret: number): Field {
  const parts = splitText(text, fields);
  let end = 0;
  const found = fields.find((field, at) => {
    end += parts[at].length + field.after.length;
    return caret < end;
  });
  return found || fields[fields.length - 1];
}

export function writeFields(values: Record<string, number | string>, fields: Field[]): string {
  return fields
    .map(({ kind, size, after }) => {
      // A size of 0 writes nothing, as no number here is longer than 9 digits.
      return pad(values[kind] as number, size).slice(-size || 9) + after;
    })
    .join('');
}

/**
 * For a date the user chose or pasted. A year that two digits cannot stand for is left out, so the
 * date is refused instead of becoming another one.
 */
export const writable = (fields: Field[], year: number): Field[] =>
  fields.map((field) =>
    // A rule that fails leaves the year written, and is told when it is read.
    field.century && guarded(() => field.century!(year % 100), year) !== year
      ? { ...field, size: 0 }
      : field,
  );

/**
 * What a picker may offer. A year of two digits stands for one of a hundred years, and no other can
 * be held by the field.
 */
export function yearLimits(
  fields: Field[],
  check: (value: string) => string | null,
  min?: string,
  max?: string,
) {
  const century = fields.find((field) => field.century)?.century;
  // A rule that fails limits nothing here. It is told when a typed year is read.
  guarded(() => {
    if (!century) return;
    const years = Array.from({ length: 100 }, (_, index) => century(index));
    const first = `${Math.min(...years)}-01-01`;
    const last = `${Math.max(...years)}-12-31`;
    if (!(min! > first)) min = first;
    if (!(max! < last)) max = last;
  }, undefined);
  return {
    min,
    max,
    check: (value: string) => {
      const day = value.slice(0, 10);
      // A picker only shows as unavailable what could not be checked.
      try {
        return day < min! ? 'before-min' : day > max! ? 'after-max' : check(value);
      } catch {
        return 'failed';
      }
    },
  };
}

export const writeText = (date: CalendarDate, fields: Field[]): string =>
  writeFields({ d: date.day, M: date.month, y: date.year }, fields);
