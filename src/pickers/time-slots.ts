// The available times of a day, as a list beside the calendar or as one wheel. See FR-074.
import type { Choice, PickerState, TimeSlots } from '../core/picker';
import { languageOf } from '../core/language';
import { listTexts, listTimes, type TimeRange, typeAhead } from '../core/time-list';
import { element } from './dom';

export interface TimeSlotsOptions extends Omit<TimeRange, 'times'> {
  /** A list of the application, or one for each day, used instead of `start`, `end` and `step`. */
  times?: string[] | ((date: string) => string[]);
  /** Leaves unavailable times out. */
  hideUnavailable?: boolean;
  /** Content of each time of the list, such as "10:30, 2 places left". */
  renderTime?(time: string, date: string): Node | string;
  /** Replace the built-in texts of the language. */
  texts?: { label?: string; empty?: string; choose?: string };
}

/** `HH:mm:ss` in the clock of the format of the input. */
function textOf(time: string, format: string): string {
  const shown = format.includes('s') ? time : time.slice(0, 5);
  if (!format.includes('a')) return shown;
  const hour = +time.slice(0, 2);
  const half = hour < 12 ? 'AM' : 'PM';
  return `${String(hour % 12 || 12).padStart(2, '0')}${shown.slice(2)} ${half}`;
}

// Its escape keeps the file of the packages in plain characters.
const choose = { en: 'Choose a time', pt: 'Escolha um hor\u00e1rio', es: 'Elija un horario' };

/** Where the arrows go from no time. */
const firstOf = (list: { disabled: boolean }[]) =>
  Math.max(
    0,
    list.findIndex((item) => !item.disabled),
  );

export function timeSlots(options: TimeSlotsOptions = {}): TimeSlots {
  const textsOf = (locale?: string) => ({
    choose: choose[languageOf(locale)],
    ...listTexts(locale),
    ...options.texts,
  });
  /** The times of a day. The rules of the input say which ones cannot be chosen. */
  const choices = (date: string, state: PickerState) => {
    const { times } = options;
    return listTimes({ ...options, times: typeof times === 'function' ? times(date) : times })
      .map((value) => ({
        value,
        text: textOf(value, state.format),
        disabled: !!state.check(`${date}T${value}`),
      }))
      .filter((choice) => !choice.disabled || !options.hideUnavailable);
  };

  return {
    choices,
    render: options.renderTime,
    texts: textsOf,

    column(date, state, choice) {
      const list = choices(date, state);
      const times = list.map((item) => item.value);
      const texts = textsOf(state.locale);
      const write = (at: Choice, index: number) => {
        if (!times[index]) return;
        [at.H, at.m, at.s] = times[index].split(':').map(Number);
      };
      const read = (at: Choice) => times.indexOf(state.time!.write(at));
      // Without a time it offers, the wheel is on a row that chooses nothing, one step before the
      // first that can be chosen. No time gives way to another one.
      const none = read(choice) < 0;
      const values = list.map((_, index) => index);
      if (none) values.splice(firstOf(list), 0, -1);
      return {
        name: 't',
        label: texts.label,
        prompt: list.length ? texts.choose : texts.empty,
        values,
        read,
        write,
        text: (index) => list[index]?.text || (list.length ? '--:--' : texts.empty),
        none,
      };
    },

    list(chosen) {
      const id = `lu-slots-${Math.random().toString(36).slice(2, 8)}`;
      const box = element('div', { class: 'lu-slots', role: 'listbox', tabindex: 0, id });
      const find = typeAhead();
      let list: ReturnType<typeof choices> = [];
      let active = -1;
      let drawn = '';
      let from: TimeSlots | undefined;
      // The day and time on the field, and the time highlighted since they are there.
      let moment = '';
      let highlighted: string | undefined;

      function activate(index: number): void {
        active = Math.max(-1, Math.min(list.length - 1, index));
        highlighted = list[active]?.value || highlighted;
        Array.from(box.children).forEach((item, at) =>
          item.toggleAttribute('data-active', at === active),
        );
        const item = list[active] && (box.children[active] as HTMLElement);
        if (!item) return box.removeAttribute('aria-activedescendant');
        box.setAttribute('aria-activedescendant', item.id);
        // Only the list scrolls, never the dialog.
        const top = item.offsetTop - box.offsetTop;
        const bottom = top + item.offsetHeight - box.clientHeight;
        box.scrollTop = Math.min(top, Math.max(bottom, box.scrollTop));
      }

      function choose(index: number): void {
        if (list[index] && !list[index].disabled) chosen(list[index].value);
      }

      const moves: Record<string, () => number> = {
        ArrowDown: () => (active < 0 ? firstOf(list) : active + 1),
        ArrowUp: () => Math.max(0, active - 1),
        PageDown: () => active + 10,
        PageUp: () => Math.max(0, active - 10),
        Home: () => 0,
        End: () => list.length - 1,
      };
      box.addEventListener('keydown', (event) => {
        const { key } = event;
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        if (key === 'Enter' || key === ' ') choose(active);
        else if (key in moves) activate(moves[key]());
        else if (/^[\dap]$/i.test(key)) {
          const index = find(
            list.map((item) => item.text),
            key,
          );
          if (index >= 0) activate(index);
        } else return;
        event.preventDefault();
      });
      box.addEventListener('click', (event) => {
        const item = (event.target as HTMLElement).closest('[role=option]');
        if (item) choose(Array.from(box.children).indexOf(item));
      });

      return {
        element: box,
        draw(slots, date, time, state) {
          // Its room is kept before there is a day, so the dialog does not move.
          box.style.visibility = date ? '' : 'hidden';
          if (!date) return;
          list = slots.choices(date, state);
          const texts = slots.texts(state.locale);
          // While no time is chosen, the name says what to do.
          const chosen = !list[0] || list.some((item) => item.value === time && !item.disabled);
          box.setAttribute('aria-label', chosen ? texts.label : `${texts.label}. ${texts.choose}`);
          const key = JSON.stringify([date, time, list]);
          if (key === drawn && slots === from) return;
          drawn = key;
          from = slots;
          const items = list.map(({ value, text, disabled }, index) =>
            element(
              'div',
              {
                class: 'lu-slots__item',
                role: 'option',
                id: `${id}-${index}`,
                'aria-selected': String(value === time),
                'aria-disabled': String(disabled),
              },
              slots.render?.(value, date) ?? text,
            ),
          );
          const nothing = element(
            'div',
            { class: 'lu-slots__empty', role: 'option', 'aria-disabled': 'true' },
            texts.empty,
          );
          box.replaceChildren(...(items.length ? items : [nothing]));
          // Another day or time starts over. Otherwise a highlighted time is kept, or none is.
          if (moment !== date + time) highlighted = undefined;
          moment = date + time;
          // Only the time of the field is highlighted by itself: never one the person did not choose.
          activate(list.findIndex((item) => item.value === (highlighted || time)));
        },
      };
    },
  };
}
