import { afterEach, expect, test, vi } from 'vitest';
import {
  dateOf,
  focusMoved,
  followFocus,
  hasLeft,
  isFilled,
  isFinished,
  type Link,
  noteChange,
  noteShown,
  takeChange,
} from '../../src/core/field';

afterEach(() => document.body.replaceChildren());

function component() {
  const container = document.createElement('div');
  const field = document.createElement('input');
  const button = document.createElement('button');
  const dialog = document.createElement('dialog');
  container.append(field, button, dialog);
  const outside = document.createElement('button');
  document.body.append(container, outside);
  return { container, field, button, dialog, outside };
}

test('the link remembers what the input shows', () => {
  const link: Link = {};
  expect([dateOf(link), isFilled(link)]).toEqual(['', false]);
  noteShown(link, '2026-12-24', '24/12/2026');
  expect([dateOf(link), isFilled(link)]).toEqual(['2026-12-24', true]);
  noteShown(link, '', '');
  expect([dateOf(link), isFilled(link)]).toEqual(['', false]);
});

test('a change is given once', () => {
  const link: Link = {};
  noteChange(link, 'change');
  expect(takeChange(link)).toBe('change');
  expect(takeChange(link)).toBeUndefined();
});

test('arriving and leaving are told apart from moving inside', () => {
  const link: Link = {};
  expect(focusMoved(link, false)).toBe(false);
  expect(focusMoved(link, true)).toBe(true);
  expect(focusMoved(link, true)).toBe(false);
  expect(focusMoved(link, false)).toBe(true);
});

test('the parts of the component and an open dialog are not outside', () => {
  const { container, button, dialog, outside } = component();
  expect(hasLeft(container, button)).toBe(false);
  expect(hasLeft(container, outside)).toBe(true);
  expect(hasLeft(container, null)).toBe(true);
  dialog.show();
  expect(hasLeft(container, null)).toBe(false);
  expect(hasLeft(null, button)).toBe(true);
});

test('the field is told when the focus leaves through another part', () => {
  const { container, field, button, outside } = component();
  followFocus(container, field);
  const onBlur = vi.fn();
  field.addEventListener('blur', onBlur);

  field.focus();
  button.focus();
  expect(onBlur).toHaveBeenCalledTimes(1);

  onBlur.mockClear();
  outside.focus();
  expect(onBlur).toHaveBeenCalledTimes(1);
});

test('a change is finished when a picker says so, or when the field does not have the focus', () => {
  const { field } = component();
  const event = (finished?: boolean) => Object.assign(new Event('input'), { finished });
  expect(isFinished(new Event('input'), field)).toBe(true);
  field.focus();
  expect(isFinished(new Event('input'), field)).toBe(false);
  expect(isFinished(event(true), field)).toBe(true);
  field.blur();
  expect(isFinished(event(false), field)).toBe(false);
});
