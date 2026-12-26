import type { MomentCodec } from '../core/codec';
import type { DateInputChange, DateInputProps, DateValue } from '../date-input/types';

export type { MomentCodec };

export interface DateTimeInputChange extends DateInputChange {
  /** Name of the zone of the screen, such as `America/Sao_Paulo`. */
  zone: string;
  /** The clock shows this time twice on that day. */
  ambiguous: boolean;
}

/** What the Date Input has and this one does not use. */
type DateOnly = 'valueFormat' | 'outputFormat' | 'onValueChange' | 'onChange';

export interface DateTimeInputProps extends Omit<DateInputProps, DateOnly> {
  /** A moment, as ISO text unless `valueFormat` says otherwise. */
  value?: DateValue;
  valueFormat?: MomentCodec<DateValue>;
  outputFormat?: MomentCodec<DateValue>;
  /** Zone of what is shown and typed. The one of the device by default. */
  displayZone?: string;
  /** Minutes between allowed times. */
  step?: number;
  repeatedTime?: 'first' | 'second';
  showZone?: boolean;
  onValueChange?: (change: DateTimeInputChange) => void;
  onChange?: (change: DateTimeInputChange) => void;
}
