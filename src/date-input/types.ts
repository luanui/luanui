import type { DateCodec, FormatContext } from '../core/codec';
import type { DisplayFormat } from '../formats/display';
import type { Addon, Picker } from '../core/picker';
import type { ResolveYear } from '../core/format';
import type { Messages } from '../core/messages';
import type { Reason } from '../core/reading';
import type { Style } from '../core/style';

export type { DateCodec, FormatContext, Messages, Reason, ResolveYear, Style };

/** Text by default, or whatever the chosen format uses. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type DateValue = any;

export interface DateInputChange {
  value: DateValue;
  reason: Reason | null;
  text: string;
}

export interface DateInputProps {
  value?: DateValue;
  valueFormat?: DateCodec<DateValue>;
  outputFormat?: DateCodec<DateValue>;
  valueZone?: string;
  outputZone?: string;
  locale?: string;
  displayFormat?: DisplayFormat;
  unavailableWeekdays?: number[];
  picker?: Picker;
  onError?: (error: unknown) => void;
  format?: string;
  placeholder?: string;
  min?: string;
  max?: string;
  isUnavailable?: (date: string) => boolean;
  resolveYear?: ResolveYear;
  size?: 'small' | 'medium' | 'large';
  disabled?: boolean;
  readOnly?: boolean;
  required?: boolean;
  invalid?: boolean;
  name?: string;
  inputId?: string;
  describedBy?: string;
  messages?: Messages;
  rootClass?: string;
  rootStyle?: Style;
  fieldClass?: string;
  fieldStyle?: Style;
  onValueChange?: (change: DateInputChange) => void;
  addons?: Addon[];
  autoFocus?: boolean;
  /** Receives the field, to focus it from the application, and `null` when it is removed. */
  fieldRef?: (field: HTMLInputElement | null) => void;
  onChange?: (change: DateInputChange) => void;
  onOpen?: () => void;
  onClose?: () => void;
  onFocus?: (event: FocusEvent) => void;
  onBlur?: (event: FocusEvent) => void;
}
