import type { Picker, PickerState, TimeSlots } from '../core/picker';
import { dialog, type DialogOptions } from './dialog';
import { textsFor } from './texts';
import { parseDate } from '../core/calendar-date';
import { button, element, nameOf, today, toIso, utcDate, yearRange } from './dom';

export interface CalendarDay {
  date: string;
  day: number;
  selected: boolean;
  today: boolean;
  /** Why the date cannot be chosen, or `null`. */
  reason: string | null;
}

export interface CalendarActions {
  value: string;
  /** A date of the first month on screen, as `yyyy-MM-dd`. */
  shown: string;
  locale?: string;
  /** Why a date cannot be chosen, or `null`. */
  check(date: string): string | null;
  select(date: string): void;
  show(date: string): void;
  close(): void;
}

export interface CalendarOptions extends DialogOptions {
  months?: number;
  /** 0 is Sunday. Follows the region by default. */
  firstDay?: number;
  closeOnSelect?: boolean;
  /** Zone in which "today" is calculated. */
  zone?: string;
  /** The available times, from `timeSlots()`, instead of the field of an input with time. */
  time?: TimeSlots;
  /** Extra content of a day, such as the number of free slots. */
  renderDay?(day: CalendarDay): Node | string | null;
  /** Replaces the lists of month and year, and the arrows beside them. */
  renderHeader?(actions: CalendarActions): Node;
  renderFooter?(actions: CalendarActions): Node;
}

function firstDayOf(locale: string): number {
  type Info = { firstDay: number };
  const region = new Intl.Locale(locale) as unknown as { getWeekInfo?(): Info; weekInfo?: Info };
  const info = region.getWeekInfo ? region.getWeekInfo() : region.weekInfo;
  if (info) return info.firstDay % 7;
  // Browsers without this information: the Americas and parts of Asia start on Sunday.
  return /-(US|BR|CA|MX|JP|IL|IN|ZA)\b/.test(locale) ? 0 : 1;
}

const addMonths = (date: Date, amount: number) => {
  const next = utcDate(date.getUTCFullYear(), date.getUTCMonth() + 1 + amount, 1);
  const last = utcDate(next.getUTCFullYear(), next.getUTCMonth() + 2, 0).getUTCDate();
  next.setUTCDate(Math.min(date.getUTCDate(), last));
  return next;
};

const addDays = (date: Date, amount: number) => new Date(date.getTime() + amount * 86_400_000);

const monthOf = (date: Date) => date.getUTCFullYear() * 12 + date.getUTCMonth();

