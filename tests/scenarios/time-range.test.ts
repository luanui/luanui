import axe from 'axe-core';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { arrowKeys, clearButton } from '../../src/addons/index';
import { displayPattern, timeParts } from '../../src/formats/index';
import { timeList, wheels } from '../../src/pickers/index';
import {
  mountTimeRange,
  type TimeRangeConfig,
  type TimeRangeLink,
  unmountTimeRange,
  updateTimeRange,
} from '../../src/time-range/range-field';
import { inEveryTarget } from './entry-run';
import '../../src/styles/theme.css';
import '../../src/styles/date-input.css';
import '../../src/styles/time-range.css';
import '../../src/styles/time-select.css';

const mounted: TimeRangeLink[] = [];

/** A Time Range on a form, as the component draws it. */
function open(options: TimeRangeConfig = {}) {
  const form = document.createElement('form');
  form.addEventListener('submit', (event) => event.preventDefault());
  const root = document.createElement('div');
  root.className = 'lu-date-input lu-time-range';
  root.dataset.size = 'medium';
  form.append(root);
  document.body.append(form);
  const link: TimeRangeLink = {};
  mounted.push(link);
  mountTimeRange(link, root);
  const events = { onValueChange: vi.fn(), onChange: vi.fn() };
  let config: TimeRangeConfig = { locale: 'en-GB', name: 'hours', ...events, ...options };
  updateTimeRange(link, config);
  const [start, end] = root.querySelectorAll<HTMLInputElement>('.lu-date-input__field');
  return {
    form,
    root,
    link,
    start,
    end,
    ...events,
    set(next: TimeRangeConfig) {
      config = { ...config, ...next };
      updateTimeRange(link, config);
    },
    last: () => events.onValueChange.mock.lastCall?.[0],
    values: () => [start.value, end.value],
    messages: () => [start.validationMessage, end.validationMessage],
    invalid: () => [start, end].map((field) => field.getAttribute('aria-invalid') === 'true'),
    sent: (name = 'hours') => new FormData(form).getAll(name),
    async type(field: HTMLInputElement, keys: string) {
      field.focus();
      field.select();
      await userEvent.keyboard(keys);
    },
    leave: () => (document.activeElement as HTMLElement).blur(),
    options: () => [
      ...root.querySelectorAll<HTMLElement>(':popover-open [role=option].lu-time-list__item'),
    ],
  };
}

const after = () => new Promise((resolve) => setTimeout(resolve));

const fail = () => {
  throw new Error('no');
};
const failing = { readTime: fail, writeTime: fail };

