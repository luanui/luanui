import axe from 'axe-core';
import { expect, test, vi, describe } from 'vitest';
import { userEvent } from 'vitest/browser';
import { arrowKeys, clearButton } from '../../src/addons/index';
import { calendar, wheels } from '../../src/pickers/index';
import {
  aspNetDateTimeOffset,
  displayPattern,
  displayStyle,
  jsDate,
  timestamp,
} from '../../src/formats/index';
import '../../src/styles/wheels.css';
import { inReact, type Screen } from './run';

const stored = '2026-12-24T17:30:00Z';
const options = { format: 'dd/MM/yyyy HH:mm', displayZone: 'America/Sao_Paulo' };
const last = (screen: Screen) => screen.last() as unknown as Record<string, unknown> | undefined;

inReact(
  'date and time',
  (start) => {
    const open = (more: Record<string, unknown> = {}) => start({ ...options, ...more });

    test('shows a moment stored in UTC in the zone of the screen', async () => {
      const screen = await open({ value: stored });
      expect(screen.field.value).toBe('24/12/2026 14:30');
      expect(screen.changes).toEqual([]);
    });

    test('typing delivers UTC and the name of the zone', async () => {
      const screen = await open();
      await screen.press('241220262200');
      expect(screen.field.value).toBe('24/12/2026 22:00');
      expect(last(screen)).toEqual({
        value: '2026-12-25T01:00:00Z',
        reason: null,
        text: '24/12/2026 22:00',
        zone: 'America/Sao_Paulo',
        ambiguous: false,
      });
    });

    test('names the zone of the device', async () => {
      const screen = await start({ format: options.format });
      await screen.press('241220261430');
      expect(last(screen)?.zone).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
    });

    test('a date without a time is incomplete, shown only after leaving', async () => {
      const screen = await open();
      await screen.press('24122026');
      expect(last(screen)?.value).toBeNull();
      expect(last(screen)?.reason).toBe('incomplete');
      expect(screen.field.hasAttribute('aria-invalid')).toBe(false);
      await screen.leave();
      expect(screen.field.getAttribute('aria-invalid')).toBe('true');
      expect(screen.field.value).toBe('24/12/2026');
    });

    test('writes the half of the day where the region has one', async () => {
      const screen = await start({ locale: 'en-US', displayZone: 'UTC' });
      expect(screen.field.placeholder).toBe('MM/dd/yyyy hh:mm a');
      expect(screen.field.inputMode).toBe('text');
      await screen.press('122420260230p');
      expect(screen.field.value).toBe('12/24/2026 02:30 PM');
      expect(last(screen)?.value).toBe('2026-12-24T14:30:00Z');
    });

    test('accepts a pasted moment, shown in the zone of the screen', async () => {
      const screen = await open();
      expect(screen.field.inputMode).toBe('numeric');
      await screen.paste(stored);
      expect(screen.field.value).toBe('24/12/2026 14:30');
      expect(last(screen)?.value).toBe(stored);
    });

    test('a pasted moment in a repeated hour stays the one pasted', async () => {
      const screen = await open({ displayZone: 'America/New_York' });
      await screen.paste('2026-11-01T06:30:00Z');
      expect(screen.field.value).toBe('01/11/2026 01:30');
      expect(last(screen)?.value).toBe('2026-11-01T06:30:00Z');
      expect(last(screen)?.ambiguous).toBe(true);
    });

    test('refuses what the limits and the interval refuse', async () => {
      const screen = await open({ step: 15, min: '2026-12-24' });
      await screen.press('241220261407');
      expect(last(screen)?.reason).toBe('off-interval');
      expect(screen.field.validationMessage).not.toBe('');
      screen.field.select();
      await screen.press('231220261400');
      expect(last(screen)?.reason).toBe('before-min');
    });

    test('follows the value and the zone of the application', async () => {
      const screen = await open({ value: stored });
      await screen.set({ value: '2026-03-05T12:00:00Z' });
      expect(screen.field.value).toBe('05/03/2026 09:00');
      await screen.set({ displayZone: 'Asia/Tokyo' });
      expect(screen.field.value).toBe('05/03/2026 21:00');
      await screen.set({ value: 'tomorrow' });
      expect(screen.field.value).toBe('');
      expect(screen.field.getAttribute('aria-invalid')).toBe('true');
      await screen.set({ value: null });
      expect(screen.field.hasAttribute('aria-invalid')).toBe(false);
      expect(screen.changes).toEqual([]);
    });

    test('uses the formats and zones given', async () => {
      const screen = await open({
        value: new Date(stored),
        valueFormat: jsDate,
        outputFormat: aspNetDateTimeOffset,
        outputZone: 'America/Sao_Paulo',
      });
      expect(screen.field.value).toBe('24/12/2026 14:30');
      screen.field.select();
      await screen.press('251220261000');
      expect(last(screen)?.value).toBe('2026-12-25T10:00:00-03:00');
    });

    test('reports a format of the application that fails', async () => {
      const errors: unknown[] = [];
      const broken = {
        readMoment: () => {
          throw new Error('read');
        },
        writeMoment: () => {
          throw new Error('write');
        },
      };
      const screen = await open({
        value: 1,
        valueFormat: broken,
        outputFormat: broken,
        onError: (error: unknown) => void errors.push(error),
      });
      expect(screen.field.getAttribute('aria-invalid')).toBe('true');
      await screen.set({ value: null });
      await screen.press('241220261430');
      expect(last(screen)).toMatchObject({ value: null, reason: 'failed' });
      await screen.set({ value: stored, valueFormat: undefined });
      expect(screen.field.getAttribute('aria-invalid')).toBe('true');
      expect(errors.length).toBeGreaterThanOrEqual(3);
    });

    test('takes part in a form, with submission and reset', async () => {
      const screen = await open({ name: 'startsAt', value: stored });
      const sent = () => new FormData(screen.form).get('startsAt');
      expect(sent()).toBe(stored);
      screen.field.select();
      await screen.press('010120270800');
      expect(sent()).toBe('2027-01-01T11:00:00Z');
      screen.form.reset();
      await new Promise((resolve) => setTimeout(resolve, 20));
      await screen.settle();
      expect(screen.field.value).toBe('24/12/2026 14:30');
      expect(sent()).toBe(stored);
    });

    test('a number delivered is sent by the form as it is', async () => {
      const screen = await open({ name: 'startsAt', outputFormat: timestamp });
      await screen.press('241220261430');
      expect(new FormData(screen.form).get('startsAt')).toBe(String(Date.parse(stored)));
    });

    test('tells when the person finishes, enters and leaves', async () => {
      const calls: string[] = [];
      const screen = await open({
        onChange: () => void calls.push('change'),
        onFocus: () => void calls.push('focus'),
        onBlur: () => void calls.push('blur'),
      });
      await screen.press('241220261430{Enter}');
      await screen.leave();
      expect(calls).toEqual(['focus', 'change', 'blur']);
    });

    test('can show the zone, take the focus and give the field', async () => {
      const fields: unknown[] = [];
      const screen = await open({
        showZone: true,
        autoFocus: true,
        fieldRef: (field: unknown) => void fields.push(field),
        rootStyle: { width: '320px' },
        fieldStyle: 'color: red',
      });
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(document.activeElement).toBe(screen.field);
      expect(fields).toContain(screen.field);
      expect(screen.root.textContent).toContain('America/Sao_Paulo');
      expect(screen.root.style.width).toBe('320px');
      await screen.set({ fieldStyle: 'color: blue', showZone: false });
      expect(screen.field.style.color).toBe('blue');
      expect(screen.root.textContent).not.toContain('America/Sao_Paulo');
      screen.remove();
      expect(fields.at(-1)).toBeNull();
    });

    test('works without any listener, and fails quietly without one for errors', async () => {
      const fail = () => {
        throw new Error('no');
      };
      const broken = { readMoment: fail, writeMoment: fail };
      const screen = await open({ onValueChange: undefined, value: 1, valueFormat: broken });
      expect(screen.field.getAttribute('aria-invalid')).toBe('true');
      await screen.set({ value: stored, valueFormat: undefined, outputFormat: broken });
      expect(screen.field.getAttribute('aria-invalid')).toBe('true');
      screen.field.select();
      await screen.press('251220261000');
      await screen.leave();
      expect(screen.field.value).toBe('25/12/2026 10:00');
    });

    test('can be disabled or read-only, and marked by the application', async () => {
      const screen = await open({ disabled: true });
      expect(screen.field.disabled).toBe(true);
      expect(screen.root.hasAttribute('data-disabled')).toBe(true);
      await screen.set({ disabled: false, readOnly: true, invalid: true });
      expect(screen.field.readOnly).toBe(true);
      expect(screen.root.hasAttribute('data-readonly')).toBe(true);
      expect(screen.field.getAttribute('aria-invalid')).toBe('true');
    });

    test('a reset after an unreadable value leaves the input empty', async () => {
      const screen = await open({ value: 'tomorrow' });
      await screen.press('241220261430');
      screen.form.reset();
      await new Promise((resolve) => setTimeout(resolve, 20));
      await screen.settle();
      expect(screen.field.value).toBe('');
    });

    test('ignores what does not change the text, and finishes a reset made outside', async () => {
      const finished: unknown[] = [];
      const screen = await open({
        value: stored,
        onChange: (change: { value: unknown }) => void finished.push(change.value),
      });
      await screen.press('x');
      expect(screen.changes).toEqual([]);
      screen.field.select();
      await screen.press('010120270800');
      await screen.leave();
      screen.form.reset();
      await new Promise((resolve) => setTimeout(resolve, 20));
      await screen.settle();
      expect(finished).toEqual(['2027-01-01T11:00:00Z', stored]);
    });

    test.each([
      ['UTC', undefined, '2026-12-24T17:30:00Z'],
      ['local', 'local', null],
      ['a named zone', 'Asia/Tokyo', '2026-12-25T02:30:00+09:00'],
    ])('can deliver %s', async (_name, outputZone, expected) => {
      const screen = await open({ outputZone });
      await screen.press('241220261430');
      const delivered = last(screen)?.value as string;
      if (expected) expect(delivered).toBe(expected);
      else {
        // The clock of the device, with its offset.
        expect(Date.parse(delivered)).toBe(Date.parse('2026-12-24T17:30:00Z'));
        expect(delivered).toMatch(/[+-]\d\d:\d\d$/);
      }
    });

    test('accepts a value without offset as one of the value zone', async () => {
      const screen = await open({ value: '2026-12-24T14:30:00', valueZone: 'America/Sao_Paulo' });
      expect(screen.field.value).toBe('24/12/2026 14:30');
    });

    test('arrows pass over an hour that the clock skips', async () => {
      const screen = await open({
        displayZone: 'America/New_York',
        value: '2027-03-14T06:30:00Z',
        addons: [arrowKeys()],
      });
      const up = async (at: number) => {
        screen.select(at);
        await userEvent.keyboard('{ArrowUp}');
        await screen.settle();
      };
      await up(12);
      expect(screen.field.value).toBe('14/03/2027 03:30');
      // A day before, at a time that the next day does not have.
      await screen.set({ value: '2027-03-13T07:30:00Z' });
      await up(1);
      expect(screen.field.value).toBe('14/03/2027 03:30');
    });

    test('a minute arrow stays in the hour on screen when it is shown twice', async () => {
      for (const [value, next, repeatedTime] of [
        ['2026-11-01T06:30:00Z', '2026-11-01T06:31:00Z', 'first'],
        ['2026-11-01T05:30:00Z', '2026-11-01T05:31:00Z', 'second'],
      ]) {
        const screen = await open({
          displayZone: 'America/New_York',
          value,
          repeatedTime,
          addons: [arrowKeys()],
        });
        screen.select(15);
        await userEvent.keyboard('{ArrowUp}');
        await screen.settle();
        expect((screen.last() as { value: string }).value).toBe(next);
        screen.remove();
        document.body.innerHTML = '';
      }
    });

    test('checks again a refused value when the limits change', async () => {
      const finished: unknown[] = [];
      const screen = await open({
        min: '2027-01-01',
        onChange: (change: { value: unknown }) => void finished.push(change.value),
      });
      await screen.press('241220261430');
      await screen.leave();
      expect(screen.field.getAttribute('aria-invalid')).toBe('true');
      await screen.set({ min: '2027-01-15' });
      expect(screen.field.getAttribute('aria-invalid')).toBe('true');
      await screen.set({ min: '2026-01-01' });
      expect(screen.field.hasAttribute('aria-invalid')).toBe(false);
      expect(last(screen)?.value).toBe(stored);
      expect(finished.at(-1)).toBe(stored);
      await screen.set({ min: '2027-02-01' });
      expect(screen.field.getAttribute('aria-invalid')).toBe('true');
    });

    const find = <Type extends HTMLElement>(screen: Screen, selector: string) =>
      screen.root.querySelector<Type>(selector)!;
    const click = async (screen: Screen, selector: string) => {
      find(screen, selector).click();
      await screen.settle();
    };
    const openPicker = (screen: Screen) => click(screen, '.lu-date-input__button');

    test('the open calendar empties its time when the value is cleared', async () => {
      const screen = await open({ value: stored, picker: calendar() });
      await openPicker(screen);
      await screen.set({ value: null });
      expect(find<HTMLInputElement>(screen, '.lu-time__field').value).toBe('');
      await click(screen, '[data-date="2026-12-10"]');
      expect(screen.field.value).toBe('10/12/2026');
    });
    const typeTime = async (screen: Screen, time: string) => {
      const input = find<HTMLInputElement>(screen, '.lu-time__field');
      input.value = time;
      input.dispatchEvent(new Event('input'));
      await screen.settle();
    };

    test('a day chosen in the calendar keeps the time', async () => {
      const screen = await open({ value: stored, picker: calendar() });
      screen.field.focus();
      await screen.settle();
      await openPicker(screen);
      expect(find<HTMLInputElement>(screen, '.lu-time__field').value).toBe('14:30');
      await click(screen, '[data-date="2026-12-10"]');
      expect(screen.field.value).toBe('10/12/2026 14:30');
      expect(last(screen)?.value).toBe('2026-12-10T17:30:00Z');
      await typeTime(screen, '09:15');
      expect(screen.field.value).toBe('10/12/2026 09:15');
      expect(find(screen, 'dialog').hasAttribute('open')).toBe(true);
      await click(screen, '.lu-time__confirm');
      expect(find(screen, 'dialog').hasAttribute('open')).toBe(false);
    });

    test('never assumes a time for a day chosen in the calendar', async () => {
      const finished: unknown[] = [];
      const screen = await open({
        picker: calendar({ zone: 'UTC' }),
        onOpen: () => void finished.push('open'),
        onClose: () => void finished.push('close'),
      });
      await openPicker(screen);
      const today = find(screen, '[aria-current="date"]').dataset.date!;
      await click(screen, `[data-date="${today}"]`);
      expect(screen.field.value).toBe(today.split('-').reverse().join('/'));
      expect(last(screen)?.reason).toBe('incomplete');
      await typeTime(screen, '10:00');
      expect(last(screen)?.reason).toBeNull();
      await click(screen, '.lu-time__confirm');
      expect(finished).toEqual(['open', 'close']);
    });

    test('a day whose clock skips the time is shown and refused', async () => {
      // New York skips 02:00 to 02:59 on 11 March 2007.
      const screen = await open({
        displayZone: 'America/New_York',
        value: '2007-03-07T07:30:00Z',
        picker: calendar(),
      });
      screen.root.querySelector<HTMLElement>('.lu-date-input__button')!.click();
      await screen.settle();
      screen.root.querySelector<HTMLElement>('[data-date="2007-03-11"]')!.click();
      await screen.settle();
      expect(screen.field.value).toBe('11/03/2007 02:30');
      expect(screen.last()).toMatchObject({ value: null, reason: 'impossible' });
    });

    test('checks the moment again when the application refuses other times', async () => {
      const screen = await open({ value: stored });
      await screen.set({ isUnavailable: () => true });
      expect(screen.field.getAttribute('aria-invalid')).toBe('true');
    });

    test('a rule of the application that fails refuses the value, and the times of a picker', async () => {
      const onError = vi.fn();
      const fail = () => {
        throw new Error('holidays not loaded');
      };
      const screen = await open({ onError, isUnavailable: fail, picker: wheels(), name: 'at' });
      const sent = () => new FormData(screen.form).get('at');
      await screen.press('241220262200');
      expect(last(screen)).toMatchObject({ value: null, reason: 'failed' });
      await screen.set({ value: stored });
      expect(screen.field.value).toBe('24/12/2026 14:30');
      expect(screen.field.getAttribute('aria-invalid')).toBe('true');
      expect(sent()).toBe('');
      expect(onError).toHaveBeenCalled();
      await click(screen, '.lu-date-input__button');
      expect(find<HTMLButtonElement>(screen, '.lu-wheels__confirm').disabled).toBe(true);
      await screen.set({ onError: undefined, value: '2026-12-25T17:30:00Z' });
      expect(sent()).toBe('');
    });

    test('what a failing rule refused is checked again without typing', async () => {
      const fail = () => {
        throw new Error('holidays not loaded');
      };
      const screen = await open({ isUnavailable: fail });
      await screen.press('241220262200');
      await screen.set({ isUnavailable: () => false });
      expect(last(screen)?.value).toBe('2026-12-25T01:00:00Z');
    });

    test('a year rule that fails refuses the value and keeps the field', async () => {
      const onError = vi.fn();
      const fail = () => {
        throw new Error('no century');
      };
      const format = 'dd/MM/yy HH:mm';
      const screen = await open({ format, resolveYear: fail, onError, picker: wheels() });
      await screen.press('2412262200');
      expect(last(screen)).toMatchObject({ value: null, reason: 'failed' });
      expect(onError).toHaveBeenCalled();
      screen.field.select();
      await screen.paste('2026-12-25T10:00:00');
      expect(screen.field.value).toBe('25/12/26 10:00');
      await screen.set({ resolveYear: (year: number) => 2000 + year });
      expect(last(screen)?.value).toBe('2026-12-25T13:00:00Z');
    });

    test('a new typing format does not turn a refused day into another one', async () => {
      const screen = await open({ max: '2026-01-01' });
      await screen.press('050620261000');
      await screen.set({ format: 'MM/dd/yyyy HH:mm', max: '2027-01-01' });
      expect(screen.field.value).toBe('06/05/2026 10:00');
      expect(last(screen)?.value).toBe('2026-06-05T13:00:00Z');
      // A date that does not exist stays as written.
      screen.field.select();
      await screen.press('023120261000');
      await screen.set({ max: '2027-02-01' });
      expect(screen.field.value).toBe('02/31/2026 10:00');
    });

    test('a time chosen before the day waits for it', async () => {
      const screen = await open({ picker: calendar({ closeOnSelect: true }) });
      await openPicker(screen);
      await typeTime(screen, '');
      await typeTime(screen, '08:00');
      expect(screen.field.value).toBe('');
      const day = find(screen, '.lu-calendar__day[tabindex="0"]').dataset.date!;
      await click(screen, `[data-date="${day}"]`);
      expect(screen.field.value).toBe(`${day.split('-').reverse().join('/')} 08:00`);
      expect(find(screen, 'dialog').hasAttribute('open')).toBe(false);
    });

    test('the calendar refuses days outside limits given as moments', async () => {
      const screen = await open({
        value: stored,
        picker: calendar(),
        min: '2026-12-10T12:00:00Z',
        max: '2026-12-30T12:00:00Z',
        unavailableWeekdays: [0],
      });
      await openPicker(screen);
      const refused = (date: string) =>
        find(screen, `[data-date="${date}"]`).getAttribute('aria-disabled');
      expect(refused('2026-12-09')).toBe('true');
      expect(refused('2026-12-10')).toBeNull();
      expect(refused('2026-12-31')).toBe('true');
      expect(refused('2026-12-13')).toBe('true');
    });

    test('wheels have the date and the time, and deliver when confirmed', async () => {
      const screen = await open({ value: stored, picker: wheels(), step: 15 });
      await openPicker(screen);
      const names = [...screen.root.querySelectorAll('[role="listbox"]')].map((list) =>
        list.getAttribute('aria-label'),
      );
      expect(names).toHaveLength(5);
      const wheel = (name: string) => find(screen, `.lu-wheels__wheel--${name}`);
      const chosen = (name: string) =>
        wheel(name).querySelector('[aria-selected="true"]')!.textContent;
      expect([chosen('d'), chosen('y'), chosen('H'), chosen('m')]).toEqual([
        '24',
        '2026',
        '14',
        '30',
      ]);
      wheel('H').focus();
      await userEvent.keyboard('{ArrowDown}');
      wheel('m').focus();
      await userEvent.keyboard('{ArrowDown}{PageDown}');
      expect(chosen('m')).toBe('45');
      await click(screen, '.lu-wheels__confirm');
      expect(screen.field.value).toBe('24/12/2026 15:45');
      expect(last(screen)?.value).toBe('2026-12-24T18:45:00Z');
    });

    test('wheels offer the minutes of a step that does not divide the hour', async () => {
      const screen = await open({ step: 45, picker: wheels() });
      await openPicker(screen);
      const wheel = (name: string) => find(screen, `.lu-wheels__wheel--${name}`);
      const offered = [...wheel('m').querySelectorAll('[role="option"]')];
      expect(offered.map((item) => item.textContent)).toEqual(['00', '15', '30', '45']);
      // An empty input starts on an allowed time.
      expect(find<HTMLButtonElement>(screen, '.lu-wheels__confirm').disabled).toBe(false);
      wheel('H').focus();
      await userEvent.keyboard('{PageUp}{PageUp}{PageUp}{PageUp}{PageUp}{ArrowDown}');
      wheel('m').focus();
      await userEvent.keyboard('{PageUp}{ArrowDown}{ArrowDown}');
      await click(screen, '.lu-wheels__confirm');
      expect(screen.field.value.slice(11)).toBe('01:30');
    });

    test('wheels of a 12 hour region choose the half of the day', async () => {
      const screen = await start({
        locale: 'en-US',
        displayZone: 'UTC',
        value: '2026-12-24T00:15:00Z',
        picker: wheels(),
      });
      await openPicker(screen);
      const wheel = (name: string) => find(screen, `.lu-wheels__wheel--${name}`);
      const chosen = (name: string) =>
        wheel(name).querySelector('[aria-selected="true"]')!.textContent;
      expect([chosen('h'), chosen('m'), chosen('a')]).toEqual(['12', '15', 'AM']);
      wheel('a').focus();
      await userEvent.keyboard('{ArrowDown}');
      wheel('h').focus();
      await userEvent.keyboard('{ArrowUp}');
      await click(screen, '.lu-wheels__confirm');
      expect(screen.field.value).toBe('12/24/2026 11:15 PM');
    });

    test('wheels of an empty input start on now', async () => {
      const screen = await open({ picker: wheels(), displayZone: 'local' });
      await openPicker(screen);
      await click(screen, '.lu-wheels__confirm');
      const delivered = Date.parse(last(screen)!.value as string);
      expect(Math.abs(delivered - Date.now())).toBeLessThan(120_000);
    });

    test('a button empties it, and the arrows move the part under the cursor', async () => {
      const screen = await open({ value: stored, addons: [clearButton(), arrowKeys()], step: 15 });
      screen.select(14);
      await screen.press('{ArrowUp}');
      expect(screen.field.value).toBe('24/12/2026 14:45');
      screen.select(1);
      await screen.press('{ArrowDown}');
      expect(screen.field.value).toBe('23/12/2026 14:45');
      screen.select(3);
      await screen.press('{ArrowUp}');
      expect(screen.field.value).toBe('23/01/2027 14:45');
      screen.select(16);
      await screen.press('{ArrowUp}');
      expect(screen.field.value).toBe('23/01/2027 15:00');
      await click(screen, '.lu-date-input__clear');
      expect(screen.field.value).toBe('');
      await screen.press('{ArrowUp}');
      expect(screen.field.value).toBe('');
      await screen.press('24122026');
      await screen.press('{ArrowUp}');
      expect(screen.field.value).toBe('24/12/2026');
    });

    test('can read differently while not being used', async () => {
      const screen = await open({
        value: stored,
        displayFormat: displayPattern("d/M 'as' HH'h'mm:ss a"),
      });
      expect(screen.field.value).toBe('24/12 as 14h30:00 PM');
      screen.field.focus();
      await screen.settle();
      expect(screen.field.value).toBe('24/12/2026 14:30');
      await screen.leave();
      await screen.set({ displayFormat: displayStyle('short'), locale: 'pt-BR' });
      expect(screen.field.value).toContain('14:30');
      const errors: unknown[] = [];
      const fail = () => {
        throw new Error('no');
      };
      await screen.set({
        displayFormat: fail,
        onError: (error: unknown) => void errors.push(error),
      });
      expect(screen.field.value).toBe('24/12/2026 14:30');
      expect(errors.length).toBeGreaterThan(0);
      await screen.set({ onError: undefined, value: '2026-12-25T17:30:00Z' });
      expect(screen.field.value).toBe('25/12/2026 14:30');
    });

    test('has no accessibility violation', async () => {
      const screen = await open({ showZone: true, required: true, describedBy: 'hint' });
      screen.field.setAttribute('aria-label', 'Appointment');
      const zone = screen.root.querySelector('.lu-date-input__zone')!;
      expect(screen.field.getAttribute('aria-describedby')).toBe(`hint ${zone.id}`);
      screen.form.append(Object.assign(document.createElement('span'), { id: 'hint' }));
      const { violations } = await axe.run(screen.form, { runOnly: ['wcag2a', 'wcag2aa'] });
      expect(violations.map((violation) => violation.id)).toEqual([]);
    });
  },
  'DateTimeInput',
);

