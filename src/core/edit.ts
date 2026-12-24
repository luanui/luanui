import { type Field, splitText, writeText } from './format';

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

function locate(parts: string[], fields: Field[], position: number): Draft {
  let index = 0;
  let start = 0;
  while (index < 2 && position >= start + parts[index].length + (fields[index].after.length || 1)) {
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
      if (draft.offset === size) {
        if (draft.index === 2) continue;
        draft.index++;
        draft.offset = 0;
      }
      const current = parts[draft.index];
      // A full field has no room, so the digit takes the place of the next one.
      const full = current.length === fields[draft.index].size;
      parts[draft.index] =
        current.slice(0, draft.offset) + char + current.slice(draft.offset + (full ? 1 : 0));
      draft.offset++;
    } else if (/[^\p{L}\p{N}]/u.test(char) && draft.index < 2) {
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

/**
 * Formats the text after a change made by the user.
 *
 * @param previous Text before the change, as returned by this function
 * @param raw Text after the change, as left by the browser
 * @param caret Cursor position in `raw`
 * @param forward Whether the user erased what comes after the cursor
 */
export function editText(
  previous: string,
  raw: string,
  caret: number,
  fields: Field[],
  forward: boolean,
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
  const added = raw.slice(start, caret);

  // Pasting over everything may keep the first characters, so `added` may not have the whole date.
  const pasted = caret === raw.length && ISO.test(raw) ? raw : added;
  const iso = ISO.exec(pasted);
  if (iso) {
    const text = writeText({ year: +iso[1], month: +iso[2], day: +iso[3] }, fields);
    return { text, caret: text.length };
  }

  const complete: Draft = { parts: ['', '', ''], index: 0, offset: 0 };
  insert(complete, added, fields);
  let draft = complete;
  if (!complete.parts.every((part, index) => part.length === fields[index].size)) {
    // Erased digits leave their field shorter, so the other fields keep their place.
    const erased = previous.slice(0, start) + removed.replace(/\d/g, '_') + previous.slice(end);
    const parts = splitText(previous, fields);
    draft = locate(parts, fields, start);
    let at = 0;
    draft.parts = parts.map((part, index) => {
      const kept = erased.slice(at, at + part.length).replace(/_/g, '');
      at += part.length + fields[index].after.length;
      return kept;
    });
    if (!added && !/\d/.test(removed)) {
      // Only a separator was erased, so the digit next to it goes instead.
      if (forward && draft.index < 2) {
        draft.index++;
        draft.offset = 0;
      } else if (!forward && draft.offset) draft.offset--;
      const part = draft.parts[draft.index];
      draft.parts[draft.index] = part.slice(0, draft.offset) + part.slice(draft.offset + 1);
    }
    insert(draft, added, fields);
  }

  let last = added ? draft.index : 0;
  draft.parts.forEach((part, index) => {
    if (part && index > last) last = index;
  });
  let text = '';
  let position = 0;
  for (let index = 0; index <= last; index++) {
    if (index === draft.index) position = text.length + draft.offset;
    text += draft.parts[index];
    if (index < last) text += fields[index].after;
  }
  if (draft.index > last) position = text.length;
  return { text, caret: position };
}
