import { isCalendarDate, parseDate, writeDate } from '../core/calendar-date';
import { regionalFormat } from '../core/format';
import type { Picker, PickerState } from '../core/picker';
import { dialog, type DialogOptions } from './dialog';
import { textsFor } from './texts';
import { button, element, nameOf, today, utcDate, yearRange } from './dom';

export interface WheelsOptions extends DialogOptions {
  zone?: string;
}

type Part = 'd' | 'M' | 'y';

const ROW = 44;

/** Wheels as on phones. The scrolling is the browser's own, so it follows the finger. */
export function wheels(options: WheelsOptions = {}): Picker {
  return {
    type: 'wheels',
    config: options,
    attach(parts) {
      let state: PickerState;
      let config = options;
      let choice = { d: 1, M: 1, y: 2000 };
      const lists = {} as Record<Part, HTMLElement>;
      let confirm: HTMLButtonElement;
      const timers: Partial<Record<Part, ReturnType<typeof setTimeout>>> = {};
      const popup = dialog(parts, 'wheels', (box) => {
        choice = toChoice(parseDate(state.value) || parseDate(today(config.zone))!);
        order().forEach(rest);
        box.replaceChildren(build());
        refresh();
        lists[order()[0]].focus();
      });
      const { box } = popup;
      const toChoice = (date: { year: number; month: number; day: number }) => ({
        d: date.day,
        M: date.month,
        y: date.year,
      });
      const order = () =>
        regionalFormat(state.locale)
          .match(/d+|M+|y+/g)!
          .map((name) => name[0] as Part);
      const iso = () => writeDate({ year: choice.y, month: choice.M, day: choice.d });

      /** Value in the middle of a wheel. */
      const shownBy = (part: Part) =>
        +lists[part].dataset.from! + Math.round(lists[part].scrollTop / ROW);

      /** Stops waiting for a wheel to come to rest. */
      function rest(part: Part): void {
        clearTimeout(timers[part]);
        delete timers[part];
      }

      function range(part: Part): [number, number] {
        if (part === 'M') return [1, 12];
        if (part === 'd') {
          return [1, utcDate(choice.y, choice.M + 1, 0).getUTCDate()];
        }
        return yearRange(choice.y, state.min, state.max);
      }

      function set(part: Part, value: number): void {
        rest(part);
        const [from, to] = range(part);
        choice[part] = Math.max(from, Math.min(to, value));
        // A month with fewer days moves the day to the last one, where the user can see it.
        while (!isCalendarDate(choice.y, choice.M, choice.d)) choice.d--;
        refresh();
      }

      function refresh(): void {
        const month = nameOf(state.locale, { month: 'long' });
        for (const part of ['y', 'M', 'd'] as const) {
          const list = lists[part];
          const [from, to] = range(part);
          const rebuilt =
            list.childElementCount !== to - from + 1 || list.dataset.from !== String(from);
          if (rebuilt) {
            list.dataset.from = String(from);
            list.replaceChildren();
            for (let value = from; value <= to; value++) {
              const text = part === 'M' ? month(utcDate(2000, value, 1)) : String(value);
              const id = `${list.id}-${value}`;
              const item = element('div', { role: 'option', id, class: 'lu-wheels__item' }, text);
              item.addEventListener('click', () => set(part, value));
              list.append(item);
            }
          }
          Array.from(list.children).forEach((item, index) => {
            const value = from + index;
            const candidate = { ...choice, [part]: value };
            const out =
              isCalendarDate(candidate.y, candidate.M, candidate.d) &&
              !!state.check(writeDate({ year: candidate.y, month: candidate.M, day: candidate.d }));
            item.setAttribute('aria-selected', String(value === choice[part]));
            item.setAttribute('aria-disabled', String(out));
          });
          list.setAttribute('aria-activedescendant', `${list.id}-${choice[part]}`);
          const top = (choice[part] - from) * ROW;
          // A wheel still moving is left alone, or it would be pulled back.
          if ((rebuilt || !timers[part]) && Math.abs(list.scrollTop - top) > 1)
            list.scrollTop = top;
        }
        confirm.disabled = !!state.check(iso());
      }

      function wheel(part: Part): HTMLElement {
        const texts = textsFor(state.locale, config.texts);
        const label = { d: texts.day, M: texts.month, y: texts.year }[part];
        const id = `lu-wheel-${part}-${Math.random().toString(36).slice(2, 8)}`;
        const list = element('div', {
          class: `lu-wheels__wheel lu-wheels__wheel--${part}`,
          role: 'listbox',
          tabindex: 0,
          'aria-label': label,
          id,
        });
        list.addEventListener('keydown', (event) => {
          const moves: Record<string, number> = {
            ArrowUp: -1,
            ArrowDown: 1,
            PageUp: -5,
            PageDown: 5,
          };
          if (!(event.key in moves)) return;
          event.preventDefault();
          set(part, choice[part] + moves[event.key]);
        });
        list.addEventListener('scroll', () => {
          rest(part);
          timers[part] = setTimeout(() => {
            delete timers[part];
            if (list.isConnected && box.open) set(part, shownBy(part));
          }, 120);
        });
        return (lists[part] = list);
      }

      function build(): HTMLElement {
        const texts = textsFor(state.locale, config.texts);
        box.setAttribute('aria-label', texts.open);
        const cancel = button('lu-wheels__cancel', texts.cancel, texts.cancel);
        confirm = button('lu-wheels__confirm', texts.confirm, texts.confirm);
        cancel.addEventListener('click', popup.close);
        confirm.addEventListener('click', () => {
          for (const part of Object.keys(timers) as Part[]) set(part, shownBy(part));
          if (state.check(iso())) return;
          parts.select(iso());
          popup.close();
        });
        return element(
          'div',
          { class: 'lu-picker__content' },
          element('div', { class: 'lu-wheels__header' }, cancel, confirm),
          element('div', { class: 'lu-wheels__columns' }, ...order().map(wheel)),
        );
      }

      return {
        update(next, nextConfig) {
          state = next;
          config = nextConfig as WheelsOptions;
          popup.update(state, config);
          if (box.open) refresh();
        },
        destroy() {
          order().forEach(rest);
          popup.destroy();
        },
      };
    },
  };
}