describe('a time range', () => {
  afterEach(() => {
    mounted.splice(0).forEach(unmountTimeRange);
    document.body.innerHTML = '';
  });

  test('takes "08001700" as a period, delivers it and sends it', async () => {
    const onFocus = vi.fn();
    const onBlur = vi.fn();
    const screen = open({ onFocus, onBlur });
    expect(screen.sent()).toEqual(['', '']);
    await screen.type(screen.start, '08001700');
    expect(screen.values()).toEqual(['08:00', '17:00']);
    expect(document.activeElement).toBe(screen.end);
    expect(screen.root.textContent).toBe('–');
    expect(screen.last()).toEqual({
      value: { start: '08:00', end: '17:00' },
      reason: null,
      field: null,
      text: { start: '08:00', end: '17:00' },
    });
    expect(screen.sent()).toEqual(['08:00', '17:00']);
    expect(screen.onChange).not.toHaveBeenCalled();
    await userEvent.keyboard('{Enter}');
    expect(screen.onChange).toHaveBeenCalledTimes(1);
    expect(onBlur).not.toHaveBeenCalled();
    screen.leave();
    expect(screen.onChange).toHaveBeenCalledTimes(1);
    expect([onFocus.mock.calls.length, onBlur.mock.calls.length]).toEqual([1, 1]);
    // With the end filled, correcting the start stays in the start.
    screen.set({ startName: 'from', endName: 'to' });
    await screen.type(screen.start, '0900');
    expect(document.activeElement).toBe(screen.start);
    expect([screen.sent('from'), screen.sent('to'), screen.sent()]).toEqual([
      ['09:00'],
      ['17:00'],
      [],
    ]);
    // Erasing, also from the first position, sends nothing for that side.
    screen.start.setSelectionRange(0, 0);
    await userEvent.keyboard('{Delete}');
    expect(screen.last()).toMatchObject({ reason: 'incomplete', field: 'start' });
    screen.start.select();
    await userEvent.keyboard('{Backspace}');
    expect(screen.last()).toMatchObject({ value: null, reason: 'incomplete', field: 'start' });
    await screen.type(screen.end, '{Backspace}');
    expect(screen.last()).toMatchObject({ value: null, reason: null });
  });

  test('reports a period that is inverted, incomplete or of a wrong length', async () => {
    const screen = open();
    await screen.type(screen.start, '0800');
    expect(screen.last()).toMatchObject({ value: null, reason: 'incomplete', field: 'end' });
    expect(screen.invalid()).toEqual([false, false]);
    screen.leave();
    expect(screen.invalid()).toEqual([false, true]);
    expect(screen.messages()).toEqual(['', 'Complete the time.']);
    expect(screen.form.checkValidity()).toBe(false);

    await screen.type(screen.start, '1700');
    await screen.type(screen.end, '0800');
    screen.leave();
    expect(screen.values()).toEqual(['17:00', '08:00']);
    expect(screen.last()).toMatchObject({ value: null, reason: 'wrong-order', field: null });
    expect(screen.messages()).toEqual(['', 'The end must come after the start.']);
    expect(screen.invalid()).toEqual([true, true]);
    expect(screen.sent()).toEqual(['', '']);
    await screen.type(screen.end, '1700');
    expect(screen.last().reason).toBe('wrong-order');

    // What was refused is judged again, and told, when the application allows it.
    await screen.type(screen.start, '2200');
    await screen.type(screen.end, '0600');
    screen.leave();
    screen.onValueChange.mockClear();
    screen.onChange.mockClear();
    screen.set({ overnight: true });
    expect(screen.last().value).toEqual({ start: '22:00', end: '06:00' });
    expect(screen.onChange).toHaveBeenCalledTimes(1);
    screen.set({ minDuration: 480, maxDuration: 480 });
    expect(screen.messages()).toEqual(['', '']);
    // A period that was accepted and is now refused is marked, and not told again.
    screen.set({ minDuration: 481, maxDuration: undefined });
    expect(screen.messages()).toEqual(['', 'This period is too short.']);
    screen.set({ minDuration: undefined, maxDuration: 479, locale: 'pt-BR' });
    expect(screen.messages()).toEqual(['', 'Este período é longo demais.']);
    screen.set({ messages: { 'too-long': 'Eight hours at most.' } });
    expect(screen.messages()).toEqual(['', 'Eight hours at most.']);
    screen.set({ maxDuration: 60 });
    expect(screen.onValueChange).toHaveBeenCalledTimes(2);
  });

  test('follows the rules of the Time Input for each time', async () => {
    const screen = open({
      min: '08:00',
      max: '18:00',
      step: 15,
      isUnavailable: (time) => time === '12:00:00',
    });
    for (const [keys, reason] of [
      ['0700', 'before-min'],
      ['1900', 'after-max'],
      ['0810', 'off-interval'],
      ['1200', 'unavailable'],
      ['2500', 'impossible'],
    ]) {
      await screen.type(screen.start, keys);
      expect(screen.last()).toMatchObject({ value: null, reason, field: 'start' });
      // A time that is refused is not left behind.
      expect(document.activeElement).toBe(screen.start);
    }
    await screen.type(screen.start, '0900');
    await screen.type(screen.end, '1900');
    expect(screen.last()).toMatchObject({ reason: 'after-max', field: 'end' });
    expect(screen.messages()).toEqual(['', 'This time is too late.']);
    expect(screen.invalid()).toEqual([false, true]);

    screen.set({ min: undefined, max: undefined, step: undefined, format: 'hh:mm a' });
    expect(screen.values()).toEqual(['09:00 AM', '07:00 PM']);
    expect(screen.start.inputMode).toBe('text');
    expect(screen.start.placeholder).toBe('hh:mm a');
    await screen.type(screen.end, '{Backspace}');
    await screen.type(screen.start, '0800');
    expect(document.activeElement).toBe(screen.start);
    await userEvent.keyboard('a0500p');
    expect(screen.values()).toEqual(['08:00 AM', '05:00 PM']);
    expect(screen.last().value).toEqual({ start: '08:00', end: '17:00' });

    screen.set({ format: 'HH:mm:ss' });
    await screen.type(screen.start, '080000');
    await screen.type(screen.end, '09');
    // Unfinished text is read again in another format.
    screen.set({ format: 'HH:mm' });
    expect(screen.values()).toEqual(['08:00', '09']);
    expect(screen.last().reason).toBe('incomplete');
    screen.end.select();
    document.execCommand('insertText', false, '09:30:00');
    expect(screen.values()).toEqual(['08:00', '09:30']);
    // Keys that write nothing change nothing.
    screen.onValueChange.mockClear();
    await userEvent.keyboard('x');
    expect(screen.onValueChange).not.toHaveBeenCalled();
    expect(screen.values()).toEqual(['08:00', '09:30']);
    screen.set({ format: undefined, locale: 'en-US', placeholder: 'From' });
    expect(screen.values()).toEqual(['08:00 AM', '09:30 AM']);
    expect(screen.end.placeholder).toBe('From');
  });

  test('shows a value of the application, and takes its own back as nothing new', async () => {
    const report = vi.fn();
    const screen = open({ value: { start: '08:00', end: '17:00:30' }, report });
    expect(screen.values()).toEqual(['08:00', '17:00']);
    // A value that is only shown keeps its seconds.
    expect(screen.sent()).toEqual(['08:00', '17:00:30']);
    await screen.type(screen.start, '0900');
    screen.set({ value: screen.last().value });
    expect(screen.last().value).toEqual({ start: '09:00', end: '17:00:30' });
    await screen.type(screen.start, '1');
    screen.set({ value: null });
    expect(screen.values()).toEqual(['1', '17:00']);
    screen.set({ value: { start: '10:00', end: '11:00' } });
    expect(screen.values()).toEqual(['10:00', '11:00']);
    screen.leave();
    screen.onValueChange.mockClear();

    // A form writes what it wants, also over what was typed.
    await screen.type(screen.end, '1');
    screen.leave();
    screen.link.controller!.write({ start: '10:00', end: '11:00' });
    expect(screen.values()).toEqual(['10:00', '11:00']);
    screen.link.controller!.write(null);
    expect(screen.values()).toEqual(['', '']);
    screen.onValueChange.mockClear();

    screen.set({ value: { start: '10:00', end: null } });
    expect(report).toHaveBeenLastCalledWith('incomplete');
    expect(screen.invalid()).toEqual([false, true]);
    screen.set({ value: { start: '11:00', end: '10:00' } });
    expect(screen.values()).toEqual(['11:00', '10:00']);
    expect(report).toHaveBeenLastCalledWith('wrong-order');
    for (const value of ['08:00 to 17:00', { start: 'soon', end: '10:00' }]) {
      screen.set({ value: value as never });
      expect(screen.values()).toEqual(['', '']);
      expect(screen.messages()).toEqual(['', 'The saved time could not be read.']);
    }
    screen.link.controller!.write(undefined);
    expect(report).toHaveBeenLastCalledWith('');
    expect(screen.onValueChange).not.toHaveBeenCalled();
  });

  test('keeps what is typed when the application writes the period back its own way', async () => {
    // An application that keeps both times, whatever the component delivers.
    const screen = open({
      onValueChange: ({ value }) =>
        screen.set({ value: { start: value?.start ?? null, end: value?.end ?? null } as never }),
    });
    await screen.type(screen.start, '08001700');
    expect(screen.values()).toEqual(['08:00', '17:00']);
    screen.leave();
    expect(screen.onChange).toHaveBeenCalledTimes(1);

    // The same times written another way are not new, so the change is still told.
    screen.set({ onValueChange: screen.onValueChange });
    await screen.type(screen.end, '1800');
    screen.set({ value: { end: '18:00:00', start: '08:00:00' } });
    screen.leave();
    expect(screen.onChange).toHaveBeenCalledTimes(2);
    // Other times replace what is there, also those that were there before.
    screen.set({ value: { start: '08:00', end: '17:00' } });
    expect(screen.values()).toEqual(['08:00', '17:00']);
  });

  test('judges both times by the rule of now, also a rule that fails', async () => {
    const onError = vi.fn();
    const screen = open({ onError });
    await screen.type(screen.start, '0800');
    screen.set({ isUnavailable: (time) => time === '08:00:00' });
    await screen.type(screen.end, '1700');
    expect(screen.last()).toMatchObject({ value: null, reason: 'unavailable', field: 'start' });
    expect(screen.sent()).toEqual(['', '']);

    screen.set({ isUnavailable: undefined });
    await screen.type(screen.end, '1800');
    expect(screen.sent()).toEqual(['08:00', '18:00']);
    screen.set({ isUnavailable: fail });
    await screen.type(screen.end, '1900');
    expect(screen.last()).toMatchObject({ value: null, reason: 'failed' });
    expect(screen.values()).toEqual(['08:00', '19:00']);
    expect(screen.sent()).toEqual(['', '']);
    expect(onError).toHaveBeenCalled();
    // Neither a list nor a value of the application is stopped by it.
    screen.set({ picker: timeList(), value: { start: '09:00', end: '10:00' } });
    expect(screen.values()).toEqual(['09:00', '10:00']);
    expect(screen.messages()[0]).toBe('This time could not be processed.');
    await userEvent.click(screen.end);
    expect(screen.options()[0].getAttribute('aria-disabled')).toBe('true');
  });

  test('keeps an open picker from putting another time in the place of one', async () => {
    const onFocus = vi.fn();
    const value = { start: '08:00', end: '17:00' };
    const screen = open({ picker: wheels(), value, step: 30, onFocus });
    // Straight to the button, before any field had the focus.
    await userEvent.click(screen.root.querySelector('.lu-date-input__button')!);
    expect(onFocus).toHaveBeenCalledTimes(1);
    const dialog = screen.root.querySelector('dialog')!;
    screen.set({ min: '07:00' });
    expect(dialog.open).toBe(false);
    expect(screen.values()).toEqual(['08:00', '17:00']);

    screen.set({ picker: timeList() });
    await userEvent.click(screen.start);
    screen.set({ min: '06:00' });
    expect(screen.options()).toEqual([]);
    await userEvent.keyboard('{Enter}');
    expect(screen.values()).toEqual(['08:00', '17:00']);

    // A paste, which no key of the list announces, closes it before Enter can choose.
    await userEvent.click(screen.end);
    await userEvent.click(screen.start);
    expect(screen.options().length).toBeGreaterThan(0);
    screen.start.select();
    document.execCommand('insertText', false, '09:15');
    await userEvent.keyboard('{Enter}');
    expect(screen.values()).toEqual(['09:15', '17:00']);
    expect(screen.options()).toEqual([]);
  });

  test('takes no focus and completes no text by itself', async () => {
    const screen = open({ format: 'hh:mm a' });
    const other = document.createElement('button');
    screen.form.append(other);
    other.focus();
    // Filled from outside, as by an extension of the browser.
    screen.start.value = '08:00 AM';
    screen.start.dispatchEvent(new InputEvent('input', { inputType: 'insertReplacementText' }));
    expect(screen.last()).toMatchObject({ reason: 'incomplete', field: 'end' });
    expect(document.activeElement).toBe(other);

    await screen.type(screen.start, '0800');
    screen.leave();
    screen.onValueChange.mockClear();
    // Morning or evening was never said.
    screen.set({ format: 'HH:mm' });
    expect(screen.values()).toEqual(['08:00', '']);
    expect(screen.messages()).toEqual(['Complete the time.', '']);
    expect(screen.onValueChange).not.toHaveBeenCalled();
  });

  test('takes the formats of the application', async () => {
    const onError = vi.fn();
    const eight = { hour: 8, minute: 0, second: 0 };
    const noon = { hour: 12, minute: 0, second: 0 };
    const screen = open({
      valueFormat: timeParts,
      outputFormat: timeParts,
      value: { start: eight, end: noon },
      onError,
    });
    expect(screen.values()).toEqual(['08:00', '12:00']);
    await screen.type(screen.end, '1300');
    expect(screen.last().value).toEqual({ start: eight, end: { hour: 13, minute: 0, second: 0 } });
    // A form receives standard text for what is not text.
    expect(screen.sent()).toEqual(['08:00', '13:00']);

    screen.set({ outputFormat: undefined, onError: undefined });
    screen.set({ outputFormat: failing });
    expect(onError).not.toHaveBeenCalled();
    await screen.type(screen.end, '1400');
    expect(screen.last()).toMatchObject({ value: null, reason: 'failed', field: null });
    expect(screen.messages()).toEqual([
      'This time could not be processed.',
      'This time could not be processed.',
    ]);
    expect(screen.sent()).toEqual(['', '']);
    screen.set({ onError });
    await screen.type(screen.end, '1500');
    expect(onError).toHaveBeenCalled();

    onError.mockClear();
    screen.set({ valueFormat: failing, value: { start: '01:00', end: '02:00' } });
    expect(screen.values()).toEqual(['', '']);
    expect(onError).toHaveBeenCalledTimes(1);
    screen.set({ onError: undefined, value: { start: '03:00', end: '04:00' } });
    expect(screen.values()).toEqual(['', '']);
  });

  test('shows another format while it is not in use', async () => {
    const onError = vi.fn();
    const value = { start: '08:00', end: '17:00' };
    const screen = open({ value, displayFormat: displayPattern("HH'h'mm") });
    expect(screen.values()).toEqual(['08h00', '17h00']);
    screen.start.focus();
    expect(screen.values()).toEqual(['08:00', '17:00']);
    screen.end.focus();
    screen.leave();
    expect(screen.values()).toEqual(['08h00', '17h00']);
    screen.set({ displayFormat: fail, onError });
    expect(screen.values()).toEqual(['08:00', '17:00']);
    expect(onError).toHaveBeenCalled();
    screen.set({ onError: undefined });
    expect(screen.values()).toEqual(['08:00', '17:00']);

    // With Tab the whole time is selected, so typing replaces it.
    screen.set({ displayFormat: displayPattern("HH'h'mm") });
    const before = document.body.insertBefore(document.createElement('input'), screen.form);
    before.focus();
    await userEvent.tab();
    await userEvent.keyboard('0900');
    expect(screen.values()[0]).toBe('09:00');
  });

  test('offers the lists of the Time Select, and keeps typing', async () => {
    const onOpen = vi.fn();
    const onClose = vi.fn();
    const screen = open({
      picker: timeList(),
      min: '08:00',
      max: '18:00',
      step: 60,
      onOpen,
      onClose,
    });
    const active = () => screen.root.querySelector(':popover-open [data-active]')?.textContent;
    // With the list closed, the field is typed as without it.
    await screen.type(screen.start, '08001');
    expect(screen.values()).toEqual(['08:00', '1']);
    expect(screen.options()).toEqual([]);
    await userEvent.keyboard('{Home}{End}{Enter}{Control>}a{/Control}');
    expect(screen.options()).toEqual([]);
    expect(screen.onChange).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.end);
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(screen.options().map((item) => item.textContent)).toHaveLength(11);
    // The end leaves out what is not after the start.
    expect(screen.options()[0].getAttribute('aria-disabled')).toBe('true');
    expect(active()).toBe('09:00');
    await userEvent.click(screen.options()[9]);
    expect(screen.values()).toEqual(['08:00', '17:00']);
    expect(screen.last().value).toEqual({ start: '08:00', end: '17:00' });
    expect(screen.onChange).toHaveBeenCalledTimes(2);
    expect(onClose).toHaveBeenCalledTimes(1);

    // The keyboard opens, moves and chooses as in the Time Select.
    screen.start.focus();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    expect(screen.options()[0].hasAttribute('aria-disabled')).toBe(true);
    expect(screen.options()[0].getAttribute('aria-disabled')).toBe('false');
    await userEvent.keyboard('{Enter}');
    expect(screen.values()).toEqual(['09:00', '17:00']);
    await userEvent.keyboard(' ');
    expect(screen.options()).toHaveLength(11);
    // Typing closes the list and writes in the field.
    screen.start.select();
    await userEvent.keyboard('1000');
    expect(screen.options()).toEqual([]);
    expect(screen.values()).toEqual(['10:00', '17:00']);

    // Limits that cross midnight list the times from the minimum, and no option is needed.
    screen.set({ min: '22:00', max: '02:00', step: undefined, overnight: true, value: null });
    screen.set({ onOpen: undefined, onClose: undefined, maxDuration: 120 });
    await screen.type(screen.start, '2200');
    await userEvent.click(screen.end);
    const texts = screen.options().map((item) => item.textContent);
    expect([texts[0], texts.at(-1), texts.length]).toEqual(['22:00', '02:00', 9]);
    expect(screen.options().map((item) => item.getAttribute('aria-disabled'))).toEqual(
      'true false false false false true true true true'.split(' '),
    );
    await userEvent.keyboard('{Escape}');

    // A time that is not in the list is not replaced by Enter.
    screen.set({ value: { start: '22:15', end: '23:00' } });
    await userEvent.click(screen.start);
    expect(screen.options().length).toBeGreaterThan(0);
    await userEvent.keyboard('{Enter}');
    expect(screen.values()).toEqual(['22:15', '23:00']);

    // The wheel chooses instead of typing, as in the Time Select.
    screen.set({ picker: wheels(), value: { start: '23:00', end: '00:00' } });
    expect(screen.root.querySelectorAll('.lu-time-list')).toHaveLength(0);
    const buttons = screen.root.querySelectorAll<HTMLButtonElement>('.lu-date-input__button');
    expect(buttons).toHaveLength(2);
    expect(screen.start.inputMode).toBe('none');
    await userEvent.click(buttons[0]);
    const dialog = screen.root.querySelector('dialog')!;
    expect(dialog.open).toBe(true);
    await userEvent.click(dialog.querySelector('.lu-wheels__confirm')!);
    expect(dialog.open).toBe(false);
    expect(screen.values()).toEqual(['23:00', '00:00']);
    screen.set({ picker: undefined });
    expect(screen.root.querySelectorAll('button, dialog')).toHaveLength(0);
    expect(screen.start.inputMode).toBe('numeric');
  });

  test('has the extras of the Time Input, and a reset gives the first value back', async () => {
    const value = { start: '08:00', end: '17:00' };
    const screen = open({ value, addons: [clearButton(), arrowKeys()] });
    screen.end.focus();
    screen.end.setSelectionRange(0, 0);
    await userEvent.keyboard('{ArrowUp}');
    expect(screen.values()).toEqual(['08:00', '18:00']);
    const clear = screen.root.querySelectorAll<HTMLButtonElement>('.lu-date-input__clear');
    expect(clear).toHaveLength(2);
    expect(clear[0].getAttribute('aria-label')).toBe('Clear time: Start');
    await userEvent.click(clear[0]);
    expect(screen.values()).toEqual(['', '18:00']);
    expect(screen.last()).toMatchObject({ reason: 'incomplete', field: 'start' });
    expect(screen.onChange).toHaveBeenCalledTimes(1);

    screen.form.reset();
    await after();
    expect(screen.values()).toEqual(['08:00', '17:00']);
    expect(screen.last().value).toEqual(value);
    expect(screen.onChange).toHaveBeenCalledTimes(2);

    // A reset that changes nothing tells nothing.
    screen.onValueChange.mockClear();
    screen.form.reset();
    await after();
    expect(screen.onValueChange).not.toHaveBeenCalled();
    expect(screen.onChange).toHaveBeenCalledTimes(2);

    // A reset the application refuses, or of another form, changes nothing.
    await screen.type(screen.start, '0900');
    screen.form.addEventListener('reset', (event) => event.preventDefault());
    screen.form.reset();
    const other = document.createElement('form');
    document.body.append(other);
    other.reset();
    await after();
    expect(screen.values()).toEqual(['09:00', '17:00']);

    // Without a first value, a reset empties, and one already on the way ends with the component.
    const empty = open();
    await empty.type(empty.start, '08001700');
    empty.form.reset();
    await after();
    expect(empty.values()).toEqual(['', '']);
    await empty.type(empty.start, '08001700');
    empty.form.reset();
    unmountTimeRange(empty.link);
    await after();
    expect(empty.onValueChange.mock.lastCall![0].value).toEqual(value);

    // The `null` of an unfinished first value, written back, does not empty the fields.
    const partial = open({ value: { start: '08:00', end: null } });
    partial.set({ onValueChange: ({ value }) => partial.set({ value }) });
    await partial.type(partial.end, '1700');
    partial.form.reset();
    await after();
    expect(partial.values()).toEqual(['08:00', '']);

    // An application that writes nothing back empties the first value later with `null`.
    const kept = open({ value: { start: '08:00', end: null } });
    await kept.type(kept.end, '1700');
    kept.form.reset();
    await after();
    kept.set({ value: null });
    expect(kept.values()).toEqual(['', '']);
  });

  test('has the names, states and styles of a field, and leaves nothing behind', async () => {
    const fieldRef = vi.fn();
    const link: TimeRangeLink = {};
    // A Web Component is on the page before its properties are set, and nothing may be mounted.
    updateTimeRange(link, {});
    mountTimeRange(link, document.createElement('div'));
    updateTimeRange(link, {});
    unmountTimeRange(link);
    unmountTimeRange(link);
    const screen = open({ name: undefined });
    expect(screen.start.getAttribute('aria-label')).toBe('Start');
    expect(screen.end.getAttribute('aria-label')).toBe('End');
    expect(screen.root.getAttribute('role')).toBe('group');
    screen.set({
      fieldRef,
      autoFocus: true,
      required: true,
      readOnly: true,
      invalid: true,
      inputId: 'from',
      endInputId: 'to',
      endLabel: 'Closing',
      describedBy: 'hint',
      rootStyle: { marginTop: 4 },
      fieldClass: 'mine lu-date-input__field',
      fieldStyle: 'color: red',
    });
    await expect.poll(() => document.activeElement).toBe(screen.start);
    expect([screen.start.id, screen.end.id]).toEqual(['from', 'to']);
    expect(screen.start.hasAttribute('aria-label')).toBe(false);
    expect(screen.end.getAttribute('aria-label')).toBe('Closing');
    expect(screen.root.getAttribute('aria-describedby')).toBe('hint');
    expect(screen.root.hasAttribute('data-readonly')).toBe(true);
    expect(screen.start.required && screen.end.readOnly).toBe(true);
    expect(screen.invalid()).toEqual([true, true]);
    expect(screen.root.style.marginTop).toBe('4px');
    expect(screen.end.style.color).toBe('red');
    expect(screen.end.classList.contains('mine')).toBe(true);
    screen.set({
      fieldClass: undefined,
      disabled: '' as never,
      invalid: false,
      startLabel: 'Open',
    });
    expect(screen.end.className).toBe('lu-date-input__field');
    expect(screen.start.getAttribute('aria-label')).toBe('Open');
    expect(screen.start.disabled && screen.root.hasAttribute('data-disabled')).toBe(true);
    expect(fieldRef.mock.calls).toEqual([[screen.start]]);
    unmountTimeRange(screen.link);
    expect(fieldRef).toHaveBeenLastCalledWith(null);
    expect(screen.root.childElementCount).toBe(0);
    expect(screen.root.getAttributeNames()).toEqual(['class', 'data-size', 'style']);
  });

  test('has no accessibility violations', async () => {
    const screen = open({ inputId: 'hours', picker: timeList(), addons: [clearButton()] });
    const label = document.createElement('label');
    label.htmlFor = 'hours';
    label.textContent = 'Working hours';
    screen.form.prepend(label);
    const rules = { rules: { region: { enabled: false } } };
    await screen.type(screen.start, '1700');
    await userEvent.keyboard('0800');
    screen.leave();
    expect((await axe.run(screen.form, rules)).violations).toEqual([]);
    await userEvent.click(screen.end);
    expect(screen.options().length).toBeGreaterThan(0);
    expect((await axe.run(screen.form, rules)).violations).toEqual([]);
  });
});

