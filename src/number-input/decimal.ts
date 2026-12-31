// Exact decimal numbers as text, such as "-1234.50": no digit is lost, as it would be in a number.

export interface Region {
  decimal: string;
  group: string;
}

export type Reading = { plain: string } | { reason: 'ambiguous' | 'unreadable' };

const PLAIN = /^-?\d+(\.\d+)?$/;
// Zero has no sign.
const NEGATIVE_ZERO = /^-0+(\.0+)?$/;
// What separates thousands, besides the dot and the comma.
const SPACES = /[ \u00a0\u2009\u202f'’]+/g;
// After more than three digits, or before anything but three, it is between two numbers.
const JOINED = /(\d[ \u00a0\u2009\u202f'’]+(?!\d{3}(?!\d))|\d{4}[ \u00a0\u2009\u202f'’]+)\d/;

const formatter = (locale: string | undefined, options: Intl.NumberFormatOptions = {}) =>
  new Intl.NumberFormat(locale, { numberingSystem: 'latn', ...options } as typeof options);

export function regionOf(locale?: string): Region {
  const parts = formatter(locale).formatToParts(1234567.8);
  const part = (type: string) => parts.find((item) => item.type === type)!.value;
  return { decimal: part('decimal'), group: part('group') };
}

/** The sign of a currency in a region, where it goes and how many decimal places it has. */
export function currencyOf(currency: string, locale?: string) {
  const format = formatter(locale, { style: 'currency', currency });
  const parts = format.formatToParts(1);
  const at = parts.findIndex((part) => part.type === 'currency');
  return {
    symbol: parts[at].value,
    before: at < parts.findIndex((part) => part.type === 'integer'),
    places: format.resolvedOptions().maximumFractionDigits!,
  };
}

export const placesOf = (plain: string): number => plain.split('.')[1]?.length || 0;

/** The value of the application, or an option such as a minimum. `null` when it is not a number. */
export function plainOf(value: unknown): string | null {
  const text =
    typeof value === 'number'
      ? Number.isFinite(value)
        ? // Adding zero takes the sign of -0.
          (value + 0).toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: 20 })
        : ''
      : String(value);
  return PLAIN.test(text) && !NEGATIVE_ZERO.test(text) ? normal(text) : null;
}

/** Without the zeros that mean nothing before the number, and with one before the separator. */
function normal(text: string): string {
  const negative = text.startsWith('-');
  const [whole, decimals] = text.slice(negative ? 1 : 0).split('.');
  const digits = whole.replace(/^0+/, '') || '0';
  return (negative ? '-' : '') + digits + (decimals ? `.${decimals}` : '');
}

/**
 * The number of a text in the field, which has no thousands separators, or `null` while it is not
 * one yet. A minus before zero may still become a number, such as -0,5.
 */
export function plainOfTyped(text: string, decimal: string): string | null {
  const [whole, decimals = ''] = text.split(decimal);
  if (!/\d/.test(whole + decimals)) return null;
  const sign = whole.startsWith('-') ? '-' : '';
  const plain = normal(`${sign}${whole.slice(sign.length) || '0'}.${decimals}`.replace(/\.$/, ''));
  return NEGATIVE_ZERO.test(plain) ? null : plain;
}

/**
 * What was typed by hand, as the field shows it. A "." or a "," that is not the decimal separator
 * of the region is taken for it, as a keypad may give it. `null` when it may be something else, such
 * as a separator of thousands: the text then has two readings.
 *
 * @param typed Digits, a minus and the separators as they were typed
 * @param places Decimal places allowed, or `undefined` for any
 */
export function readTyped(typed: string, decimal: string, places?: number): string | null {
  const marks = typed.replace(/[-\d]/g, '');
  if (marks.length > 1) return null;
  if (!marks || marks === decimal) return typed;
  const after = typed.split(marks)[1].length;
  const thousands = after === 3 && /^-?[1-9]\d{0,2}\D/.test(typed);
  return thousands || after > (places ?? after) ? null : typed.replace(marks, decimal);
}

export const local = (plain: string, decimal: string): string => plain.replace('.', decimal);

