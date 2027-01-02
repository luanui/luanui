import { beforeEach, describe, expect, test, vi } from 'vitest';
import {
  browserEvent,
  erasesForward,
  followReset,
  hearReset,
  holdComposition,
  isFinished,
  isOn,
  type Link,
  momentOf,
  noteShown,
  showReason,
  stopFollowing,
} from '../../src/core/field';

test('isOn accepts an option written without a value', () => {
  expect([true, '', 'true'].map(isOn)).toEqual([true, true, true]);
  expect([false, undefined, null].map(isOn)).toEqual([false, false, false]);
});

test('keeps the moment on screen', () => {
  const link: Link = {};
  noteShown(link, '2026-12-24T10:00:00', '24/12/2026 10:00', '2026-12-24T10:00:00.000Z');
  expect(momentOf(link)).toBe('2026-12-24T10:00:00.000Z');
});

test('browserEvent takes the original event out of a wrapper', () => {
  const event = new Event('focus');
  expect(browserEvent(event)).toBe(event);
  expect(browserEvent({ nativeEvent: event } as unknown as Event)).toBe(event);
});

test('erasesForward recognizes the Delete key', () => {
  const input = (inputType: string) => new InputEvent('input', { inputType });
  expect(erasesForward(input('deleteContentForward'))).toBe(true);
  expect(erasesForward(input('deleteContentBackward'))).toBe(false);
});

test('showReason writes and removes the message, and accepts a missing field', () => {
  const field = document.createElement('input');
  showReason(field, 'impossible');
  expect(field.validationMessage).toBe('This date does not exist.');
  showReason(field, '');
  expect(field.validationMessage).toBe('');
  expect(() => showReason(undefined, 'impossible')).not.toThrow();
});

describe('followReset', () => {
  let form: HTMLFormElement;
  let field: HTMLInputElement;
  let link: Link;
  const onInput = vi.fn();
  const wait = () => new Promise((resolve) => setTimeout(resolve, 10));

  beforeEach(() => {
    onInput.mockClear();
    link = {};
    form = document.createElement('form');
    field = document.createElement('input');
    field.addEventListener('input', onInput);
    form.append(field);
    document.body.replaceChildren(form);
    followReset(link, field, '1990-05-10');
  });

  test('gives the initial value back as an edit', async () => {
    form.reset();
    await wait();
    expect(field.value).toBe('1990-05-10');
    expect(onInput).toHaveBeenCalledTimes(1);
  });

  test('ignores a prevented reset and the reset of another form', async () => {
    form.addEventListener('reset', (event) => event.preventDefault());
    form.reset();
    const other = document.createElement('form');
    document.body.append(other);
    other.reset();
    await wait();
    expect(onInput).not.toHaveBeenCalled();
  });

  test('stops when asked, even with a reset in progress', async () => {
    form.reset();
    stopFollowing(link);
    stopFollowing(link);
    form.reset();
    await wait();
    expect(onInput).not.toHaveBeenCalled();
  });
});

test('a reset is heard where the field is moved to, until asked to stop', () => {
  const host = document.body.appendChild(document.createElement('div'));
  const inside = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('form'));
  const outside = document.body.appendChild(document.createElement('form'));
  const field = outside.appendChild(document.createElement('input'));
  const heard = vi.fn();
  const stop = hearReset(field, heard);
  const move = (form: HTMLFormElement) => {
    form.append(field);
    field.dispatchEvent(new Event('lu-moved'));
  };
  outside.reset();
  move(inside);
  outside.reset();
  inside.reset();
  expect(heard).toHaveBeenCalledTimes(2);
  stop();
  move(outside);
  outside.reset();
  expect(heard).toHaveBeenCalledTimes(2);
  document.body.replaceChildren();
});

test('typing inside a shadow root is not finished', () => {
  const host = document.body.appendChild(document.createElement('div'));
  const field = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('input'));
  field.focus();
  expect(isFinished(new Event('input'), field)).toBe(false);
  field.blur();
  expect(isFinished(new Event('input'), field)).toBe(true);
  host.remove();
});

test('what an input method composes is heard once, when it is done', () => {
  const box = document.createElement('div');
  const field = box.appendChild(document.createElement('input'));
  const heard: string[] = [];
  field.addEventListener('input', (event) => heard.push((event as InputEvent).inputType));
  // A component drawn twice, as in React's strict mode.
  holdComposition(box);
  holdComposition(box);
  field.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }));
  expect(heard).toEqual([]);
  field.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }));
  expect(heard).toEqual(['insertText']);
});
