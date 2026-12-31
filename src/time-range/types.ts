import type { TimeCodec } from '../core/codec';
import type { EntryProps } from '../core/entry';
import type { Messages } from '../core/messages';
import type { Picker } from '../core/picker';
import type { RangeSide } from '../core/range';
import type { Reason } from '../core/reading';
import type { DateValue } from '../date-input/types';
import type { TimeDisplayFormat } from '../formats/display';

export interface TimePeriod {
  start: DateValue;
  end: DateValue;
}

export interface TimeRangeChange {
  /** Both times, only when the period is valid. */
  value: TimePeriod | null;
  reason: Reason | null;
  /** The side with the problem, when it is of one side. */
  field: RangeSide | null;
  text: { start: string; end: string };
}

export interface TimeRangeProps extends EntryProps {
  /** Each time as `HH:mm` or `HH:mm:ss`, unless `valueFormat` says otherwise. */
  value?: TimePeriod | null;
  valueFormat?: TimeCodec<DateValue>;
  outputFormat?: TimeCodec<DateValue>;
  displayFormat?: TimeDisplayFormat;
  /** `HH:mm` or `hh:mm a`, each with optional `:ss`. That of the region by default. */
  format?: string;
  /** Limits of each time. A minimum after the maximum crosses midnight. */
  min?: string;
  max?: string;
  /** Minutes between allowed times, counted from midnight. */
  step?: number;
  isUnavailable?: (time: string) => boolean;
  /** Accepts an end before the start, which is then on the next day. */
  overnight?: boolean;
  /** Length of the period, in minutes. */
  minDuration?: number;
  maxDuration?: number;
  messages?: Messages;
  /** The time lists of the Time Select, such as `timeList()`. */
  picker?: Picker;
  /** Names of each time in a form. A side without its own is sent under `name`. */
  startName?: string;
  endName?: string;
  startLabel?: string;
  endLabel?: string;
  endInputId?: string;
  onValueChange?: (change: TimeRangeChange) => void;
  onChange?: (change: TimeRangeChange) => void;
  /** A list opened or closed. */
  onOpen?: () => void;
  onClose?: () => void;
}
