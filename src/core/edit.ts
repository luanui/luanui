import { pad } from './calendar-date';
import { type Field, splitText, writable, writeText } from './format';

export interface Edit {
  text: string;
  caret: number;
}

/** Digits of each field, with the cursor at `offset` inside the field `index`. */
interface Draft {
  parts: string[];
  index: number;
  offset: number;
}

const ISO = /^\s*(\d{4})-(\d\d)-(\d\d)\s*$/;
// An hour of 12 with its half of the day, such as "5:00 PM".
const HALF =
  /(?<![\d:])(1[0-2]|0?[1-9])(:[0-5]\d(?::[0-5]\d)?)\s*([ap])\.?(?:m\.?)?(?![\p{L}\p{N}])/giu;

/** Writes the times that have their half of the day as times of 24 hours. */
export const to24 = (text: string): string =>
  text.replace(HALF, (_, hour, rest, half) => {
    return pad((+hour % 12) + (/p/i.test(half) ? 12 : 0), 2) + rest;
  });

/** A field of 24 hours writes the hour that was meant, instead of dropping its half. */
const in24Hours = (text: string, fields: Field[]): string =>
  fields.some((field) => field.kind === 'H') ? to24(text) : text;

function locate(parts: string[], fields: Field[], position: number): Draft {
  let index = 0;
  let start = 0;
  while (
    index < fields.length - 1 &&
    position >= start + parts[index].length + (fields[index].after.length || 1)
  ) {
    start += parts[index].length + fields[index].after.length;
    index++;
  }
  return { parts, index, offset: Math.min(position - start, parts[index].length) };
}

function insert(draft: Draft, added: string, fields: Field[]): void {
  const { parts } = draft;
  for (const char of added) {
    const size = fields[draft.index].size;
    const part = parts[draft.index];
    if (/\d/.test(char)) {
      if (draft.offset === size && draft.index < fields.length - 1) {
        draft.index++;
        draft.offset = 0;
      }
      // Digits after the half of the day are of another time, which must not mix with this one.
      if (fields[draft.index].kind === 'a') break;
      if (draft.offset === size) continue;
      const current = parts[draft.index];
      // A full field has no room, so the digit takes the place of the next one.
      const full = current.length === fields[draft.index].size;
      parts[draft.index] =
        current.slice(0, draft.offset) + char + current.slice(draft.offset + (full ? 1 : 0));
      draft.offset++;
    } else if (/[ap]/i.test(char)) {
      // The half of the day is written whole, from the field itself or from the one before it.
      if (fields[draft.index].kind !== 'a') {
        if (fields[draft.index + 1]?.kind !== 'a' || !draft.offset) continue;
        parts[draft.index] = part.padStart(size, '0');
        draft.index++;
      }
      parts[draft.index] = char.toUpperCase() + 'M';
      draft.offset = 2;
    } else if (/[^\p{L}\p{N}]/u.test(char) && draft.index < fields.length - 1) {
      if (!draft.offset || draft.offset < part.length) continue;
      if (part.length < size) {
        if (size > 2 || part === '0') continue;
        parts[draft.index] = '0' + part;
      }
      draft.index++;
      draft.offset = 0;
    }
  }
}

/** Writes a pasted text that is a whole value, or gives nothing when it is not one. */
export type WholeText = (pasted: string, fields: Field[]) => string | undefined;

export const isoDate: WholeText = (pasted, fields) => {
  const match = ISO.exec(pasted);
  return match
    ? writeText({ year: +match[1], month: +match[2], day: +match[3] }, writable(fields, +match[1]))
    : undefined;
};

/**
 * Formats the text after a change made by the user.
 *
 * @param previous Text before the change, as returned by this function
 * @param raw Text after the change, as left by the browser
 * @param caret Cursor position in `raw`
 * @param forward Whether the user erased what comes after the cursor
 * @param pasted Whether the text may have arrived at once, even if it adds one character or none
 */
export function editText(
  previous: string,
  raw: string,
  caret: number,
  fields: Field[],
  forward: boolean,
  whole: WholeText,
  pasted?: boolean,
): Edit {
  // Finds what was removed from the previous text and what was added in its place.
  let start = 0;
  let end = previous.length - (raw.length - caret);
  if (end < 0 || previous.slice(end) !== raw.slice(caret)) {
    end = previous.length;
    caret = raw.length;
  }
  while (start < end && start < caret && previous[start] === raw[start]) start++;
  const removed = previous.slice(start, end);
  let added = raw.slice(start, caret);
  let full = raw;
  if (added.length > 1) {
    added = in24Hours(added, fields);
    full = in24Hours(raw, fields);
  }

  // Pasting over everything may keep the first characters, so `added` may not have the whole date.
  // What is typed one character at a time is never completed, even when it already reads as a value.
  const text =
    (pasted || added.length > 1) &&
    ((caret === raw.length && whole(full, fields)) || whole(added, fields));
  if (text) return { text, caret: text.length };

  const empty = fields.map(() => '');
  const complete: Draft = { parts: empty, index: 0, offset: 0 };
  insert(complete, added, fields);
  let draft = complete;
  if (!complete.parts.every((part, index) => part.length === fields[index].size)) {
    // Erased digits leave their field shorter, so the other fields keep their place.
    const erased =
      previous.slice(0, start) + removed.replace(/[\dAPM]/g, '_') + previous.slice(end);
    const parts = splitText(previous, fields);
    draft = locate(parts, fields, start);
    let at = 0;
    draft.parts = parts.map((part, index) => {
      const kept = erased.slice(at, at + part.length).replace(/_/g, '');
      at += part.length + fields[index].after.length;
      return kept;
    });
    if (!added && !/[\dAPM]/.test(removed)) {
      // Only a separator was erased, so the digit next to it goes instead.
      if (forward && draft.index < fields.length - 1) {
        draft.index++;
        draft.offset = 0;
      } else if (!forward && draft.offset) draft.offset--;
      const part = draft.parts[draft.index];
      draft.parts[draft.index] = part.slice(0, draft.offset) + part.slice(draft.offset + 1);
    }
    // Half of a half of the day means nothing.
    draft.parts = draft.parts.map((part, index) =>
      fields[index].kind === 'a' && part.length < 2 ? '' : part,
    );
    insert(draft, added, fields);
  }

  let last = added ? draft.index : 0;
  draft.parts.forEach((part, index) => {
    if (part && index > last) last = index;
  });
  let written = '';
  let position = 0;
  for (let index = 0; index <= last; index++) {
    const part = draft.parts[index];
    if (index === draft.index) position = written.length + Math.min(draft.offset, part.length);
    written += part;
    if (index < last) written += fields[index].after;
  }
  if (draft.index > last) position = written.length;
  return { text: written, caret: position };
}
