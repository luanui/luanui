import type { EndMoment, RangeSide } from '../core/range';
import type { DateInputProps, DateValue, Reason } from '../date-input/types';
import type { DateTimeInputProps } from '../date-time-input/types';

export type { EndMoment, RangeSide };

export interface DateRange {
  start: DateValue;
  end: DateValue;
}

export interface DateRangeInputChange {
  /** Both sides, only when both are valid. */
  value: DateRange | null;
  reason: Reason | null;
  /** The side with the problem, when it is of one side. */
  field: RangeSide | null;
  text: { start: string; end: string };
  /** With time, the name of the zone of the screen. */
  zone?: string;
  /** With time, whether the clock shows one of the times twice. */
  ambiguous?: boolean;
}

/** What the single inputs have and this one does not use. */
type Own = 'value' | 'onValueChange' | 'onChange' | 'name' | 'valueFormat' | 'outputFormat';

export interface DateRangeInputProps extends Omit<DateInputProps, Own> {
  value?: DateRange | null;
  /** Dates with time instead of dates. */
  withTime?: boolean;
  valueFormat?: DateTimeInputProps['valueFormat'] | DateInputProps['valueFormat'];
  outputFormat?: DateTimeInputProps['outputFormat'] | DateInputProps['outputFormat'];
  displayZone?: string;
  step?: number;
  repeatedTime?: 'first' | 'second';
  showZone?: boolean;
  /** Days of the period, counting the first and the last. */
  minDays?: number;
  maxDays?: number;
  /** Accepts a period that crosses unavailable days. */
  allowUnavailable?: boolean;
  /** How an end date goes and comes as a moment. */
  endMoment?: EndMoment;
  startName?: string;
  endName?: string;
  startLabel?: string;
  endLabel?: string;
  endInputId?: string;
  onValueChange?: (change: DateRangeInputChange) => void;
  onChange?: (change: DateRangeInputChange) => void;
}
