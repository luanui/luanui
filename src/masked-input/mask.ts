// A text with a fixed shape. The "raw" text is what the person typed, and the "masked" one has the
// fixed characters of the shape around it. Positions of a shape: `0` digit, `A` letter, `*` either.

export interface Slot {
  accepts: RegExp;
  /** Fixed characters written before this position. */
  before: string;
}

export interface Shape {
  slots: Slot[];
  /** Fixed characters after the last position, written once the text is complete. */
  after: string;
}

/** Chooses among several shapes by the raw text, giving the position in the list. */
export type ShapeRule = (raw: string) => number;

export interface Edit {
  raw: string;
  text: string;
  caret: number;
  /** End of the selection, which a change that is not accepted keeps. */
  end?: number;
}

// Only the digits and letters of the basic Latin alphabet, as documents and codes use.
const KINDS: Record<string, RegExp> = { '0': /[0-9]/, A: /[A-Za-z]/, '*': /[0-9A-Za-z]/ };

export function parseShape(pattern: string): Shape {
  const slots: Slot[] = [];
  let fixed = '';
  for (let at = 0; at < pattern.length; at++) {
    const char = pattern[at];
    if (char === '\\') fixed += pattern[++at] || '';
    else if (KINDS[char]) {
      slots.push({ accepts: KINDS[char], before: fixed });
      fixed = '';
    } else fixed += char;
  }
  if (!slots.length) throw new Error(`luanui: the shape "${pattern}" has no position to type in`);
  return { slots, after: fixed };
}

export const parseShapes = (mask: string | string[]): Shape[] =>
  ([] as string[]).concat(mask).map(parseShape);

/** The shape as written, without the marks of fixed characters. */
export const example = (mask: string | string[]): string =>
  ([] as string[]).concat(mask)[0].replace(/\\(.)/g, '$1');

export const fits = (shape: Shape, raw: string): boolean =>
  raw.length <= shape.slots.length &&
  Array.from(raw).every((char, at) => shape.slots[at].accepts.test(char));

/** The shape of a raw text: the one of the rule, or the shortest that takes it. */
export function shapeOf(raw: string, shapes: Shape[], rule?: ShapeRule): Shape {
  if (rule) return shapes[rule(raw)] || shapes[0];
  const bySize = [...shapes].sort((one, other) => one.slots.length - other.slots.length);
  return bySize.find((shape) => fits(shape, raw)) || bySize[bySize.length - 1];
}

/** Adds characters to a raw text, leaving out the ones that do not fit their position. */
export function take(
  raw: string,
  added: string,
  shapes: Shape[],
  rule?: ShapeRule,
  uppercase?: boolean,
): string {
  let result = raw;
  for (const char of added) {
    // Only the letters the shapes take: "ß" in uppercase would turn into two of them.
    const next = result + (uppercase && /[a-z]/.test(char) ? char.toUpperCase() : char);
    if (fits(shapeOf(next, shapes, rule), next)) result = next;
  }
  return result;
}

export function write(raw: string, shape: Shape): string {
  let text = '';
  for (let at = 0; at < raw.length; at++) text += shape.slots[at].before + raw[at];
  return raw.length === shape.slots.length ? text + shape.after : text;
}

/** Cursor position after the first `count` characters of the raw text. */
function position(count: number, shape: Shape): number {
  let at = 0;
  for (let index = 0; index < count; index++) at += shape.slots[index].before.length + 1;
  return at;
}

/** How many characters of the raw text come before a position of the masked text. */
function countAt(at: number, raw: string, shape: Shape): number {
  let count = 0;
  while (count < raw.length && position(count + 1, shape) <= at) count++;
  return count;
}

const PLAIN = /[^0-9A-Za-z]/g;

/** Takes the fixed characters out of a pasted text, so their digits are not taken as typed. */
function strip(pasted: string, shape: Shape): string {
  let rest = pasted;
  let raw = '';
  // A text that fits in the positions may be a number that starts like the fixed characters before
  // them, so these are only left out when written as in the shape, such as with their "+".
  const excess = pasted.replace(PLAIN, '').length > shape.slots.length;
  for (const slot of shape.slots) {
    const fixed = slot.before.replace(PLAIN, '');
    if (fixed && (raw || excess || rest.startsWith(slot.before.split(' ')[0]))) {
      let seen = '';
      let at = 0;
      while (at < rest.length && seen.length < fixed.length) seen += rest[at++].replace(PLAIN, '');
      if (seen === fixed) rest = rest.slice(at);
    }
    const found = Array.from(rest).findIndex((char) => slot.accepts.test(char));
    if (found < 0) break;
    raw += rest[found];
    rest = rest.slice(found + 1);
  }
  return raw + rest;
}

