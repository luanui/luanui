import { afterEach, expect, test, vi } from 'vitest';
import type { PickerState } from '../../src/core/picker';
import { timePicking } from '../../src/core/time';
import { calendar, timeSlots, wheels } from '../../src/pickers/index';
import '../../src/styles/theme.css';
import '../../src/styles/picker.css';
import '../../src/styles/wheels.css';

const restore: (() => void)[] = [];

afterEach(() => {
  restore.splice(0).forEach((undo) => undo());
  document.body.replaceChildren();
});

/** A browser without the information about weeks. */
function forgetWeeks(): void {
  const prototype = Intl.Locale.prototype;
  for (const name of ['getWeekInfo', 'weekInfo']) {
    const descriptor = Object.getOwnPropertyDescriptor(prototype, name);
    if (!descriptor) continue;
    delete (prototype as unknown as Record<string, unknown>)[name];
    restore.push(() => Object.defineProperty(prototype, name, descriptor));
  }
}

function attach(picker: ReturnType<typeof calendar>, state: Partial<PickerState>) {
  const container = document.createElement('div');
  const field = document.createElement('input');
  container.append(field);
  document.body.append(container);
  const select = vi.fn();
  const handle = picker.attach({ container, field, select });
  const situation = { value: '2026-12-24', check: () => null, ...state } as PickerState;
  handle.update(situation, picker.config);
  restore.push(() => handle.destroy());
  const update = (more: Partial<PickerState> = {}, config = picker.config) =>
    handle.update({ ...situation, ...more }, config);
  return { container, field, handle, select, update };
}

test.each([
  ['en-US', 'Sun'],
  ['en-GB', 'Mon'],
])('without information about weeks, %s starts on %s', (locale, first) => {
  forgetWeeks();
  const { container } = attach(calendar(), { locale });
  container.querySelector<HTMLButtonElement>('.lu-date-input__button')!.click();
  expect(container.querySelector('th')!.textContent).toBe(first);
});

test('a read-only input does not open the picker by the keyboard', () => {
  const { container, field } = attach(calendar(), { readOnly: true });
  field.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', altKey: true }));
  expect(container.querySelector('dialog')!.open).toBe(false);
});

test('a wheel still moving when the picker closes changes nothing', async () => {
  const { container } = attach(wheels(), {});
  container.querySelector<HTMLButtonElement>('.lu-date-input__button')!.click();
  const wheel = container.querySelector<HTMLElement>('.lu-wheels__wheel--y')!;
  const selected = () => wheel.querySelector('[aria-selected="true"]')!.textContent;
  wheel.dispatchEvent(new Event('scroll'));
  container.querySelector('dialog')!.close();
  wheel.scrollTop = 0;
  await new Promise((resolve) => setTimeout(resolve, 200));
  expect(selected()).toBe('2026');
});

function openCalendar(options: Parameters<typeof calendar>[0], value: string) {
  const { container } = attach(calendar(options), { value, locale: 'en-US' });
  container.querySelector<HTMLButtonElement>('.lu-date-input__button')!.click();
  return (from: string, key: string) => {
    container
      .querySelector(from)!
      .dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    return container.querySelector<HTMLElement>('[tabindex="0"][data-date]')!.dataset.date;
  };
}

test('the keyboard stops at the last year there is', () => {
  const press = openCalendar({}, '9999-12-31');
  expect(press('[data-date="9999-12-31"]', 'ArrowRight')).toBe('9999-12-31');
});

test('keys of the days follow the first day of the application, and only on days', () => {
  // 24 December 2026 is a Thursday.
  const press = openCalendar({ firstDay: 3 }, '2026-12-24');
  expect(press('.lu-calendar__month', 'ArrowRight')).toBe('2026-12-24');
  expect(press('[data-date="2026-12-24"]', 'Home')).toBe('2026-12-23');
});

test('keys of the days follow the browser without a locale', () => {
  const { container } = attach(calendar(), {});
  container.querySelector<HTMLButtonElement>('.lu-date-input__button')!.click();
  container
    .querySelector('[data-date="2026-12-24"]')!
    .dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
  const focused = container.querySelector<HTMLElement>('[tabindex="0"][data-date]')!;
  // The tests run in a browser in English of the United States, where weeks start on Sunday.
  expect(focused.dataset.date).toBe('2026-12-20');
});

const settled = () => new Promise((resolve) => setTimeout(resolve, 200));

function openWheels(state: Partial<PickerState>, options?: Parameters<typeof wheels>[0]) {
  const picker = attach(wheels(options), { locale: 'en-GB', ...state });
  const { container } = picker;
  container.querySelector<HTMLButtonElement>('.lu-date-input__button')!.click();
  return {
    ...picker,
    box: container.querySelector('dialog')!,
    confirm: () => container.querySelector<HTMLButtonElement>('.lu-wheels__confirm')!,
    selected: (name: string) =>
      container.querySelector(`.lu-wheels__wheel--${name} [aria-selected="true"]`)?.textContent,
  };
}

const listOf = (hours: number[], disabled: number[] = []) => ({
  label: 'Time',
  empty: 'None',
  choices: hours.map((hour) => {
    const text = `${String(hour).padStart(2, '0')}:00`;
    return { value: `${text}:00`, text, disabled: disabled.includes(hour) };
  }),
});

