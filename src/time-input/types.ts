import type { TimeCodec, TimeParts } from '../core/codec';
import type { TimeDisplayFormat } from '../formats/display';
import type { DateInputProps, DateValue } from '../date-input/types';

export type { TimeCodec, TimeDisplayFormat, TimeParts };

/** What the Date Input has and this one does not use. */
type DateOnly =
  | 'value'
  | 'valueFormat'
  | 'outputFormat'
  | 'displayFormat'
  | 'valueZone'
  | 'outputZone'
  | 'unavailableWeekdays'
  | 'resolveYear'
  | 'picker'
  | 'onOpen'
  | 'onClose';

export interface TimeInputProps extends Omit<DateInputProps, DateOnly> {
  /** A time as `HH:mm` or `HH:mm:ss`, unless `valueFormat` says otherwise. */
  value?: DateValue;
  valueFormat?: TimeCodec<DateValue>;
  outputFormat?: TimeCodec<DateValue>;
  displayFormat?: TimeDisplayFormat;
  /** Minutes between allowed times, counted from midnight. */
  step?: number;
}
