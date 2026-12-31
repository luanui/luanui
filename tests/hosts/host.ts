import type { DateInputChange, DateInputProps } from '../../src/date-input/types';

export type Options = DateInputProps;

/** The smallest application of a framework: keeps the options and gives back the value it receives. */
export interface App {
  set(options: Options): void | Promise<void>;
  remove(): void;
}

export type Component =
  | 'DateInput'
  | 'DateTimeInput'
  | 'TimeInput'
  | 'TimeSelect'
  | 'DateRangeInput'
  | 'Lookup'
  | 'TagInput'
  | 'MaskedInput'
  | 'NumberInput'
  | 'AttachmentInput'
  | 'Schedule'
  | 'SignatureInput'
  | 'DataTable'
  | 'TimeRange'
  | 'Toaster';

export const tags: Record<Component, string> = {
  DateInput: 'lu-date-input',
  DateTimeInput: 'lu-date-time-input',
  TimeInput: 'lu-time-input',
  TimeSelect: 'lu-time-select',
  DateRangeInput: 'lu-date-range-input',
  Lookup: 'lu-lookup',
  TagInput: 'lu-tag-input',
  MaskedInput: 'lu-masked-input',
  NumberInput: 'lu-number-input',
  AttachmentInput: 'lu-attachment-input',
  Schedule: 'lu-schedule',
  SignatureInput: 'lu-signature-input',
  DataTable: 'lu-data-table',
  TimeRange: 'lu-time-range',
  Toaster: 'lu-toaster',
};

export type Start = (
  container: HTMLElement,
  options: Options,
  component?: Component,
) => App | Promise<App>;

/** Adds what every application does with the changes, before the listener of the test. */
export function keepValue(options: Options, set: (value: string | null) => void): Options {
  if (!options.onValueChange) return options;
  return {
    ...options,
    onValueChange: (change: DateInputChange) => {
      set(change.value);
      options.onValueChange?.(change);
    },
  };
}
