import type { Picker } from '../core/picker';
import type { TimeInputProps } from '../time-input/types';

export interface TimeSelectProps extends Omit<TimeInputProps, 'min' | 'max'> {
  /** First and last time of the list, as `HH:mm`. A start after the end crosses midnight. */
  start?: string;
  end?: string;
  /** Minutes between the times, counted from `start`. 30 by default. */
  step?: number;
  /** A list of the application, used instead of `start`, `end` and `step`. */
  times?: string[];
  hideUnavailable?: boolean;
  /** Content of each time of the list. It receives `HH:mm:ss`. */
  renderTime?: (time: string) => Node | string;
  /** Shown when there is no time to choose. */
  emptyText?: string;
  /** Name of the list, also of its button and wheel. "Time" in the language by default. */
  listLabel?: string;
  /** The list by default. */
  picker?: Picker;
  onOpen?: () => void;
  onClose?: () => void;
}