export function calendar(options: CalendarOptions = {}): Picker {
  return {
    type: 'calendar',
    config: options,
    attach(parts) {
      let state: PickerState;
      let config = options;
      let focused = new Date(0);
      // Which of the months on screen has the focused day.
      let lead = 0;
      // With time: the row below the days, and a time chosen before any day.
      let row: HTMLElement | undefined;
      let slots: ReturnType<TimeSlots['list']> | undefined;
      let pending = '';
      const dayOf = () => state.value.slice(0, 10);
      const timeOf = () => state.value.slice(11) || pending;
      const now = () => today(config.zone || state.time?.zone);
      const popup = dialog(parts, 'calendar', () => {
        // Without a value, today, or the limit that leaves today out.
        const day = now();
        const limit = state.min! > day ? state.min! : state.max! < day ? state.max! : '';
        focused = new Date(dayOf() || (parseDate(limit) ? limit : day));
        lead = 0;
        pending = '';
        box.replaceChildren();
        state.range?.reset();
        row = slots = undefined;
        render(true);
        if (state.time && config.time) {
          slots = config.time.list((time) => {
            const stays = config.closeOnSelect === false;
            parts.select(`${dayOf()}T${time}`, stays);
            if (!stays) popup.close();
          });
          box.append(slots.element);
          drawSlots();
          return;
        }
        row = state.time?.row({
          time: timeOf(),
          locale: state.locale,
          custom: config.texts,
          chosen(time) {
            pending = time;
            if (dayOf()) parts.select(`${dayOf()}T${time}`, true);
          },
          done: popup.close,
        });
        if (row) box.append(row);
      });
      const { box } = popup;
      const drawSlots = () =>
        config.time && slots?.draw(config.time, dayOf(), state.value.slice(11), state);
      const select = (date: string) => {
        if (state.check(date)) return;
        if (state.range) {
          const both = state.range.pick(date);
          if (both) {
            parts.select(both);
            if (config.closeOnSelect !== false) return popup.close();
          }
          return go(date);
        }
        if (state.time) {
          // The time already there is kept. The picker stays open for it.
          let time = timeOf();
          const list = config.time;
          // With a list, a time the input refuses on that day stays, marked with why. One that only
          // the list of the day leaves out would be delivered, so it goes.
          const refused = list && time && state.check(`${date}T${time}`);
          if (list && !refused && date !== dayOf()) {
            if (!list.choices(date, state).some((item) => item.value === time)) time = '';
          }
          parts.select(time ? `${date}T${time}` : date, true);
          if (config.closeOnSelect && time && !refused) popup.close();
          else go(date);
          return;
        }
        parts.select(date);
        if (config.closeOnSelect === false) {
          state.value = date;
          go(date);
        } else popup.close();
      };
      /** Shows the month of a date, at the same place among the months on screen unless told. */
      const show = (date: string | Date, focusDay = false, place = lead) => {
        const next = new Date(date);
        if (next.getUTCFullYear() < 1 || next.getUTCFullYear() > 9999) return;
        focused = next;
        lead = place;
        render(focusDay);
      };
      /** Focuses a day. The months stay while it is in one of them. */
      const go = (date: string | Date) => {
        const place = lead + monthOf(new Date(date)) - monthOf(focused);
        show(date, true, Math.max(0, Math.min((config.months || 1) - 1, place)));
      };
      const shown = () => addMonths(focused, -lead);
      const actions = (): CalendarActions => ({
        value: state.value,
        shown: toIso(shown()),
        locale: state.locale,
        check: state.check,
        select,
        show: (date) => show(date, true, 0),
        close: popup.close,
      });

      function header(): HTMLElement {
        const texts = textsFor(state.locale, config.texts);
        const previous = button('lu-calendar__previous', texts.previous, '‹');
        const next = button('lu-calendar__next', texts.next, '›');
        previous.addEventListener('click', () => {
          show(addMonths(focused, -1));
          box.querySelector<HTMLElement>('.lu-calendar__previous')!.focus();
        });
        next.addEventListener('click', () => {
          show(addMonths(focused, 1));
          box.querySelector<HTMLElement>('.lu-calendar__next')!.focus();
        });

        const monthName = nameOf(state.locale, { month: 'long' }, texts);
        const month = element('select', {
          class: 'lu-calendar__month',
          'aria-label': texts.month,
        });
        for (let index = 1; index <= 12; index++) {
          month.append(new Option(monthName(utcDate(2000, index, 1)), String(index)));
        }
        const first = shown();
        month.value = String(first.getUTCMonth() + 1);

        const current = first.getUTCFullYear();
        const year = element('select', {
          class: 'lu-calendar__year',
          'aria-label': texts.year,
        });
        const [from, to] = yearRange(current, state.min, state.max);
        for (let index = from; index <= to; index++) {
          year.append(new Option(String(index)));
        }
        year.value = String(current);

        for (const [control, name] of [
          [month, 'month'],
          [year, 'year'],
        ] as const) {
          control.addEventListener('change', () => {
            show(
              addMonths(
                focused,
                (+year.value - current) * 12 + +month.value - first.getUTCMonth() - 1,
              ),
            );
            box.querySelector<HTMLElement>(`.lu-calendar__${name}`)!.focus();
          });
        }
        return element('div', { class: 'lu-calendar__header' }, previous, month, year, next);
      }

      function grid(month: Date): HTMLElement {
        const first = config.firstDay ?? firstDayOf(state.locale || navigator.language);
        const texts = textsFor(state.locale, config.texts);
        const short = nameOf(state.locale, { weekday: 'short' }, texts);
        const long = nameOf(state.locale, { weekday: 'long' }, texts);
        const full = nameOf(state.locale, { dateStyle: 'full' }, texts);
        const title = nameOf(state.locale, { month: 'long', year: 'numeric' }, texts)(month);
        const current = now();

        const names = element('tr');
        for (let index = 0; index < 7; index++) {
          // 2 January 2000 was a Sunday.
          const day = utcDate(2000, 1, 2 + first + index);
          names.append(element('th', { scope: 'col', abbr: long(day) }, short(day)));
        }
        const body = element('tbody');
        const offset = (month.getUTCDay() - first + 7) % 7;
        const length = addDays(addMonths(month, 1), -1).getUTCDate();
        for (let cell = 0; cell < offset + length; cell += 7) {
          const row = element('tr');
          for (let column = 0; column < 7; column++) {
            const number = cell + column - offset + 1;
            if (number < 1 || number > length) {
              row.append(element('td'));
              continue;
            }
            const date = addDays(month, number - 1);
            const iso = toIso(date);
            const reason = state.check(iso);
            const holder = element('td', { 'aria-selected': String(iso === dayOf()) });
            // In a period, both ends are selected.
            state.range?.mark(holder, iso);
            const info: CalendarDay = {
              date: iso,
              day: number,
              selected: holder.getAttribute('aria-selected') === 'true',
              today: iso === current,
              reason,
            };
            const extra = config.renderDay?.(info);
            const label = [full(date), typeof extra === 'string' ? extra : extra?.textContent];
            // Says whether the day is being chosen as the start or as the end, and what an end is.
            label.push(state.range?.title(iso));
            if (reason) label.push(texts.unavailable);
            const day = button(
              'lu-calendar__day',
              label.filter(Boolean).join(', '),
              String(number),
            );
            if (extra) day.append(element('span', { class: 'lu-calendar__extra' }, extra));
            day.tabIndex = iso === toIso(focused) ? 0 : -1;
            day.dataset.date = iso;
            if (reason) day.setAttribute('aria-disabled', 'true');
            if (info.today) day.setAttribute('aria-current', 'date');
            day.addEventListener('click', () => select(iso));
            holder.append(day);
            row.append(holder);
          }
          body.append(row);
        }
        return element(
          'table',
          { class: 'lu-calendar__grid', role: 'grid' },
          element('caption', {}, title),
          element('thead', {}, names),
          body,
        );
      }

      function render(focusDay: boolean): void {
        const content = element('div', { class: 'lu-picker__content' });
        const texts = textsFor(state.locale, config.texts);
        box.setAttribute('aria-label', texts.open);
        content.append(config.renderHeader ? config.renderHeader(actions()) : header());
        const months = element('div', { class: 'lu-calendar__months' });
        const count = config.months || 1;
        lead = Math.min(lead, count - 1);
        const start = utcDate(focused.getUTCFullYear(), focused.getUTCMonth() + 1 - lead, 1);
        for (let index = 0; index < count; index++) months.append(grid(addMonths(start, index)));
        content.append(months);
        if (config.renderFooter) content.append(config.renderFooter(actions()));
        else {
          const goToday = button('lu-calendar__today', texts.today, texts.today);
          goToday.addEventListener('click', () => go(now()));
          content.append(element('div', { class: 'lu-calendar__footer' }, goToday));
        }
        // Replacing the content must not take the focus away from a day.
        // The row with the time stays, or typing in it would lose the focus.
        const previous = box.querySelector('.lu-picker__content');
        const held = previous?.querySelector(':focus');
        // What had the focus gives it to what is now in its place.
        const at = held ? [...previous!.querySelectorAll('*')].indexOf(held) : -1;
        if (previous) previous.replaceWith(content);
        else box.prepend(content);
        if (focusDay || held?.matches('.lu-calendar__day'))
          box.querySelector<HTMLElement>('.lu-calendar__day[tabindex="0"]')!.focus();
        else content.querySelectorAll<HTMLElement>('*')[at]?.focus();
        drawSlots();
        // A longer month must not go below the window.
        popup.fit();
      }

      // The period follows the pointer and the focus before the end is chosen.
      const preview = (event: Event) => {
        const { date } = (event.target as HTMLElement).dataset;
        if (date) state.range?.preview(box, date);
      };
      box.addEventListener('pointerover', preview);
      box.addEventListener('focusin', preview);

      box.addEventListener('keydown', (event) => {
        const target = event.target as HTMLElement;
        if (!target.classList.contains('lu-calendar__day')) return;
        // A day that cannot be chosen takes the focus too.
        const from = new Date(target.dataset.date!);
        // In a right-to-left page the next day is on the left.
        const next = getComputedStyle(target).direction === 'rtl' ? -1 : 1;
        const first = config.firstDay ?? firstDayOf(state.locale || navigator.language);
        const weekday = (from.getUTCDay() - first + 7) % 7;
        const moves: Record<string, () => Date> = {
          ArrowLeft: () => addDays(from, -next),
          ArrowRight: () => addDays(from, next),
          ArrowUp: () => addDays(from, -7),
          ArrowDown: () => addDays(from, 7),
          Home: () => addDays(from, -weekday),
          End: () => addDays(from, 6 - weekday),
          PageUp: () => addMonths(from, event.shiftKey ? -12 : -1),
          PageDown: () => addMonths(from, event.shiftKey ? 12 : 1),
        };
        const move = moves[event.key];
        if (!move) return;
        event.preventDefault();
        go(move());
      });

      return {
        update(next, nextConfig) {
          const had = state?.value[10];
          state = next;
          config = nextConfig as CalendarOptions;
          popup.update(state, config);
          if (box.open) {
            render(false);
            const input = row?.querySelector('input');
            const time = state.value.slice(11, 16);
            // A value that had a time and has none was cleared.
            if (had && !time) pending = '';
            if (input && (had || time) && input !== document.activeElement) input.value = time;
          }
        },
        destroy: popup.destroy,
      };
    },
  };
}