inEveryTarget('a time range on a page', 'TimeRange', (open) => {
  test('shows, takes and sends a period', async () => {
    const screen = await open({ format: 'HH:mm', value: { start: '08:00', end: '12:00' } });
    const [start, end] = screen.all('.lu-date-input__field') as HTMLInputElement[];
    expect([start.value, end.value]).toEqual(['08:00', '12:00']);
    await screen.set({ value: { start: '09:00', end: '13:00' } });
    expect([start.value, end.value]).toEqual(['09:00', '13:00']);
    end.focus();
    end.select();
    await screen.press('1730');
    await screen.leave();
    expect(screen.last().value).toEqual({ start: '09:00', end: '17:30' });
    expect(screen.sent()).toEqual(['09:00', '17:30']);
    expect(screen.events.onChange).toHaveLength(1);
  });
});

describe('a time range with lists, wheels and rules that fail', () => {
  const value = { start: '08:00', end: '17:00' };
  const twelve = { format: 'hh:mm:ss a', value };
  const shown = ['08:00:00 AM', '05:00:00 PM'];

  afterEach(() => {
    mounted.splice(0).forEach(unmountTimeRange);
    document.body.innerHTML = '';
  });

  describe('choosing a time', () => {
    test('keeps AM when the time already there is chosen from the list, with seconds', async () => {
      const screen = open({ ...twelve, picker: timeList() });
      expect(screen.values()).toEqual(shown);
      await userEvent.click(screen.start);
      await userEvent.keyboard('{Enter}');
      expect(screen.values()).toEqual(shown);
      expect(screen.sent()).toEqual(['08:00:00', '17:00:00']);
    });

    test('keeps AM when the wheels are confirmed without a change, with seconds', async () => {
      const screen = open({ ...twelve, picker: wheels() });
      await userEvent.click(screen.root.querySelector('.lu-date-input__button')!);
      await userEvent.click(screen.root.querySelector('.lu-wheels__confirm')!);
      expect(screen.values()).toEqual(shown);
    });

    test('goes from PM to AM with the arrow keys, with seconds', async () => {
      const screen = open({ ...twelve, addons: [arrowKeys()] });
      screen.end.focus();
      screen.end.setSelectionRange(10, 10);
      await userEvent.keyboard('{ArrowUp}');
      expect(screen.end.value).toBe('05:00:00 AM');
    });

    test('completes a pasted time that starts as the one it replaces, as the Time Input does', () => {
      const screen = open({ format: 'hh:mm a', value });
      screen.start.focus();
      screen.start.select();
      document.execCommand('insertText', false, '08:00');
      expect(screen.start.value).toBe('08:00 AM');
    });

    test('judges the value again when isUnavailable changes, as the Time Input does', () => {
      const screen = open({ value });
      // Booked times that arrive after the value, as from a server.
      screen.set({ isUnavailable: (time) => time === '08:00:00' });
      expect(screen.start.validationMessage).toBe('This time is not available.');
      expect(screen.sent()).toEqual(['', '']);
    });

    test('lets Enter and digits reach the page when there is a list, as without one', async () => {
      const screen = open({ picker: timeList() });
      const heard: string[] = [];
      screen.form.addEventListener('keydown', (event) => heard.push(event.key));
      screen.start.focus();
      await userEvent.keyboard('1{Enter}');
      expect(heard).toEqual(['1', 'Enter']);
    });
  });

  describe('rules that fail', () => {
    test('are told once by a function that is new at each update', async () => {
      // As an application that draws again because of the error, with the function in the markup.
      const onError = vi.fn(() => {
        // Later, as a framework draws again.
        if (onError.mock.calls.length < 20)
          queueMicrotask(() => screen.set({ isUnavailable: rule() }));
      });
      const rule = () => () => {
        throw new Error('hours not loaded');
      };
      const screen = open({ value, onError });
      screen.set({ isUnavailable: rule() });
      await new Promise((resolve) => setTimeout(resolve, 50));
      // Once for each of the two times.
      expect(onError).toHaveBeenCalledTimes(2);
      expect(screen.sent()).toEqual(['', '']);
    });

    test('are told once when what fails is the output format', () => {
      const onError = vi.fn(() => {
        if (onError.mock.calls.length < 20) screen.set({ isUnavailable: () => false });
      });
      const outputFormat = {
        readTime: () => ({ hour: 8, minute: 0, second: 0 }),
        writeTime: () => {
          throw new Error('no zone');
        },
      };
      const screen = open({ value: { start: '08:00', end: '17:00' }, onError });
      screen.set({ value: undefined });
      screen.start.focus();
      screen.start.select();
      document.execCommand('insertText', false, '09:00');
      screen.set({ outputFormat });
      expect(onError).toHaveBeenCalledTimes(1);
    });
  });
});
