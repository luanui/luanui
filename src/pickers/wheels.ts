import { isCalendarDate, parseDate, writeDate } from '../core/calendar-date';
import { regionalFormat } from '../core/format';
import type { Choice, Picker, PickerState, TimeSlots, WheelColumn } from '../core/picker';
import { dialog, type DialogOptions } from './dialog';
import { textsFor } from './texts';
import { button, element, nameOf, today, utcDate, yearRange } from './dom';

export interface WheelsOptions extends DialogOptions {
  zone?: string;
  /** The available times, from `timeSlots()`, in one wheel. */
  time?: TimeSlots;
}

const ROW = 44;

const numbers = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, index) => from + index);

/** Wheels as on phones. The scrolling is the browser's own, so it follows the finger. */
export function wheels(options: WheelsOptions = {}): Picker {
  return {
    type: 'wheels',
    config: options,
    attach(parts) {
      let state: PickerState;
      let config = options;
      let choice: Choice = {};
      const lists: Record<string, HTMLElement> = {};
      let confirm: HTMLButtonElement;
      // The time on screen, ready to be confirmed.
      let shown: string | undefined;
      const timers: Record<string, ReturnType<typeof setTimeout>> = {};
      const popup = dialog(parts, 'wheels', (box) => {
        Object.keys(timers).forEach(rest);
        state.range?.reset();
        if (state.list) {
          choice = { t: startOfList() };
          return show(box);
        }
        const day =
          parseDate(state.value.slice(0, 10)) || parseDate(today(config.zone || state.time?.zone))!;
        const [H, m, s] = state.value.slice(11).split(':').map(Number);
        choice = { d: day.day, M: day.month, y: day.year, H, m, s };
        // A wheel of offered times starts on none of them: the person chooses.
        if (state.time && !config.time && !state.value.slice(11))
          Object.assign(choice, state.time.now());
        show(box);
      });
      const { box } = popup;
      /**
       * The chosen time, or without one the first that can be chosen. A time that is not in the
       * list gives `-1`, a row that chooses nothing, so Confirm does not replace it.
       */
      const startOfList = () => {
        const at = state.list!.choices.findIndex((item) =>
          state.value ? item.value === state.value : !item.disabled,
        );
        return state.value ? at : Math.max(0, at);
      };
      function show(box: HTMLElement): void {
        box.replaceChildren(build());
        refresh();
        lists[columns()[0]?.name]?.focus();
      }
      const dateOf = (at: Choice) => writeDate({ year: at.y, month: at.M, day: at.d });
      const valueOf = (at: Choice) => {
        // The row that stands for no time has no value.
        if (state.list) return state.list.choices[at.t]?.value || '';
        return state.time ? `${dateOf(at)}T${state.time.write(at)}` : dateOf(at);
      };
      const refused = (at: Choice) =>
        state.list ? state.list.choices[at.t]?.disabled !== false : !!state.check(valueOf(at));

      /** The date in the order of the region, then the time of an input that has one. */
      function columns(): WheelColumn[] {
        if (state.list) {
          const { choices, label } = state.list;
          const values = choices.map((_, index) => index);
          if (choice.t < 0) values.unshift(-1);
          const times: WheelColumn = {
            name: 't',
            label,
            prompt: label,
            values,
            read: (at) => at.t,
            write: (at, value) => {
              at.t = value;
            },
            text: (value) => choices[value]?.text || '--:--',
          };
          return choices.length ? [times] : [];
        }
        const texts = textsFor(state.locale, config.texts);
        // With the time beside them, five or six wheels have no room for whole names.
        const month = nameOf(state.locale, { month: state.time ? 'short' : 'long' }, texts);
        const date = (name: string, label: string, values: number[]): WheelColumn => ({
          name,
          label,
          values,
          read: (at) => at[name],
          write: (at, value) => {
            at[name] = value;
          },
          text: (value) => (name === 'M' ? month(utcDate(2000, value, 1)) : String(value)),
        });
        const [first, last] = yearRange(choice.y, state.min, state.max);
        const days = utcDate(choice.y, choice.M + 1, 0).getUTCDate();
        const all: Record<string, () => WheelColumn> = {
          d: () => date('d', texts.day, numbers(1, days)),
          M: () => date('M', texts.month, numbers(1, 12)),
          y: () => date('y', texts.year, numbers(first, last)),
        };
        const order = regionalFormat(state.locale).match(/d+|M+|y+/g)!;
        const time =
          state.time && config.time
            ? [config.time.column(dateOf(choice), state, choice)]
            : state.time?.columns(state.locale, config.texts) || [];
        return [...order.map((name) => all[name[0]]()), ...time];
      }

      const named = (name: string) => columns().find((column) => column.name === name)!;

      /** Value in the middle of a wheel. */
      const shownBy = ({ name, values }: WheelColumn) =>
        values[Math.max(0, Math.min(values.length - 1, Math.round(lists[name].scrollTop / ROW)))];

      /** Stops waiting for a wheel to come to rest. */
      function rest(name: string): void {
        clearTimeout(timers[name]);
        delete timers[name];
      }

      function set(column: WheelColumn, value: number): void {
        rest(column.name);
        column.write(choice, value);
        // A month with fewer days moves the day to the last one, where the user can see it.
        while (!state.list && !isCalendarDate(choice.y, choice.M, choice.d)) choice.d--;
        refresh();
      }

      /** Takes the value a wheel came to rest on, if it is another one. */
      function settle(name: string): void {
        rest(name);
        const column = named(name);
        const value = shownBy(column);
        // Writing the same one again could round a minute that the step leaves out.
        if (value !== column.read(choice)) set(column, value);
      }

      function refresh(): void {
        for (const column of columns()) {
          const { name, values } = column;
          const list = lists[name];
          // Times of a list change with the day.
          const listed = state.list || name === 't';
          const key = listed ? values.map(column.text).join() : `${values[0]}:${values.length}`;
          const rebuilt = list.dataset.values !== key;
          if (rebuilt) {
            list.dataset.values = key;
            list.replaceChildren();
            for (const value of values) {
              const id = `${list.id}-${value}`;
              const item = element(
                'div',
                { role: 'option', id, class: 'lu-wheels__item' },
                column.text(value),
              );
              item.addEventListener('click', () => set(column, value));
              list.append(item);
            }
          }
          const chosen = column.read(choice);
          Array.from(list.children).forEach((item, index) => {
            const candidate = { ...choice };
            // The row that stands for no time, `-1`, is never selected nor checked.
            const empty = values[index] < 0;
            column.write(candidate, values[index]);
            // A day is judged without the time, and a time with its day.
            const value = 'dMy'.includes(name) ? dateOf(candidate) : valueOf(candidate);
            const out =
              !empty &&
              (state.list
                ? state.list.choices[values[index]].disabled
                : isCalendarDate(candidate.y, candidate.M, candidate.d) && !!state.check(value));
            item.setAttribute('aria-selected', String(!empty && values[index] === chosen));
            item.setAttribute('aria-disabled', String(out));
            if (empty) item.setAttribute('aria-label', column.prompt!);
          });
          list.setAttribute('aria-activedescendant', `${list.id}-${chosen}`);
          // Only a wheel whose value changed is moved, so one still turning is not pulled back.
          if (rebuilt || list.dataset.at !== String(chosen)) {
            list.dataset.at = String(chosen);
            list.scrollTop = values.indexOf(chosen) * ROW;
          }
        }
        const none = columns().some((column) => column.none);
        confirm.disabled = none || refused(choice);
        shown = none
          ? undefined
          : state.list
            ? state.list.choices[choice.t]?.value
            : state.time?.write(choice);
      }

      function wheel({ name, label }: WheelColumn): HTMLElement {
        const id = `lu-wheel-${name}-${Math.random().toString(36).slice(2, 8)}`;
        const list = element('div', {
          class: `lu-wheels__wheel lu-wheels__wheel--${name}`,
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
          const column = named(name);
          const at = column.values.indexOf(column.read(choice)) + moves[event.key];
          set(column, column.values[Math.max(0, Math.min(column.values.length - 1, at))]);
        });
        list.addEventListener('scroll', () => {
          rest(name);
          timers[name] = setTimeout(() => {
            delete timers[name];
            if (list.isConnected && box.open) settle(name);
          }, 120);
        });
        return (lists[name] = list);
      }

      function build(): HTMLElement {
        const texts = textsFor(state.locale, config.texts);
        box.setAttribute('aria-label', state.list?.label || texts.open);
        const cancel = button('lu-wheels__cancel', texts.cancel, texts.cancel);
        confirm = button('lu-wheels__confirm', texts.confirm, texts.confirm);
        cancel.addEventListener('click', popup.close);
        confirm.addEventListener('click', () => {
          Object.keys(timers).forEach(settle);
          if (confirm.disabled) return;
          if (!state.range) parts.select(valueOf(choice));
          else {
            const both = state.range.pick(valueOf(choice));
            // Then the wheels of the end.
            if (!both) return show(box);
            parts.select(both);
          }
          popup.close();
        });
        return element(
          'div',
          { class: 'lu-picker__content' },
          element(
            'div',
            { class: 'lu-wheels__header' },
            cancel,
            ...(state.range
              ? [element('span', { class: 'lu-wheels__title' }, state.range.title())]
              : []),
            confirm,
          ),
          element(
            'div',
            { class: 'lu-wheels__columns' },
            ...(columns().length ? columns().map(wheel) : [state.list!.empty]),
          ),
        );
      }

      return {
        update(next, nextConfig) {
          state = next;
          config = nextConfig as WheelsOptions;
          popup.update(state, config);
          // A focus handler of the application may get here before the wheels are built.
          if (!box.open || !box.firstChild) return;
          const kept = shown;
          // A time of a list keeps its value, not its position.
          if (state.list) choice.t = state.list.choices.findIndex((item) => item.value === kept);
          // Wheels that are not there, as with another clock, cannot be updated.
          if (columns().some(({ name }) => !box.contains(lists[name]))) {
            if (!state.list) return popup.close();
            // The first times arrived.
            choice.t = startOfList();
            return show(box);
          }
          refresh();
          // The time on screen is no longer offered: nothing takes its place.
          if (kept && kept !== shown) popup.close();
        },
        destroy() {
          Object.keys(timers).forEach(rest);
          popup.destroy();
        },
      };
    },
  };
}
