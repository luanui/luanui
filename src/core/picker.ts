// What the input and a picker know about each other. A replacement picker uses the same contract.

import type { FormatContext } from './codec';

/** Numbers chosen so far, by name: `d`, `M`, `y`, `H`, `m` and `s`. */
export type Choice = Record<string, number>;

export interface WheelColumn {
  name: string;
  label: string;
  values: number[];
  read(choice: Choice): number;
  write(choice: Choice, value: number): void;
  text(value: number): string;
  /** What screen readers say of the value `-1`, which stands for no time. */
  prompt?: string;
  /** Has nothing to choose, so the picker cannot be confirmed. */
  none?: boolean;
}

export interface TimeRow {
  /** `HH:mm:ss`, or an empty text. */
  time: string;
  locale?: string;
  custom?: object;
  chosen(time: string): void;
  done(): void;
}

/** Given by an input with time. With it, values are `yyyy-MM-ddTHH:mm:ss`, or only the date. */
export interface TimePicking {
  zone: string;
  now(): Choice;
  write(choice: Choice): string;
  row(options: TimeRow): HTMLElement;
  columns(locale?: string, custom?: object): WheelColumn[];
  /** Moves the part under the cursor. Gives an empty text when there is nothing to move. */
  move(value: string, text: string, caret: number, amount: number): string;
}

/** Times offered by the application instead of an hour and a minute. */
export interface TimeSlots {
  /** The times of a day, without the unavailable ones when they are hidden. */
  choices(date: string, state: PickerState): TimeChoices['choices'];
  render?(time: string, date: string): Node | string;
  /** Name of the list, and what it says without times. */
  texts(locale?: string): { label: string; empty: string; choose: string };
  /** One wheel, which puts its time in `choice`. */
  column(date: string, state: PickerState, choice: Choice): WheelColumn;
  /** The list of the calendar. `chosen` receives `HH:mm:ss`. */
  list(chosen: (time: string) => void): {
    element: HTMLElement;
    draw(slots: TimeSlots, date: string, time: string, state: PickerState): void;
  };
}

export interface RangePicking {
  /** The start already chosen while the end is not, or an empty text. */
  from(): string;
  /** Name of the date being chosen, or the one a day of the calendar has or would have. */
  title(date?: string): string;
  reset(): void;
  /** Marks the cell of a day. */
  mark(cell: HTMLElement, date: string): void;
  preview(box: HTMLElement, date: string): void;
  /** Gives the value to select once both are chosen, or an empty text. */
  pick(date: string): string;
}

export interface TimeChoices {
  choices: { value: string; text: string; disabled: boolean }[];
  label: string;
  empty: string;
  render?(value: string): Node | string;
}

/** Situation of the input, given to the picker whenever it changes. */
export interface PickerState {
  /** The valid date on screen as `yyyy-MM-dd`, or an empty text. */
  value: string;
  /** Whether the field has any text. */
  filled: boolean;
  /** Typing format, such as `dd/MM/yyyy`. */
  format: string;
  locale?: string;
  disabled: boolean;
  readOnly: boolean;
  /** Why a date cannot be chosen, or `null` when it can. */
  check(date: string): string | null;
  min?: string;
  max?: string;
  onOpen?(): void;
  onClose?(): void;
  time?: TimePicking;
  /** Given by an input that only chooses from a list, where values are `HH:mm:ss`. */
  list?: TimeChoices;
  /** Given by an input with a start and an end, to choose both. */
  range?: RangePicking;
  /** Name of the side of a period, which tells the buttons of one side from those of the other. */
  side?: string;
  /** Given by an input of time alone, where values are `HH:mm:ss`. */
  move?: TimePicking['move'];
  /** Names of the clear button, from a field whose content is not a date or a time. */
  clearLabels?: Record<'en' | 'pt' | 'es', string>;
}

export interface PickerParts {
  /** Element of the component, where the picker adds what it needs. */
  container: HTMLElement;
  field: HTMLInputElement;
  /**
   * Puts a date in the input, as if the user had typed it, and reports the change as finished.
   * With `typing`, it is reported as finished only when the user leaves or presses Enter.
   */
  select(date: string, typing?: boolean): void;
}

export interface PickerHandle {
  update(state: PickerState, config: unknown): void;
  destroy(): void;
}

export interface Picker {
  type: string;
  config?: unknown;
  attach(parts: PickerParts): PickerHandle;
}

/** Calls a function of the application. Some frameworks would take a direct call for an event. */
export const formatDate = <Date>(
  date: Date,
  format: (date: Date, locale?: string, context?: FormatContext) => string,
  locale?: string,
  context?: FormatContext,
): string => format(date, locale, context);

export interface PickerLink {
  type?: string;
  handle?: PickerHandle;
}

/** An extra of the input, such as a clear button. It has the same shape as a picker. */
export type Addon = Picker;

export interface AddonsLink {
  byType?: Record<string, PickerLink>;
}

/** Keeps the extras of the input as the application lists them. */
export function syncAddons(
  link: AddonsLink,
  addons: Addon[] | undefined,
  container: HTMLElement | null | undefined,
  field: HTMLInputElement | null | undefined,
  state: PickerState,
): void {
  const links = (link.byType ||= {});
  const wanted = (addons || []).map((addon) => addon.type);
  for (const type of Object.keys(links)) {
    if (wanted.includes(type)) continue;
    detachPicker(links[type]);
    delete links[type];
  }
  for (const addon of addons || []) {
    syncPicker((links[addon.type] ||= {}), addon, container, field, state);
  }
}

export function detachAddons(link: AddonsLink): void {
  Object.values(link.byType || {}).forEach(detachPicker);
  link.byType = undefined;
}

export function detachPicker(link: PickerLink): void {
  if (link.handle) link.handle.destroy();
  link.handle = link.type = undefined;
}

/** Creates, updates or removes the picker. A new object of the same type keeps an open one open. */
export function syncPicker(
  link: PickerLink,
  picker: Picker | undefined,
  container: HTMLElement | null | undefined,
  field: HTMLInputElement | null | undefined,
  state: PickerState,
): void {
  if (!container || !field) return;
  if (link.type !== picker?.type) detachPicker(link);
  if (!picker) return;
  if (!link.handle) {
    const select = (date: string, typing?: boolean) => {
      field.value = date;
      const event = new Event('input', { bubbles: true });
      field.dispatchEvent(Object.assign(event, { finished: !typing }));
    };
    link.type = picker.type;
    link.handle = picker.attach({ container, field, select });
  }
  link.handle.update(state, picker.config);
}
