// What every field drawn by a controller shares, in the cases their scenarios do not reach.
import { afterEach, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { createEntry } from '../../src/core/entry';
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