test('a wheel of a list keeps its time when the times change', async () => {
  const { box, confirm, selected, select, update } = openWheels({
    value: '08:00:00',
    list: listOf([8, 9]),
  });
  update({ list: listOf([6, 7, 8, 9]) });
  await settled();
  expect(box.open).toBe(true);
  expect(selected('t')).toBe('08:00');
  // Refused now, it is still the one on screen.
  update({ list: listOf([6, 7, 8, 9], [8]) });
  await settled();
  expect(selected('t')).toBe('08:00');
  expect(confirm().disabled).toBe(true);
  update({ list: listOf([15, 8]) });
  confirm().click();
  expect(select).toHaveBeenCalledWith('08:00:00');
});

test.each([
  ['others', [15, 16]],
  ['none', []],
])('wheels close when the time of a list gives way to %s', async (_, hours) => {
  const { box, select, update } = openWheels({ value: '08:00:00', list: listOf([8, 9]) });
  update({ list: listOf(hours) });
  await settled();
  expect(box.open).toBe(false);
  expect(select).not.toHaveBeenCalled();
});

test('wheels of a list without times stay, and show the times that arrive', () => {
  const { box, update } = openWheels({ value: '', list: listOf([]) });
  update();
  expect(box.open).toBe(true);
  update({ list: listOf([15]) });
  expect(box.open).toBe(true);
  expect(box.querySelector('[aria-selected="true"]')!.textContent).toContain('15');
});

test('wheels do not close for what was on screen the time before', () => {
  const { container, box, update } = openWheels({ value: '08:00:00', list: listOf([8, 9]) });
  box.close();
  const now = { value: '', list: listOf([15, 16]) };
  update(now);
  container.addEventListener('focusin', () => update(now), { once: true });
  container.querySelector<HTMLButtonElement>('.lu-date-input__button')!.click();
  expect(box.open).toBe(true);
});

const time = (step = 1, kind = 'H') => timePicking('local', step, [{ kind, size: 2, after: '' }]);
const moment = '2026-12-24T08:45:00';

test('a wheel of times closes rather than take another one', async () => {
  const options = { time: timeSlots({ times: ['07:00', '08:45'], hideUnavailable: true }) };
  const { box, selected, select, update } = openWheels(
    { value: moment, time: time(), format: 'HH:mm' },
    options,
  );
  expect(selected('t')).toBe('08:45');
  update({ check: (value) => (value.endsWith('08:45:00') ? 'unavailable' : null) });
  await settled();
  expect(box.open).toBe(false);
  expect(select).not.toHaveBeenCalled();
});

test('a wheel of times takes none in the place of a time it does not offer', async () => {
  const options = { time: timeSlots({ times: ['07:00', '09:00'] }) };
  const state = { value: moment, time: time(), format: 'HH:mm' };
  const { confirm, selected, select } = openWheels(state, options);
  await settled();
  expect(selected('t')).toBeUndefined();
  confirm().click();
  expect(select).not.toHaveBeenCalled();
});

test('a wheel of times opened without one selects none, and asks the rules for real times', async () => {
  // Now is one of the times of the list.
  vi.useFakeTimers({ toFake: ['Date'] });
  restore.push(() => void vi.useRealTimers());
  vi.setSystemTime('2026-12-24T07:00:00');
  const check = vi.fn<(value: string) => null>(() => null);
  const options = { time: timeSlots({ times: ['07:00', '09:00'] }) };
  const state = { value: '2026-12-24', time: time(), format: 'HH:mm', check };
  const { confirm, selected, select, update } = openWheels(state, options);
  await settled();
  update(state);
  expect(selected('t')).toBeUndefined();
  confirm().click();
  expect(confirm().disabled).toBe(true);
  expect(select).not.toHaveBeenCalled();
  for (const [value] of check.mock.calls)
    expect(value).toMatch(/^\d{4}-\d\d-\d\d(T\d\d:\d\d:00)?$/);
});
test('another step does not move the minute by itself', async () => {
  const { confirm, selected, select, update } = openWheels({ value: moment, time: time() });
  await settled();
  update({
    time: time(30),
    check: (value) => (+value.slice(14, 16) % 30 ? 'off-interval' : null),
  });
  // Before the wheels come to rest, and after.
  confirm().click();
  await settled();
  expect(selected('m')).toBe('30');
  expect(confirm().disabled).toBe(true);
  expect(select).not.toHaveBeenCalled();
});

test('a time is not rounded by the wheels coming to rest', async () => {
  const value = '2026-12-24T08:45:30';
  const { confirm, select } = openWheels({ value, time: time() });
  await settled();
  confirm().click();
  expect(select).toHaveBeenCalledWith(value);
});

test('wheels close when another clock asks for other wheels', () => {
  const { box, update } = openWheels({ value: moment, time: time() });
  update({ time: time(1, 'h') });
  expect(box.open).toBe(false);
});

test.each([
  ['wheels', wheels],
  ['calendar', calendar],
])('%s can be updated by a focus handler while opening', (_, create) => {
  const errors: unknown[] = [];
  const { container, update } = attach(create(), {});
  const onFocus = () => {
    try {
      update({ min: '2026-01-01' });
    } catch (error) {
      errors.push(error);
    }
  };
  const button = container.querySelector<HTMLButtonElement>('.lu-date-input__button')!;
  const box = container.querySelector('dialog')!;
  // The second time, what the first one left is there.
  for (let times = 0; times < 2; times++) {
    // Once, as the `onFocus` of a component: the calendar focuses its day again when updated.
    container.addEventListener('focusin', onFocus, { once: true });
    button.click();
    expect(box.open).toBe(true);
    expect(box.querySelector('.lu-picker__content')).not.toBeNull();
    box.close();
  }
  expect(errors).toEqual([]);
});
