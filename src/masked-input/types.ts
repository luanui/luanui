import type { EntryProps } from '../core/entry';
import type { Addon } from '../core/picker';
import type { Style } from '../core/style';
import type { ShapeRule } from './mask';

export type { Addon, ShapeRule, Style };

export type MaskedReason = 'incomplete' | 'refused' | 'unreadable' | 'failed';

export type MaskedMessages = Partial<Record<MaskedReason, string>>;

export interface MaskedInputChange {
  /** The text, or `null` while it is empty or refused. */
  value: string | null;
  reason: MaskedReason | null;
  /** What the field shows. */
  text: string;
}

export interface MaskedInputProps extends EntryProps {
  /** The text, with or without the fixed characters. */
  value?: string | null;
  /**
   * The shape, or several of them: `0` is a digit, `A` a letter and `*` either. Other characters are
   * fixed, and `\` makes the next one fixed.
   */
  mask: string | string[];
  /** Chooses among several shapes. By default, the shortest that takes what was typed. */
  shape?: ShapeRule;
  /** `masked` delivers the value with the fixed characters. */
  deliver?: 'raw' | 'masked';
  /** Writes letters in uppercase. */
  uppercase?: boolean;
  /**
   * Accepts or refuses a complete text, without the fixed characters. A text is its own message, and
   * `false` uses the built-in one.
   */
  validate?: (value: string) => boolean | string | void;
  /**
   * What is shown while the field is not focused, to hide part of a document. The text may be
   * incomplete or refused.
   */
  displayFormat?: (text: string, value: string) => string;
  messages?: MaskedMessages;
  onValueChange?: (change: MaskedInputChange) => void;
  onChange?: (change: MaskedInputChange) => void;
}
