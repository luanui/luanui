// What the input and a picker know about each other. A replacement picker uses the same contract.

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
  format: (date: Date, locale?: string) => string,
  locale?: string,
): string => format(date, locale);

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
