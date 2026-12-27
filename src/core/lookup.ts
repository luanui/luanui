// How records are read, found and shown. No record is changed.

/** An item of the application: an object, or a plain text or number. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type LookupRecord = any;

type Field<Value> = string | ((record: LookupRecord) => Value);

/** Where each part of a record is. A name of property, or a function. */
export interface LookupFields {
  id?: Field<string | number>;
  label?: Field<string>;
  details?: Field<string>;
  group?: Field<string>;
  disabled?: Field<boolean>;
}

export interface Accessors {
  id(record: LookupRecord): string | number;
  label(record: LookupRecord): string;
  details(record: LookupRecord): string;
  group(record: LookupRecord): string;
  disabled(record: LookupRecord): boolean;
}

export interface SearchQuery {
  text: string;
  /** Starts at 0. */
  page: number;
  size: number;
  /** Aborted when the result is no longer needed. */
  signal: AbortSignal;
  /** Of the sub-search, by name. */
  filters: Record<string, unknown>;
  /** Records chosen in the previous steps of the sub-search, by name. */
  steps: Record<string, LookupRecord>;
}

/** A list alone means that there are no more. */
export type SearchResult = LookupRecord[] | { records: LookupRecord[]; more?: boolean };

export type Search = (query: SearchQuery) => SearchResult | Promise<SearchResult>;

const isPlain = (record: LookupRecord) => typeof record !== 'object' || record === null;

function read(record: LookupRecord, field: Field<unknown> | undefined, names: string[]): unknown {
  if (typeof field === 'function') return field(record);
  if (field) return record[field];
  return record[names.find((name) => record[name] !== undefined) || names[0]];
}

export function accessors(fields: LookupFields = {}): Accessors {
  const id = (record: LookupRecord) =>
    isPlain(record) ? record : (read(record, fields.id, ['id', 'value']) as string | number);
  const text = (record: LookupRecord, field: Field<unknown> | undefined, names: string[]) =>
    isPlain(record) ? '' : String(read(record, field, names) ?? '');
  return {
    id,
    label: (record) =>
      isPlain(record)
        ? String(record)
        : text(record, fields.label, ['label', 'name']) || String(id(record)),
    details: (record) => text(record, fields.details, ['details']),
    group: (record) => text(record, fields.group, ['group']),
    disabled: (record) => !isPlain(record) && !!read(record, fields.disabled, ['disabled']),
  };
}

/** An identifier as text, to compare a number with the same number written. */
export const keyOf = (id: unknown): string => (id === null || id === undefined ? '' : String(id));

/** Without case and accents. */
export const fold = (text: string): string =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Where the searched text is in a name, ignoring case and accents. */
export function matchRange(label: string, text: string): [number, number] | null {
  const wanted = fold(text);
  let folded = '';
  // Position in the name of each letter of the folded one.
  const from: number[] = [];
  let at = 0;
  for (const letter of label) {
    const plain = fold(letter);
    for (let index = 0; index < plain.length; index++) from.push(at);
    folded += plain;
    at += letter.length;
  }
  from.push(at);
  const start = wanted ? folded.indexOf(wanted) : -1;
  return start < 0 ? null : [from[start], from[start + wanted.length]];
}

/** Searches a list the application already has, one part at a time. */
export function searchList(
  records: LookupRecord[],
  matches: (record: LookupRecord, text: string) => boolean,
  { text, page, size }: { text: string; page: number; size: number },
): { records: LookupRecord[]; more: boolean } {
  const found = text ? records.filter((record) => matches(record, text)) : records;
  const end = (page + 1) * size;
  return { records: found.slice(page * size, end), more: found.length > end };
}

/** The items of a pasted or typed list. A line always separates. */
export function splitList(text: string, separators: string[]): string[] {
  return separators
    .reduce((parts, separator) => parts.flatMap((part) => part.split(separator)), [text])
    .flatMap((part) => part.split(/\r?\n/))
    .map((part) => part.trim())
    .filter(Boolean);
}
