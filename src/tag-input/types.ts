import type { LookupRecord } from '../core/lookup';
import type { ChooserProps } from '../lookup/types';

export type TagReason = 'too-few' | 'unavailable' | 'failed';
/** Why something was not added. */
export type TagRefusal = 'duplicate' | 'too-many' | 'refused';

export interface Tag {
  label: string;
  /** `null` for a new word, or for an identifier that was not found. */
  record: LookupRecord | null;
  /** A word the person typed, which is not a record. */
  isNew: boolean;
}

export interface TagChange {
  /**
   * Identifiers, or records with `deliver="record"`. A new word is text with `allow="words"`, and
   * `{ new: text }` with `allow="both"`.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  value: any[];
  tags: Tag[];
  reason: TagReason | null;
  /** Text still in the field. */
  text: string;
}

export interface TagInputProps extends ChooserProps {
  /** Identifiers, records, or words. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  value?: any[];
  /** Records only (default), new words only, or both. */
  allow?: 'records' | 'words' | 'both';
  /** Refuses a new word when it returns `false`. */
  accept?: (text: string) => boolean;
  min?: number;
  max?: number;
  /** Characters that end a new word and split pasted text. A comma by default, and a line always. */
  separators?: string[];
  /** Tags shown while the input is not in use. The others are counted. */
  maxVisible?: number;
  /** Content of each tag. */
  renderTag?: (record: LookupRecord, state: { isNew: boolean }) => Node | string;
  onValueChange?: (change: TagChange) => void;
  onChange?: (change: TagChange) => void;
  onAdd?: (tag: Tag) => void;
  onRemove?: (tag: Tag) => void;
  onRefuse?: (refusal: { text: string; reason: TagRefusal }) => void;
}
