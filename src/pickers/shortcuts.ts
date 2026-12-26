import type { CalendarActions } from './calendar';
import { textsFor } from './texts';
import { button, element, toIso, today, utcDate } from './dom';

export interface ShortcutOptions {
  today?: string;
  days?(amount: number): string;
  zone?: string;
}

/** Footer of the calendar with dates counted from today, such as a return in 15 days. */
export function dayShortcuts(amounts: number[], options: ShortcutOptions = {}) {
  return (actions: CalendarActions): Node => {
    const [year, month, day] = today(options.zone).split('-').map(Number);
    const texts = textsFor(actions.locale, options);
    const footer = element('div', { class: 'lu-calendar__footer' });
    for (const amount of amounts) {
      const date = toIso(utcDate(year, month, day + amount));
      const text = amount ? texts.days(amount) : texts.today;
      const shortcut = button('lu-calendar__shortcut', text, text);
      shortcut.disabled = !!actions.check(date);
      shortcut.addEventListener('click', () => actions.select(date));
      footer.append(shortcut);
    }
    return footer;
  };
}
