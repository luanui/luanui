import { afterEach, expect, test, vi } from 'vitest';
import {
  type AddonsLink,
  detachAddons,
  formatDate,
  type Picker,
  type PickerLink,
  type PickerParts,
  type PickerState,
  syncAddons,
  syncPicker,
} from '../../src/core/picker';

const state = { value: '' } as PickerState;
const container = document.createElement('div');
const field = document.createElement('input');

afterEach(() => vi.clearAllMocks());

function picker(type: string, config?: unknown) {
  const handle = { update: vi.fn(), destroy: vi.fn() };
  const attach = vi.fn<(parts: PickerParts) => typeof handle>(() => handle);
  const value: Picker = { type, config, attach };
  return { value, handle, attach };
}

test('a picker is created once, updated, replaced and removed', () => {
  const link: PickerLink = {};
  const first = picker('a', 1);
  syncPicker(link, first.value, null, field, state);
  syncPicker(link, first.value, container, null, state);
  expect(first.attach).not.toHaveBeenCalled();

  syncPicker(link, first.value, container, field, state);
  syncPicker(link, { ...first.value, config: 2 }, container, field, state);
  expect(first.attach).toHaveBeenCalledTimes(1);
  expect(first.handle.update).toHaveBeenLastCalledWith(state, 2);

  const second = picker('b');
  syncPicker(link, second.value, container, field, state);
  expect(first.handle.destroy).toHaveBeenCalledTimes(1);
  syncPicker(link, undefined, container, field, state);
  expect(second.handle.destroy).toHaveBeenCalledTimes(1);
  expect(link).toEqual({ type: undefined, handle: undefined });
});

test('selecting writes the date in the field, finished unless it is typing', () => {
  const link: PickerLink = {};
  const first = picker('a');
  syncPicker(link, first.value, container, field, state);
  const { select } = first.attach.mock.calls[0][0];
  const finished: unknown[] = [];
  field.addEventListener('input', (event) =>
    finished.push((event as { finished?: boolean }).finished),
  );
  select('2026-12-24');
  select('2026-12-25', true);
  expect(field.value).toBe('2026-12-25');
  expect(finished).toEqual([true, false]);
});

test('extras are kept as the application lists them', () => {
  const link: AddonsLink = {};
  const clear = picker('clear');
  const arrows = picker('arrows');
  syncAddons(link, [clear.value, arrows.value], container, field, state);
  syncAddons(link, [arrows.value], container, field, state);
  expect(clear.handle.destroy).toHaveBeenCalledTimes(1);
  expect(arrows.handle.destroy).not.toHaveBeenCalled();
  syncAddons(link, undefined, container, field, state);
  expect(arrows.handle.destroy).toHaveBeenCalledTimes(1);
  syncAddons(link, [clear.value], container, field, state);
  detachAddons(link);
  detachAddons(link);
  expect(clear.handle.destroy).toHaveBeenCalledTimes(2);
});

test('formatDate calls the function of the application', () => {
  const format = vi.fn(() => 'text');
  expect(formatDate('date', format, 'es')).toBe('text');
  expect(format).toHaveBeenCalledWith('date', 'es', undefined);
});