/** Reads a whole text, with or without the fixed characters. */
export function readRaw(
  text: string,
  shapes: Shape[],
  rule?: ShapeRule,
  uppercase?: boolean,
): string {
  // The longest shape with fixed digits or letters says which of them to leave out.
  const marked = [...shapes]
    .sort((one, other) => other.slots.length - one.slots.length)
    .find((shape) => shape.slots.some((slot) => slot.before.replace(PLAIN, '')));
  return take('', marked ? strip(text, marked) : text, shapes, rule, uppercase);
}

/**
 * Reads the value of the application, which may or may not have the fixed characters. Gives `null`
 * when it does not fit, so that nothing of it is cut.
 */
export function readSaved(
  value: string,
  shapes: Shape[],
  rule?: ShapeRule,
  uppercase?: boolean,
): string | null {
  const plain = take('', value, shapes, rule, uppercase);
  if (plain.length === value.length) return plain;
  const raw = readRaw(value, shapes, rule, uppercase);
  const written = write(raw, shapeOf(raw, shapes, rule));
  // With `uppercase`, neither side says much: the fixed letters of a shape may be lowercase.
  const same = uppercase ? written.toUpperCase() === value.toUpperCase() : written === value;
  return same ? raw : null;
}

export interface Change {
  /** Raw and masked text before the change. */
  raw: string;
  text: string;
  /** Text left by the browser, and the cursor in it. */
  value: string;
  caret: number;
  /** The person erased what comes after the cursor. */
  forward: boolean;
  /** How many characters the browser says were put in. */
  typed?: number;
}

/** Formats the text after a change made by the user. */
export function edit(change: Change, shapes: Shape[], rule?: ShapeRule, uppercase?: boolean): Edit {
  const { raw, text, value, forward } = change;
  let { caret } = change;
  // Finds what was removed from the previous text and what was added in its place.
  let start = 0;
  let end = text.length - (value.length - caret);
  if (end < 0 || text.slice(end) !== value.slice(caret)) {
    end = text.length;
    caret = value.length;
  }
  // What was typed over the same characters is still what was typed.
  const limit = caret - (change.typed || 0);
  while (start < end && start < limit && text[start] === value[start]) start++;
  const added = value.slice(start, caret);
  const read = (given: string) => readRaw(given, shapes, rule, uppercase);
  // A saved text that no shape holds is edited from what can be read of it. A key that adds nothing
  // to what can be read changes nothing, so it does not cut the rest.
  if (!raw && text) {
    const next = read(value);
    if (added && (!read(added) || (start === end && next === read(text))))
      return { raw, text, caret: start, end };
    const chosen = shapeOf(next, shapes, rule);
    const at = Math.min(next.length, read(value.slice(0, caret)).length);
    const written = write(next, chosen);
    return {
      raw: next,
      text: written,
      caret: at === next.length ? written.length : position(at, chosen),
    };
  }
  const shape = shapeOf(raw, shapes, rule);
  let from = countAt(start, raw, shape);
  let to = countAt(end, raw, shape);
  // Only fixed characters were erased, so the typed one next to them goes instead.
  if (!added && from === to && start < end) {
    if (forward) to++;
    else from = Math.max(0, from - 1);
  }

  const head = raw.slice(0, from);
  const tail = raw.slice(to);
  // Over everything, the new text is read whole. What the browser kept at its start is part of it,
  // unless what was added brings its own.
  const typed =
    added.length > 1 && !head && !tail
      ? read(added.startsWith(value.slice(0, start)) ? added : value)
      : take(head, added, shapes, rule, uppercase).slice(head.length);
  // A full text has no room, so what is typed takes the place of what follows.
  const longest = Math.max(...shapes.map((item) => item.slots.length));
  const over = Math.max(0, head.length + typed.length + tail.length - longest);
  const rest = tail.slice(over);
  const next = take('', head + typed + rest, shapes, rule, uppercase);
  // Nothing typed fits, or the change would take with it what follows, as in a plate where a
  // digit would move to the place of a letter. The text stays as it was.
  if ((added && !typed) || next.length < head.length + typed.length + rest.length) {
    if (added || end - start > 1) return { raw, text, caret: start, end };
    // Erasing one character still moves the cursor past it.
    const at = forward ? end : start;
    return { raw, text, caret: at, end: at };
  }
  const chosen = shapeOf(next, shapes, rule);
  const at = Math.min(next.length, head.length + typed.length);
  const written = write(next, chosen);
  return {
    raw: next,
    text: written,
    // At the end of a complete text the cursor goes after the last fixed characters.
    caret: at === next.length && typed ? written.length : position(at, chosen),
  };
}
