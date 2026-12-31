// What every field drawn by a controller shares, in the cases their scenarios do not reach.
import { afterEach, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { createEntry, createSync } from '../../src/core/entry';
import type { PickerState } from '../../src/core/picker';

afterEach(() => document.body.replaceChildren());

const state = { submitted: '', message: '' };

function open() {
  const form = document.body.appendChild(document.createElement('form'));
  const box = form.appendChild(document.createElement('div'));
  const field = box.appendChild(document.createElement('input'));
  const extra = box.appendChild(document.createElement('button'));
  extra.type = 'button';
  const hooks = { focus: vi.fn(), leave: vi.fn(), reset: vi.fn() };
  return { form, box, field, extra, hooks, entry: createEntry(box, field, hooks) };
}

test('the focus moving inside the component is neither leaving nor arriving', async () => {
  const { field, extra, hooks } = open();
  await userEvent.click(field);
  await userEvent.click(extra);
  await userEvent.click(field);
  expect(hooks.focus).toHaveBeenCalledTimes(1);
  expect(hooks.leave).not.toHaveBeenCalled();
  field.blur();
  expect(hooks.leave).toHaveBeenCalledTimes(1);
});

test('the reset of another form changes nothing', async () => {
  const { form, hooks } = open();
  const other = document.body.appendChild(document.createElement('form'));
  other.reset();
  form.reset();
  await vi.waitFor(() => expect(hooks.reset).toHaveBeenCalledTimes(1));
});

test('keeps the classes the field has, and tells an extra of the application the situation', () => {
  const { field, entry } = open();
  field.className = 'own';
  const update = vi.fn();
  const addon = { type: 'mine', attach: () => ({ update, destroy: vi.fn() }) };
  entry.apply({ fieldClass: 'own more', addons: [addon] }, state);
  expect([...field.classList]).toEqual(['own', 'more']);
  entry.apply({ addons: [addon] }, state);
  // The class the framework wrote stays.
  expect([...field.classList]).toEqual(['own']);
  // These fields refuse no date, since they have none.
  expect((update.mock.lastCall![0] as PickerState).check('2027-01-01')).toBeNull();
  entry.destroy();
});

/** A field whose text is what it delivers, and an application that writes back when the test says. */
function synced(initial?: string) {
  let text = '';
  const box = document.body.appendChild(document.createElement('input'));
  box.focus();
  const sync = createSync(
    (value) => (text = String(value ?? '')),
    () => text || null,
    box,
  );
  sync.update(initial);
  return {
    sync,
    type(next: string) {
      sync.edited();
      text = next;
    },
    give(value: string | null) {
      sync.update(value);
      return text;
    },
    leave: () => box.blur(),
    shown: () => text,
  };
}

test('values written back late, in their order, do not overwrite what was typed since', () => {
  const field = synced();
  for (const text of ['1', '12', '1', '12', '123']) field.type(text);
  for (const late of ['1', '12', '1', '12', '123']) expect(field.give(late)).toBe('123');
  // With nothing on the way, the same value is now one the application means.
  expect(field.give('1')).toBe('1');
});

test('an older value that never comes back is dropped by the echo of a newer one', () => {
  const field = synced('');
  for (const text of ['1', '12', '123']) field.type(text);
  expect(field.give('12')).toBe('123');
  expect(field.give('1')).toBe('1');
});

test('the echo of the current value ends the wait', () => {
  const field = synced('');
  field.type('1');
  field.type('12');
  expect(field.give('12')).toBe('12');
  expect(field.give('1')).toBe('1');
});

test('a value that has already come back is applied when given again', () => {
  const field = synced('');
  for (const text of ['1', '10']) {
    field.type(text);
    field.give(text);
  }
  field.type('100');
  expect(field.give('1')).toBe('1');
});

test('from outside the field, an earlier value is applied', () => {
  const field = synced('');
  field.type('1');
  field.type('12');
  field.leave();
  expect(field.give('1')).toBe('1');
});
