import axe from 'axe-core';
import { expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { calendar, timeSlots, wheels } from '../../src/pickers/index';
import '../../src/styles/theme.css';
import '../../src/styles/date-input.css';
import '../../src/styles/date-range.css';
import '../../src/styles/picker.css';
import '../../src/styles/calendar.css';
import '../../src/styles/wheels.css';
import '../../src/styles/time-slots.css';
import { inEveryTarget, type Screen } from './run';

const options = { format: 'dd/MM/yyyy HH:mm', displayZone: 'UTC' };
const slots = timeSlots({ start: '09:00', end: '11:00', step: 60 });

const find = <Type extends Element = HTMLElement>(screen: Screen, selector: string) =>
  screen.form.querySelector<Type & HTMLElement>(selector)!;
const dialog = (screen: Screen) => find<HTMLDialogElement>(screen, 'dialog');
const day = (screen: Screen, date: string) => find(screen, `dialog[open] [data-date="${date}"]`);
const items = (screen: Screen) => [
  ...screen.form.querySelectorAll<HTMLElement>('dialog[open] .lu-slots__item'),
];
const item = (screen: Screen, text: string) =>
  items(screen).find((element) => element.textContent === text)!;
const open = async (screen: Screen, which = 0) => {
  await userEvent.click(screen.form.querySelectorAll<HTMLElement>('.lu-date-input__button')[which]);
  await screen.settle();
};
const click = async (screen: Screen, element: HTMLElement) => {
  await userEvent.click(element);
  await screen.settle();
};
const value = (screen: Screen) => screen.last()?.value;

inEveryTarget(
  'times from a list',
  (start) => {
    const mount = (more: Record<string, unknown> = {}) =>
      start({ ...options, picker: calendar({ time: slots }), ...more });

    test('appears once a day is chosen, and choosing a time finishes', async () => {
      const onChange = vi.fn();
      const screen = await mount({ onChange, min: '2026-12-01', max: '2026-12-31' });
      await open(screen);
      expect(screen.form.querySelector('.lu-time')).toBeNull();
      const list = find(screen, '.lu-slots');
      expect(list.style.visibility).toBe('hidden');
      await click(screen, day(screen, '2026-12-24'));
      expect(list.style.visibility).toBe('');
      expect(items(screen).map((element) => element.textContent)).toEqual([
        '09:00',
        '10:00',
        '11:00',
      ]);
      await click(screen, item(screen, '10:00'));
      expect(dialog(screen).open).toBe(false);
      expect(screen.field.value).toBe('24/12/2026 10:00');
      expect(value(screen)).toBe('2026-12-24T10:00:00Z');
      expect(onChange).toHaveBeenCalledTimes(1);
    });

    test('follows the chosen day, keeping the time', async () => {
      const times = (date: string) => (date === '2026-12-24' ? ['09:00', '10:00'] : ['14:00']);
      const screen = await mount({
        picker: calendar({ time: timeSlots({ times }) }),
        value: '2026-12-24T10:00:00Z',
      });
      await open(screen);
      expect(item(screen, '10:00').getAttribute('aria-selected')).toBe('true');
      await click(screen, day(screen, '2026-12-28'));
      expect(items(screen).map((element) => element.textContent)).toEqual(['14:00']);
      expect(screen.field.value).toBe('28/12/2026 10:00');
    });

    test('marks the times that the rules refuse, or leaves them out', async () => {
      const isUnavailable = (dateTime: string) => dateTime === '2026-12-24T10:00:00';
      const screen = await mount({ isUnavailable, value: '2026-12-24T09:00:00Z' });
      await open(screen);
      expect(item(screen, '10:00').getAttribute('aria-disabled')).toBe('true');
      // Playwright does not click what is marked as disabled.
      item(screen, '10:00').click();
      expect(dialog(screen).open).toBe(true);
      await userEvent.keyboard('{Escape}');
      await screen.set({
        picker: calendar({ time: timeSlots({ times: ['10:00'], hideUnavailable: true }) }),
      });
      await open(screen);
      expect(items(screen)).toEqual([]);
      expect(find(screen, '.lu-slots__empty').textContent).toBe('No times available.');
    });

    test('is drawn again when the application brings new times', async () => {
      const screen = await mount({ value: '2026-12-24T09:00:00Z' });
      await open(screen);
      await screen.set({
        picker: calendar({ time: timeSlots({ times: ['09:00'], renderTime: () => 'two left' }) }),
      });
      expect(items(screen).map((element) => element.textContent)).toEqual(['two left']);
      await screen.set({ picker: calendar() });
      expect(dialog(screen).open).toBe(true);
    });

    test('is reached and used with the keyboard, without violations', async () => {
      const screen = await mount({ value: '2026-12-24T09:00:00Z' });
      await open(screen);
      expect((await axe.run(screen.form)).violations).toEqual([]);
      find(screen, '.lu-slots').focus();
      await userEvent.keyboard('{ArrowDown}{Enter}');
      await screen.settle();
      expect(screen.field.value).toBe('24/12/2026 10:00');
    });

    test('is one wheel on phones', async () => {
      const screen = await mount({
        picker: wheels({ time: slots }),
        value: '2026-12-24T09:00:00Z',
        isUnavailable: (dateTime: string) => dateTime.endsWith('11:00:00'),
      });
      await open(screen);
      const columns = [...screen.form.querySelectorAll<HTMLElement>('.lu-wheels__wheel')];
      expect(columns).toHaveLength(4);
      columns[3].focus();
      await userEvent.keyboard('{ArrowDown}');
      await screen.settle();
      await click(screen, find(screen, '.lu-wheels__confirm'));
      expect(value(screen)).toBe('2026-12-24T10:00:00Z');
    });

    test('cannot confirm a day without times', async () => {
      const screen = await mount({
        picker: wheels({ time: timeSlots({ times: () => [] }) }),
        value: '2026-12-24T09:00:00Z',
      });
      await open(screen);
      expect(find<HTMLButtonElement>(screen, '.lu-wheels__confirm').disabled).toBe(true);
    });

    test('changes nothing without time', async () => {
      const screen = await mount({ value: '2026-12-24T09:00:00Z' });
      await screen.set({ picker: undefined });
      expect(screen.form.querySelector('.lu-slots')).toBeNull();
    });
  },
  'DateTimeInput',
);

inEveryTarget(
  'times from a list in a period',
  (start) => {
    test('are offered to each side', async () => {
      const screen = await start({
        ...options,
        withTime: true,
        picker: calendar({ time: slots }),
      });
      await open(screen, 0);
      await click(screen, day(screen, find(screen, 'dialog[open] [data-date]').dataset.date!));
      await click(screen, item(screen, '09:00'));
      await open(screen, 1);
      const first = find(screen, 'dialog[open] [data-date]').dataset.date!;
      await click(screen, day(screen, first));
      await click(screen, item(screen, '11:00'));
      expect(value(screen)).toEqual({ start: `${first}T09:00:00Z`, end: `${first}T11:00:00Z` });
    });
  },
  'DateRangeInput',
);
