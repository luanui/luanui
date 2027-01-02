import { pad } from '../core/calendar-date';

export function element<Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  attributes: Record<string, string | number> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[Tag] {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value));
  node.append(...children);
  return node;
}

export const button = (name: string, label: string, ...children: (Node | string)[]) =>
  element('button', { type: 'button', class: name, 'aria-label': label }, ...children);

/**
 * Calls `leave` when a finger or a pen is lifted outside the node: on phones, a tap on the page moves
 * no focus. A touch that scrolls is canceled instead. A mouse moves the focus. Returns how to stop.
 */
export function hearOutside(node: Node, leave: () => void): () => void {
  // Marked here, as a closed shadow root hides from the window what is inside it.
  let within: Event | undefined;
  const mark = (event: Event) => (within = event);
  const lifted = (event: Event) => {
    if (event !== within && (event as PointerEvent).pointerType !== 'mouse') leave();
  };
  node.addEventListener('pointerup', mark);
  addEventListener('pointerup', lifted);
  return () => {
    node.removeEventListener('pointerup', mark);
    removeEventListener('pointerup', lifted);
  };
}

/** The name of a button, with the side of a period it belongs to. */
export const sided = (name: string, side?: string) => (side ? `${name}: ${side}` : name);

/** A date in UTC, which keeps calendar arithmetic away from time zones. Months start at 1. */
export function utcDate(year: number, month: number, day: number): Date {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return date;
}

export const toIso = (date: Date) =>
  `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1, 2)}-${pad(date.getUTCDate(), 2)}`;

/** Years offered to choose from. They do not depend on the year on screen, except to include it. */
export function yearRange(current: number, min?: string, max?: string): [number, number] {
  const from = min ? +min.slice(0, 4) : Math.min(1800, current - 20);
  const to = max ? +max.slice(0, 4) : Math.max(new Date().getFullYear() + 100, current + 20);
  return [Math.max(1, Math.min(from, current)), Math.min(9999, Math.max(to, current))];
}

export function today(zone?: string): string {
  // Sweden writes dates as yyyy-MM-dd.
  return new Intl.DateTimeFormat('sv-SE', { timeZone: zone === 'local' ? undefined : zone }).format(
    new Date(),
  );
}

export const nameOf = (
  locale: string | undefined,
  options: Intl.DateTimeFormatOptions,
  names: { months?: string[]; weekdays?: string[] },
) => {
  const format = new Intl.DateTimeFormat(locale, {
    calendar: 'gregory',
    timeZone: 'UTC',
    ...options,
  });
  // The order of the region is kept when the application gives its own names.
  return (date: Date) =>
    format
      .formatToParts(date)
      .map(
        ({ type, value }) =>
          (type === 'month' && names.months?.[date.getUTCMonth()]) ||
          (type === 'weekday' && names.weekdays?.[date.getUTCDay()]) ||
          value,
      )
      .join('');
};
