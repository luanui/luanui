import type { EntryProps } from '../core/entry';
import type { Addon } from '../core/picker';
import type { Style } from '../core/style';

export type { Addon, Style };

export type NumberReason =
  'incomplete' | 'ambiguous' | 'unreadable' | 'too-precise' | 'below-min' | 'above-max';

export type NumberMessages = Partial<Record<NumberReason, string>>;

export interface NumberInputChange {
  /** Exact decimal text such as "1234.56", or a number. `null` while empty or refused. */
  value: string | number | null;
  reason: NumberReason | null;
  /** What the field shows. */
  text: string;
}

export interface NumberInputProps extends EntryProps {
  value?: string | number | null;
  /** `number` delivers a number, which cannot hold every decimal exactly. */
  deliver?: 'text' | 'number';
  min?: string | number;
  max?: string | number;
  /** Decimal places allowed. Those of the currency by default, or any. */
  decimals?: number;
  /** Accepts negative numbers. */
  negative?: boolean;
  /** Shown beside the field, such as "kg". */
  unit?: string;
  /** Code of a currency, such as "BRL". */
  currency?: string;
  /** Writes thousands separators. On for a currency. */
  thousands?: boolean;
  /** What the up and down arrows add. Without it, they move the cursor. */
  step?: string | number;
  /** The digits enter from the smallest decimal place, as in card machines. */
  fromSmallest?: boolean;
  messages?: NumberMessages;
  onValueChange?: (change: NumberInputChange) => void;
  onChange?: (change: NumberInputChange) => void;
}
