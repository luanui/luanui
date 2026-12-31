import { afterEach, describe, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import type { Choice, PickerState, TimeSlots } from '../../src/core/picker';
import { timeSlots } from '../../src/pickers/index';

const day = '2026-12-24';
const state = (more: Partial<PickerState> = {}) =>
  ({
    format: 'dd/MM/yyyy HH:mm',
    locale: 'en',
    check: () => null,
    time: { write: ({ H, m, s }: Choice) => [H, m, s].map((it) => `0${it}`.slice(-2)).join(':') },
    ...more,
  }) as PickerState;
const texts = (slots: TimeSlots, more?: Partial<PickerState>) =>
  slots.choices(day, state(more)).map((choice) => choice.text);

afterEach(() => document.body.replaceChildren());

describe('the times of a day', () => {
  test('come from a range, a list or a function of the day', () => {
    expect(texts(timeSlots({ start: '09:00', end: '10:00' }))).toEqual(['09:00', '09:30', '10:00']);
    expect(texts(timeSlots({ start: '09:00', end: '10:00', step: 60 }))).toHaveLength(2);
    expect(texts(timeSlots({ times: ['08:15'] }))).toEqual(['08:15']);
    const times = vi.fn(() => ['11:00']);
    expect(texts(timeSlots({ times }))).toEqual(['11:00']);
    expect(times).toHaveBeenCalledWith(day);
  });

  test('are written in the clock of the field', () => {
    const slots = timeSlots({ times: ['00:05', '13:00'] });
    expect(texts(slots, { format: 'MM/dd/yyyy hh:mm a' })).toEqual(['12:05 AM', '01:00 PM']);
    expect(texts(slots, { format: 'dd/MM/yyyy HH:mm:ss' })).toEqual(['00:05:00', '13:00:00']);
  });

  test('refused by the input are unavailable, or left out', () => {
    const check = (value: string) => (value.endsWith('09:00:00') ? 'unavailable' : null);
    const range = { start: '09:00', end: '09:30' };
    expect(timeSlots(range).choices(day, state({ check }))[0].disabled).toBe(true);
    expect(texts(timeSlots({ ...range, hideUnavailable: true }), { check })).toEqual(['09:30']);
  });
});

describe('the list', () => {
  function open(slots: TimeSlots, time = '', more?: Partial<PickerState>) {
    const chosen = vi.fn();
    const list = slots.list(chosen);
    document.body.append(list.element);
    const draw = (from = slots, date = day, at = time) => list.draw(from, date, at, state(more));
    draw();
    list.element.focus();
    const items = () => [...list.element.querySelectorAll<HTMLElement>('[role=option]')];
    const active = () => list.element.querySelector('[data-active]')?.textContent;
    return { chosen, list, draw, items, active };
  }
  const hours = timeSlots({ start: '00:00', end: '23:00', step: 60 });

  test('is kept out of sight until there is a day', () => {
    const { list, draw, items } = open(hours);
    draw(hours, '');
    expect(list.element.style.visibility).toBe('hidden');
    draw(hours);
    expect(list.element.style.visibility).toBe('');
    expect(items()).toHaveLength(24);
  });

  test('moves with the keys, finds by digits and chooses', async () => {
    const { chosen, active } = open(hours, '10:00:00');
    expect(active()).toBe('10:00');
    for (const [key, expected] of [
      ['{ArrowDown}', '11:00'],
      ['{ArrowUp}', '10:00'],
      ['{PageDown}', '20:00'],
      ['{PageUp}', '10:00'],
      ['{End}', '23:00'],
      ['{Home}', '00:00'],
      ['15', '15:00'],
    ]) {
      await userEvent.keyboard(key);
      expect(active()).toBe(expected);
    }
    await userEvent.keyboard('x{Control>}a{/Control}{Shift}');
    expect(active()).toBe('15:00');
    await userEvent.keyboard('{Enter}');
    expect(chosen).toHaveBeenLastCalledWith('15:00:00');
    await userEvent.keyboard('{ArrowDown} ');
    expect(chosen).toHaveBeenLastCalledWith('16:00:00');
  });

  test('keeps digits that find nothing where it is', async () => {
    const { active } = open(timeSlots({ times: ['10:00', '11:00'] }));
    await userEvent.keyboard('9');
    expect(active()).toBe('10:00');
  });

  test('does not choose an unavailable time', async () => {
    const check = (value: string) => (value.endsWith('00:00:00') ? 'unavailable' : null);
    const { chosen, items, active } = open(hours, '', { check });
    expect(active()).toBe('01:00');
    // Playwright does not click what is marked as disabled.
    items()[0].click();
    items()[2].click();
    items()[2].parentElement!.click();
    expect(chosen.mock.calls).toEqual([['02:00:00']]);
  });

  test('is drawn again only when something changed', () => {
    const { draw, items } = open(hours);
    const first = items()[0];
    draw();
    expect(items()[0]).toBe(first);
    draw(timeSlots({ times: ['00:00'], renderTime: (time, date) => `${date} ${time}` }));
    expect(items()[0].textContent).toBe(`${day} 00:00:00`);
  });

  test('keeps what is highlighted until the day or the time changes', async () => {
    const { chosen, draw, active } = open(hours);
    const some = (times: string[]) => timeSlots({ times });
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    draw(some(['15:00', '02:00', '03:00']));
    expect(active()).toBe('02:00');
    draw(some(['15:00', '16:00']));
    draw(some(['16:00', '17:00']));
    expect(active()).toBeUndefined();
    await userEvent.keyboard('{Enter}');
    expect(chosen).not.toHaveBeenCalled();
    // Another day starts over, also one whose times arrive later.
    draw(some([]), '2026-12-25');
    draw(some(['09:00', '10:00']), '2026-12-25');
    expect(active()).toBe('09:00');
    draw(some(['09:00', '10:00']), '2026-12-25', '10:00:00');
    expect(active()).toBe('10:00');
  });

  test('highlights no other time once there was one', () => {
    const { draw, active } = open(hours, '10:00:00');
    const some = timeSlots({ times: ['14:00'] });
    draw(some, '2026-12-25', '');
    expect(active()).toBeUndefined();
    draw(hours, '2026-12-26', '');
    expect(active()).toBeUndefined();
  });

  test('says when there is no time', async () => {
    const { list, chosen, items } = open(timeSlots({ times: [] }));
    expect(items()[0].textContent).toBe('No times available.');
    expect(list.element.hasAttribute('aria-activedescendant')).toBe(false);
    await userEvent.keyboard('{ArrowDown}{Enter}');
    expect(chosen).not.toHaveBeenCalled();
  });
});

describe('the wheel', () => {
  const slots = timeSlots({ times: ['09:00', '10:00'] });

  const check = (value: string) => (value.endsWith('09:00:00') ? 'unavailable' : null);

  test('keeps the time there is, also a refused one', () => {
    const choice: Choice = { H: 9, m: 0, s: 0 };
    const column = slots.column(day, state({ check }), choice);
    expect(column.values).toEqual([0, 1]);
    expect(column.read(choice)).toBe(0);
    expect(column.text(1)).toBe('10:00');
    expect(column.none).toBe(false);
  });

  test('takes no other time in the place of one it does not offer', () => {
    const choice: Choice = { H: 3, m: 7, s: 0 };
    const column = slots.column(day, state(), choice);
    expect(choice).toMatchObject({ H: 3, m: 7 });
    expect(column.values).toEqual([-1, 0, 1]);
    expect(column.read(choice)).toBe(-1);
    expect(column.text(-1)).toBe('--:--');
    expect(column.none).toBe(true);
    // Its row chooses nothing.
    column.write(choice, -1);
    expect(choice.H).toBe(3);
    column.write(choice, 0);
    expect(choice.H).toBe(9);
  });

  test('opens a wheel without a time on the first available one, only once', () => {
    const choice: Choice = { H: 3, m: 7, s: 0, blank: 1 };
    slots.column(day, state({ check }), choice);
    expect(choice.H).toBe(10);
    timeSlots({ times: ['11:00'] }).column(day, state(), choice);
    expect(choice.H).toBe(10);
    const all: Choice = { H: 0, m: 0, s: 0, blank: 1 };
    slots.column(day, state({ check: () => 'unavailable' }), all);
    expect(all.H).toBe(9);
  });

  test('has nothing to choose on a day without times', () => {
    const choice: Choice = { H: 0, m: 0, s: 0, blank: 1 };
    const column = timeSlots({ times: [] }).column(day, state(), choice);
    expect(column.none).toBe(true);
    expect(column.values).toEqual([-1]);
    expect(column.text(-1)).toBe('No times available.');
  });
});