/** With the thousands separators of the region. */
export function grouped(plain: string, locale: string | undefined, region: Region): string {
  const negative = plain.startsWith('-');
  const [whole, decimals] = plain.slice(negative ? 1 : 0).split('.');
  // Formatted as a BigInt, which keeps every digit.
  const written = formatter(locale).format(BigInt(whole));
  return (negative ? '-' : '') + written + (decimals ? region.decimal + decimals : '');
}

/** Every number of `places` decimal places as an integer, to compare and add without loss. */
const scaled = (plain: string, places: number): bigint => {
  const [whole, decimals = ''] = plain.split('.');
  return BigInt(whole + decimals.padEnd(places, '0'));
};

function written(value: bigint, places: number): string {
  const digits = String(value < 0n ? -value : value).padStart(places + 1, '0');
  const at = digits.length - places;
  const plain = digits.slice(0, at) + (places ? `.${digits.slice(at)}` : '');
  return (value < 0n ? '-' : '') + plain;
}

export function compare(one: string, other: string): number {
  const places = Math.max(placesOf(one), placesOf(other));
  const difference = scaled(one, places) - scaled(other, places);
  return difference > 0n ? 1 : difference < 0n ? -1 : 0;
}

export function add(one: string, other: string): string {
  const places = Math.max(placesOf(one), placesOf(other));
  return written(scaled(one, places) + scaled(other, places), places);
}

export const negate = (plain: string): string =>
  written(-scaled(plain, placesOf(plain)), placesOf(plain));

/** The digits typed from the smallest place, as a number with that many places. */
export const shifted = (digits: string, places: number, negative: boolean): string =>
  written(BigInt(digits) * (negative ? -1n : 1n), places);

/** Thousands: up to three digits, then groups of three, or of two as in India. */
const THOUSANDS = /^[1-9]\d{0,2}(( \d{2})* \d{3}|( \d{3})*)$/;

/**
 * A number without what comes with it and does not change it: spaces around it and between
 * thousands, and its unit or currency before or after it. `null` for numbers apart, such as "72 5".
 */
export function bareOf(text: string, marks: string[]): string | null {
  let rest = text.replace(/\u2212/g, '-').trim();
  for (const mark of marks) {
    const literal = mark.replace(/[^\w\s]/g, '\\$&');
    rest = rest.replace(new RegExp(`^(-?)\\s*${literal}|${literal}$`), '$1').trim();
  }
  return JOINED.test(rest) ? null : rest.replace(SPACES, '');
}

/**
 * Reads a text pasted from somewhere else, which may use the separators of another region.
 *
 * @param thousands Whether the field writes thousands separators, which settles a text such as
 * "1.234" in the way of the region
 * @param marks The unit or currency, which may come with the number
 */
export function readPasted(
  pasted: string,
  region: Region,
  thousands: boolean,
  marks: string[] = [],
): Reading {
  const unreadable: Reading = { reason: 'unreadable' };
  const match = /^(-?)([\d.,]*\d[\d.,]*)$/.exec(bareOf(pasted, marks) ?? '');
  if (!match) return unreadable;
  const [, sign, body] = match;
  const separators = body.match(/[.,]/g) || [];
  const last = separators[separators.length - 1];
  let decimal = '';
  if (separators.length && separators.some((item) => item !== last)) {
    decimal = last;
  } else if (separators.length === 1) {
    const [before] = body.split(last);
    const either = /^[1-9]\d{0,2}$/.test(before) && body.length - before.length === 4;
    if (last === region.decimal || !either) decimal = last;
    else if (last !== region.group || !thousands) return { reason: 'ambiguous' };
  }
  const parts = decimal ? body.split(decimal) : [body];
  if (parts.length > 2) return unreadable;
  const [whole, decimals = ''] = parts;
  if (/[.,]/.test(whole) && !THOUSANDS.test(whole.replace(/[.,]/g, ' '))) return unreadable;
  const plain = `${sign}${whole.replace(/[.,]/g, '') || '0'}${decimals && `.${decimals}`}`;
  return NEGATIVE_ZERO.test(plain) ? unreadable : { plain: normal(plain) };
}
