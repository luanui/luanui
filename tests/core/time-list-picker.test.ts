import { afterEach, expect, test, vi } from 'vitest';
import type { PickerState, TimeChoices } from '../../src/core/picker';
import { timeList } from '../../src/pickers/index';
import '../../src/styles/theme.css';
import '../../src/styles/time-select.css';

let destroy = () => {};

afterEach(() => {
  destroy();
  destroy = () => {};
  document.body.replaceChildren();
  vi.useRealTimers();
});

const times = (hours: number[], disabled: number[] = []) =>
  hours.map((hour) => {
    const text = `${String(hour).padStart(2, '0')}:00`;
    return { value: `${text}:00`, text, disabled: disabled.includes(hour) };
  });

function attach(state: Partial<PickerState> = {}, list: Partial<TimeChoices> = {}) {
  const container = document.createElement('div');
  const field = document.createElement('input');
  container.append(field);
  document.body.append(container);
  const select = vi.fn();
  const handle = timeList().attach({ container, field, select });
  const situation = {
    value: '',
    disabled: false,
    readOnly: false,
    check: () => null,
    list: { choices: times([8, 9, 10], [8]), label: 'Time', empty: 'None', ...list },
    ...state,
  } as PickerState;
  handle.update(situation, undefined);
  destroy = () => handle.destroy();
  const box = container.querySelector<HTMLElement>('.lu-time-list')!;
  const press = (key: string, more: KeyboardEventInit = {}) => {
    const event = new KeyboardEvent('keydown', { key, cancelable: true, ...more });
    field.dispatchEvent(event);
    return event.defaultPrevented;
  };
  const active = () => box.querySelector('[data-active]')?.textContent;
  const isOpen = () => box.matches(':popover-open');
  const update = (more: Partial<PickerState> = {}) =>
    handle.update({ ...situation, ...more }, undefined);
  return { container, field, box, handle, select, press, active, isOpen, update };
}

test('opens on the first time that can be chosen', () => {
  const { field, press, active, isOpen } = attach();
  expect(press('ArrowDown')).toBe(true);
  expect(isOpen()).toBe(true);
  expect(active()).toBe('09:00');
  expect(field.getAttribute('aria-expanded')).toBe('true');
});

test('knows it was closed by a move in the page, which hides it without a word', () => {
  const onClose = vi.fn();
  const { container, field, press, isOpen } = attach({ onClose });
  const move = () => {
    document.body.append(container);
    field.dispatchEvent(new Event('lu-moved'));
  };
  move();
  expect(onClose).not.toHaveBeenCalled();
  press('ArrowDown');
  move();
  expect(isOpen()).toBe(false);
  expect(field.getAttribute('aria-expanded')).toBe('false');
  expect(onClose).toHaveBeenCalledTimes(1);
  press('ArrowDown');
  expect(isOpen()).toBe(true);
});

test('ignores keys that are not its own', () => {
  const { press, isOpen } = attach();
  expect(press('x')).toBe(false);
  expect(press('1', { ctrlKey: true })).toBe(false);
  expect(press('1', { metaKey: true })).toBe(false);
  expect(press('Escape')).toBe(false);
  expect(press('Tab')).toBe(false);
  expect(isOpen()).toBe(false);
});

test('opens at an end with Home and End', () => {
  const { press, active } = attach();
  press('End');
  expect(active()).toBe('10:00');
  press('Escape');
  press('Home');
  expect(active()).toBe('08:00');
});

test('chooses only what can be chosen', () => {
  const { box, press, select, isOpen } = attach();
  press('ArrowDown');
  press('ArrowUp');
  box.querySelector<HTMLElement>('[role=option]')!.click();
  expect(select).not.toHaveBeenCalled();
  expect(isOpen()).toBe(true);
  press('Enter');
  expect(select).not.toHaveBeenCalled();
  expect(isOpen()).toBe(false);
  press('ArrowDown');
  press(' ');
  expect(select).toHaveBeenCalledWith('09:00:00');
});

