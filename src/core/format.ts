import { type CalendarDate, pad } from './calendar-date';

export interface Field {
  kind: 'd' | 'M' | 'y';
  size: number;
  /** Separator between this field and the next one. */
  after: string;
}

export type ResolveYear = (twoDigits: number) => number;

const PATTERN = /^(dd|MM|yyyy|yy)([^\p{L}\p{N}]*)(dd|MM|yyyy|yy)([^\p{L}\p{N}]*)(dd|MM|yyyy|yy)$/u;

/** Reads a pattern such as `dd/MM/yyyy`. An invalid pattern is a developer error. */
export function parseFormat(pattern: string, resolveYear?: ResolveYear): Field[] {
  const match = PATTERN.exec(pattern) || [];
  const fields = [1, 3, 5].map((index) => {
    const name = match[index] || '';
    return { kind: name[0], size: name.length, after: match[index + 1] || '' } as Field;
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
    const digits = /^\d*/.exec(text.slice(at, at + field.size))![0];
    at += digits.length;
    if (text.startsWith(field.after, at)) at += field.after.length;
    return digits;
  });
}

export function writeText(date: CalendarDate, fields: Field[]): string {
  const values = { d: date.day, M: date.month, y: date.year };
  return fields
    .map((field) => pad(values[field.kind], field.size).slice(-field.size) + field.after)
    .join('');
}
