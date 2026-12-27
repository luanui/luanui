import { isCalendarDate, parseDate, writeDate } from './calendar-date';
import { type Field, type ResolveYear, splitText } from './format';

export type Reason =
  | 'incomplete'
  | 'impossible'
  | 'before-min'
  | 'after-max'
  | 'unavailable'
  | 'off-interval'
  | 'wrong-order'
  | 'too-short'
  | 'too-long'
  | 'unreadable'
  | 'failed';

/** `value` and `reason` are never both present. Both are `null` when the input is empty. */
export interface Reading {
  value: string | null;
  reason: Reason | null;
}

export interface Rules {
  min?: string;
  max?: string;
  isUnavailable?: (date: string) => boolean;
  /** 0 is Sunday. */
  unavailableWeekdays?: number[];
  resolveYear?: ResolveYear;
}

const refuse = (reason: Reason): Reading => ({ value: null, reason });

export function applyRules(value: string, rules: Rules): Reading {
  if (rules.min && value < rules.min) return refuse('before-min');
  if (rules.max && value > rules.max) return refuse('after-max');
  const { isUnavailable, unavailableWeekdays } = rules;
  if (unavailableWeekdays && unavailableWeekdays.includes(new Date(value).getUTCDay())) {
    return refuse('unavailable');
  }
  if (isUnavailable && isUnavailable(value)) return refuse('unavailable');
  return { value, reason: null };
}

/** A refusal that may end when the application changes its limits. */
export const isRuleReason = (reason: string): boolean =>
  ['before-min', 'after-max', 'off-interval', 'unavailable'].includes(reason);

/** Reads the text typed by the user. */
export function readText(text: string, fields: Field[], rules: Rules): Reading {
  if (!text) return { value: null, reason: null };
  const parts = splitText(text, fields);
  const numbers: Record<string, number> = { d: 0, M: 0, y: 0 };
  for (let index = 0; index < 3; index++) {
    const { kind, size } = fields[index];
    if (parts[index].length < size) return refuse('incomplete');
    const number = +parts[index];
    numbers[kind] = kind === 'y' && size === 2 ? rules.resolveYear!(number) : number;
  }
  if (!isCalendarDate(numbers.y, numbers.M, numbers.d)) return refuse('impossible');
  return applyRules(writeDate({ year: numbers.y, month: numbers.M, day: numbers.d }), rules);
}

/** Reads the value received from the application. */
export function readValue(value: string | null | undefined, rules: Rules): Reading {
  if (!value) return { value: null, reason: null };
  return parseDate(value) ? applyRules(value, rules) : refuse('unreadable');
}
