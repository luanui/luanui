import type { ResolveYear } from '../core/format';
import type { Messages } from '../core/messages';
import type { Reason } from '../core/reading';

export type { Messages, Reason, ResolveYear };

export interface DateInputChange {
  value: string | null;
  reason: Reason | null;
  text: string;
}

export interface DateInputProps {
  value?: string | null;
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
  onValueChange?: (change: DateInputChange) => void;
  onFocus?: (event: FocusEvent) => void;
  onBlur?: (event: FocusEvent) => void;
}