test('forgets what was typed after a moment, and keeps the place when nothing matches', () => {
  vi.useFakeTimers();
  const { press, active } = attach();
  press('1');
  expect(active()).toBe('10:00');
  press('7');
  expect(active()).toBe('10:00');
  vi.advanceTimersByTime(1100);
  press('9');
  expect(active()).toBe('09:00');
});

test('is not moved by the pointer, and scrolls the list only', () => {
  const { box, press, active } = attach({}, { choices: times([...Array(24).keys()]) });
  press('ArrowDown');
  press('End');
  expect(box.scrollTop).toBeGreaterThan(0);
  press('Home');
  expect(box.scrollTop).toBeLessThan(10);
  box.children[2].dispatchEvent(new PointerEvent('pointermove'));
  expect(active()).toBe('00:00');
  const event = new MouseEvent('mousedown', { cancelable: true });
  box.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(true);
});

test('opens above a field at the bottom of the screen', () => {
  const { container, field, box, press } = attach();
  container.style.cssText = 'position: fixed; bottom: 0; left: 0';
  press('ArrowDown');
  expect(box.getBoundingClientRect().bottom).toBeLessThanOrEqual(field.getBoundingClientRect().top);
  dispatchEvent(new Event('resize'));
});

test('has no active time when there is none', () => {
  const { field, box, press, select } = attach({}, { choices: [] });
  press('ArrowDown');
  expect(box.textContent).toBe('None');
  expect(field.hasAttribute('aria-activedescendant')).toBe(false);
  press('Enter');
  expect(select).not.toHaveBeenCalled();
});

test('a read-only or disabled input neither opens nor takes keys', () => {
  for (const state of [{ readOnly: true }, { disabled: true }]) {
    const { field, press, isOpen } = attach(state);
    expect(press('ArrowDown')).toBe(false);
    field.click();
    expect(isOpen()).toBe(false);
    destroy();
  }
  destroy = () => {};
});

test('closes when the input stops accepting choices', () => {
  const { field, update, isOpen } = attach();
  update();
  field.click();
  update();
  expect(isOpen()).toBe(true);
  update({ readOnly: true });
  expect(isOpen()).toBe(false);
});

test('leaves nothing behind', () => {
  const { container, field, handle, press } = attach();
  press('1');
  handle.destroy();
  destroy = () => {};
  expect(container.children.length).toBe(1);
  expect(field.hasAttribute('role')).toBe(false);
});

test('moves through the times while open', () => {
  const { press, active } = attach({}, { choices: times([...Array(24).keys()]) });
  press('ArrowDown');
  press('ArrowDown');
  expect(active()).toBe('01:00');
  press('PageDown');
  expect(active()).toBe('11:00');
  press('PageUp');
  expect(active()).toBe('01:00');
});

test('opens on the chosen time, and closes on a second click or on leaving', () => {
  const { field, active, isOpen } = attach({ value: '10:00:00' });
  field.click();
  expect(active()).toBe('10:00');
  field.click();
  expect(isOpen()).toBe(false);
  field.click();
  field.dispatchEvent(new FocusEvent('blur'));
  expect(isOpen()).toBe(false);
});

test('keeps the active time, not its place, when the times change', () => {
  const { press, active, update, select, isOpen } = attach({}, { choices: times([8, 9, 10]) });
  press('ArrowDown');
  update({ list: { choices: times([15, 16, 8, 9]), label: 'Time', empty: 'None' } });
  expect(active()).toBe('08:00');
  update({ list: { choices: times([7, 8], [8]), label: 'Time', empty: 'None' } });
  expect(active()).toBe('08:00');
  press('Enter');
  expect(select).not.toHaveBeenCalled();
  expect(isOpen()).toBe(false);
});

test('leaves nothing active when the active time is gone', () => {
  const { field, press, active, update, select } = attach({}, { choices: times([8, 9]) });
  press('ArrowDown');
  for (const hours of [
    [15, 16],
    [16, 17],
  ]) {
    update({ list: { choices: times(hours), label: 'Time', empty: 'None' } });
    expect(active()).toBeUndefined();
    expect(field.hasAttribute('aria-activedescendant')).toBe(false);
  }
  press('Enter');
  expect(select).not.toHaveBeenCalled();
});