describe('at the edges of the clock, of the years and of the application', () => {
  const options = { format: 'dd/MM/yyyy HH:mm', displayZone: 'America/New_York' };
  const sent = (screen: Screen) => new FormData(screen.form).get('at');

  inReact(
    'a moment',
    (start) => {
      const open = (more: Record<string, unknown> = {}) => start({ ...options, ...more });

      // 01:30 for the second time in New York is 06:30 UTC.
      test('editing a minute in the second of a repeated hour stays in it', async () => {
        const screen = await open({ value: '2026-11-01T06:30:00Z' });
        screen.select(15, 16);
        await screen.press('1');
        expect(screen.field.value).toBe('01/11/2026 01:31');
        expect(last(screen)?.value).toBe('2026-11-01T06:31:00Z');
      });

      test('wheels changing a minute in the second of a repeated hour stay in it', async () => {
        const screen = await open({ value: '2026-11-01T06:30:00Z', picker: wheels() });
        screen.root.querySelector<HTMLElement>('.lu-date-input__button')!.click();
        await screen.settle();
        screen.root.querySelector<HTMLElement>('.lu-wheels__wheel--m')!.focus();
        await userEvent.keyboard('{ArrowDown}');
        screen.root.querySelector<HTMLElement>('.lu-wheels__confirm')!.click();
        await screen.settle();
        expect(last(screen)?.value).toBe('2026-11-01T06:31:00Z');
      });

      test('a pasted moment with the same text as the one shown is taken', async () => {
        const screen = await open({ name: 'at', value: '2026-11-01T05:30:00Z' });
        screen.field.select();
        await screen.paste('2026-11-01T06:30:00Z');
        expect(sent(screen)).toBe('2026-11-01T06:30:00Z');
      });

      test('a reset restores the seconds of the initial moment', async () => {
        const screen = await open({ name: 'at', value: '2026-12-24T17:30:45Z' });
        screen.field.select();
        await screen.press('241220261230');
        expect(sent(screen)).toBe('2026-12-24T17:30:00Z');
        screen.form.reset();
        await new Promise((resolve) => setTimeout(resolve, 20));
        await screen.settle();
        expect(sent(screen)).toBe('2026-12-24T17:30:45Z');
      });

      // 02:30 does not exist on 14 March 2027 in New York.
      test('a minimum that the clock skips still limits', async () => {
        const screen = await open({ min: '2027-03-14T02:30:00' });
        await screen.press('010120270800');
        expect(last(screen)?.reason).toBe('before-min');
      });

      test('a maximum that the clock skips still limits', async () => {
        const screen = await open({ max: '2027-03-14T02:30:00' });
        await screen.press('241220270800');
        expect(last(screen)?.reason).toBe('after-max');
      });

      test('a pasted moment whose year two digits cannot hold is not delivered', async () => {
        const screen = await open({
          format: 'dd/MM/yy HH:mm',
          resolveYear: (year: number) => 2000 + year,
        });
        await screen.paste('1926-12-24T17:30:00Z');
        expect({ text: screen.field.value, value: last(screen)?.value }).toMatchObject({
          value: null,
        });
      });

      test('a late write back does not replace newer typing', async () => {
        // Without a listener, the host does not write each value back at once.
        const screen = await open({ name: 'at', value: null, onValueChange: undefined });
        await screen.press('241220261430');
        const first = sent(screen) as string;
        await screen.press('{Backspace}5');
        // The application writes the first value only now, as after a server.
        await screen.set({ value: first });
        expect(screen.field.value).toBe('24/12/2026 14:35');
      });

      test('a refused time that the clock skips is read again in another zone', async () => {
        const screen = await open();
        await screen.press('140320270230');
        await screen.leave();
        expect(screen.field.getAttribute('aria-invalid')).toBe('true');
        await screen.set({ displayZone: 'UTC' });
        expect(screen.field.getAttribute('aria-invalid')).toBeNull();
      });

      test('a side kept from an application that never writes back is bounded', async () => {
        const screen = await open({ value: null, onValueChange: undefined });
        for (let round = 0; round < 52; round++) {
          await screen.press(round ? '{Backspace}1' : '241220261431');
        }
        expect(screen.field.value).toBe('24/12/2026 14:31');
      });

      test('the latest onOpen and onClose are called', async () => {
        const screen = await open({ picker: wheels(), onOpen: () => {}, onClose: () => {} });
        const [onOpen, onClose] = [vi.fn(), vi.fn()];
        await screen.set({ onOpen, onClose });
        screen.root.querySelector<HTMLElement>('.lu-date-input__button')!.click();
        await screen.settle();
        screen.root.querySelector('dialog')!.close();
        await screen.settle();
        expect([onOpen.mock.calls.length, onClose.mock.calls.length]).toEqual([1, 1]);
      });
    },
    'DateTimeInput',
  );

  /** A picker that only hands out its way to choose. */
  const asking = (keep: (select: (value: string) => void) => void) => ({
    type: 'asking',
    attach: ({ select }: { select(value: string): void }) => {
      keep(select);
      return { update: () => {}, destroy: () => {} };
    },
  });

  inReact(
    'date and time, another century',
    (start) => {
      test.each(['2020-05-01T10:00:00', '2020-05-01'])(
        'a date chosen with the same two digits is taken: %s',
        async (chosen) => {
          let choose!: (value: string) => void;
          const screen = await start({
            format: 'dd/MM/yy HH:mm',
            displayZone: 'UTC',
            resolveYear: (year: number) => 2000 + year,
            value: '1920-05-01T10:00:00Z',
            name: 'at',
            picker: asking((select) => (choose = select)),
          });
          choose(chosen);
          await screen.settle();
          if (chosen.includes('T')) expect(sent(screen)).toBe('2020-05-01T10:00:00Z');
          else expect(last(screen)?.reason).toBe('incomplete');
        },
      );
    },
    'DateTimeInput',
  );
});

inReact(
  'time wheels from right to left',
  (start) => {
    test('read from the hour on', async () => {
      const screen = await start({ format: 'dd/MM/yyyy hh:mm a', picker: wheels() });
      screen.form.dir = 'rtl';
      await userEvent.click(screen.root.querySelector('.lu-date-input__button')!);
      const left = (name: string) =>
        screen.root.querySelector(`.lu-wheels__wheel--${name}`)!.getBoundingClientRect().left;
      expect(left('h')).toBeLessThan(left('m'));
      expect(left('m')).toBeLessThan(left('a'));
    });
  },
  'DateTimeInput',
);
