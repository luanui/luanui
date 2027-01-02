import axe from 'axe-core';
import { expect, test, vi, describe } from 'vitest';
import { userEvent } from 'vitest/browser';
import { arrowKeys, clearButton } from '../../src/addons/index';
import {
  aspNetDateTime,
  dateParts,
  displayStyle,
  jsDate,
  timestamp,
} from '../../src/formats/index';
import { calendar, wheels } from '../../src/pickers/index';
import '../../src/styles/theme.css';
import '../../src/styles/date-input.css';
import '../../src/styles/date-range.css';
import { inReact, type Screen } from './run';

const fields = (screen: Screen) => [
  ...screen.form.querySelectorAll<HTMLInputElement>('.lu-date-input__field'),
];
const values = (screen: Screen) => fields(screen).map((field) => field.value);
const hidden = (screen: Screen) =>
  [...screen.form.querySelectorAll<HTMLInputElement>('input[type=hidden]')].map((it) => it.value);
const last = (screen: Screen) => screen.last() as unknown as Record<string, unknown> | undefined;

async function type(screen: Screen, which: 0 | 1, keys: string) {
  const field = fields(screen)[which];
  field.focus();
  field.select();
  await userEvent.keyboard(keys);
  await screen.settle();
}

const day = (screen: Screen, date: string) =>
  screen.root.querySelector<HTMLButtonElement>(`[data-date="${date}"]`)!;
const between = (screen: Screen) =>
  [...screen.root.querySelectorAll<HTMLElement>('td[data-between] button')].map(
    (button) => button.dataset.date,
  );
const triggers = (screen: Screen) => [
  ...screen.root.querySelectorAll<HTMLButtonElement>('.lu-date-input__button'),
];
const openPicker = async (screen: Screen, which: 0 | 1 = 0) => {
  await userEvent.click(triggers(screen)[which]);
  await screen.settle();
};

const january = { start: '2026-01-10', end: '2026-01-20' };

inReact(
  'date range',
  (start) => {
    const open = (more: Record<string, unknown> = {}) => start({ format: 'dd/MM/yyyy', ...more });

    test('typing both dates delivers the period', async () => {
      const onChange = vi.fn();
      const screen = await open({ onChange, startName: 'from', endName: 'to' });
      await type(screen, 0, '01012026');
      expect(last(screen)).toMatchObject({ value: null, reason: 'incomplete', field: 'end' });
      await type(screen, 1, '31012026');
      expect(values(screen)).toEqual(['01/01/2026', '31/01/2026']);
      expect(last(screen)).toEqual({
        value: { start: '2026-01-01', end: '2026-01-31' },
        reason: null,
        field: null,
        text: { start: '01/01/2026', end: '31/01/2026' },
      });
      expect(hidden(screen)).toEqual(['2026-01-01', '2026-01-31']);
      expect(onChange).not.toHaveBeenCalled();
      await screen.press('{Enter}');
      expect(onChange).toHaveBeenCalledTimes(1);
    });

    test('a range with only a start is incomplete, shown after leaving', async () => {
      const screen = await open();
      await type(screen, 0, '01012026');
      expect(fields(screen)[1].getAttribute('aria-invalid')).toBeNull();
      (document.activeElement as HTMLElement).blur();
      await screen.settle();
      expect(fields(screen)[1].getAttribute('aria-invalid')).toBe('true');
      expect(fields(screen)[0].getAttribute('aria-invalid')).toBeNull();
    });

    test('keeps an end before the start, without swapping', async () => {
      const screen = await open({ locale: 'pt-BR' });
      await type(screen, 0, '20012026');
      await type(screen, 1, '10012026');
      (document.activeElement as HTMLElement).blur();
      await screen.settle();
      expect(values(screen)).toEqual(['20/01/2026', '10/01/2026']);
      expect(last(screen)).toMatchObject({ value: null, reason: 'wrong-order', field: null });
      expect(fields(screen)[1].validationMessage).toBe('O fim precisa vir depois do início.');
      expect(fields(screen)[0].validationMessage).toBe('');
      expect(screen.form.checkValidity()).toBe(false);
    });

    test('names the side of a problem of one date', async () => {
      const screen = await open({ max: '2026-01-31' });
      await type(screen, 0, '30022026');
      expect(last(screen)).toMatchObject({ reason: 'impossible', field: 'start' });
      await type(screen, 0, '01012026');
      await type(screen, 1, '01022026');
      expect(last(screen)).toMatchObject({ reason: 'after-max', field: 'end' });
    });

    test('has limits of length, checked again when they change', async () => {
      const screen = await open({ maxDays: 30, locale: 'en' });
      await type(screen, 0, '01012026');
      await type(screen, 1, '31012026');
      expect(last(screen)?.reason).toBe('too-long');
      await screen.set({ maxDays: 31 });
      expect(last(screen)?.reason).toBeNull();
      await screen.set({ minDays: 40, maxDays: undefined });
      expect(fields(screen)[1].validationMessage).toBe('This period is too short.');
    });

    test('refuses to cross an unavailable day, unless allowed', async () => {
      const isUnavailable = (date: string) => date === '2026-01-15';
      const screen = await open({ isUnavailable });
      await type(screen, 0, '10012026');
      await type(screen, 1, '20012026');
      expect(last(screen)?.reason).toBe('unavailable');
      await screen.set({ allowUnavailable: true });
      expect(last(screen)?.reason).toBeNull();
    });

    test('a year rule that fails refuses the period and keeps the fields', async () => {
      const onError = vi.fn();
      const fail = () => {
        throw new Error('no century');
      };
      const screen = await open({ format: 'dd/MM/yy', resolveYear: fail, onError });
      await type(screen, 0, '241226');
      expect(last(screen)).toMatchObject({ value: null, reason: 'failed' });
      expect(onError).toHaveBeenCalled();
      await screen.set({ picker: calendar(), resolveYear: () => fail() });
      await openPicker(screen);
      expect(values(screen)).toEqual(['24/12/26', '']);
    });

    test('a rule of the application that fails refuses the period', async () => {
      const onError = vi.fn();
      const fail = () => {
        throw new Error('holidays not loaded');
      };
      // Only a day between the two dates fails.
      const isUnavailable = (date: string) => date === '2026-01-15' && fail();
      const screen = await open({ onError, isUnavailable });
      await type(screen, 0, '10012026');
      await type(screen, 1, '20012026');
      expect(last(screen)).toMatchObject({ value: null, reason: 'failed' });
      expect(hidden(screen)).toEqual(['', '']);
      expect(onError).toHaveBeenCalled();
      await screen.set({ isUnavailable: fail, picker: calendar() });
      expect(hidden(screen)).toEqual(['', '']);
      await openPicker(screen);
      expect(day(screen, '2026-01-12').getAttribute('aria-disabled')).toBe('true');
      await screen.set({ onError: undefined, value: january });
      expect(hidden(screen)).toEqual(['', '']);
    });

    test('shows a value of the application without telling it', async () => {
      const screen = await open({ value: january });
      expect(values(screen)).toEqual(['10/01/2026', '20/01/2026']);
      expect(hidden(screen)).toEqual(['2026-01-10', '2026-01-20']);
      await screen.set({ value: { start: '2026-02-01', end: '2026-02-02' } });
      expect(values(screen)).toEqual(['01/02/2026', '02/02/2026']);
      await screen.set({ value: null });
      expect(values(screen)).toEqual(['', '']);
      expect(screen.changes).toEqual([]);
    });

    test('keeps unfinished text when the application gives the empty value back', async () => {
      const screen = await open({ value: january });
      await type(screen, 0, '2');
      expect(values(screen)).toEqual(['2', '20/01/2026']);
    });

    test('reports a value that cannot be read, or that a rule refuses', async () => {
      const screen = await open({ value: 'January' });
      expect(values(screen)).toEqual(['', '']);
      expect(fields(screen)[1].getAttribute('aria-invalid')).toBe('true');
      expect(fields(screen)[1].validationMessage).not.toBe('');
      await screen.set({ value: { start: 'soon', end: '2026-01-01' } });
      expect(values(screen)).toEqual(['', '']);
      await screen.set({ value: { start: '2026-01-20', end: '2026-01-10' } });
      expect(values(screen)).toEqual(['20/01/2026', '10/01/2026']);
      expect(fields(screen)[1].validationMessage).not.toBe('');
    });

    test('delivers an end moment as chosen, and reads it back', async () => {
      const screen = await open({ valueFormat: timestamp, outputFormat: timestamp });
      await type(screen, 0, '01012026');
      await type(screen, 1, '31012026');
      const value = { start: Date.parse('2026-01-01'), end: Date.parse('2026-02-01') };
      expect(last(screen)?.value).toEqual(value);
      await screen.set({ value: { ...value } });
      expect(values(screen)).toEqual(['01/01/2026', '31/01/2026']);
      await screen.set({ endMoment: 'last-instant' });
      await type(screen, 1, '30012026');
      expect((last(screen)?.value as { end: number }).end).toBe(Date.parse('2026-01-31') - 1);
      await screen.set({ endMoment: 'start-of-day' });
      await type(screen, 1, '29012026');
      expect((last(screen)?.value as { end: number }).end).toBe(Date.parse('2026-01-29'));
    });

    test('keeps dates as days where the format is of days', async () => {
      const screen = await open({ valueFormat: dateParts, outputFormat: dateParts });
      await type(screen, 0, '01012026');
      await type(screen, 1, '02012026');
      expect(last(screen)?.value).toEqual({
        start: { year: 2026, month: 1, day: 1 },
        end: { year: 2026, month: 1, day: 2 },
      });
    });

    test('reads a range given as the next day, in the zone of the value', async () => {
      const screen = await open({
        valueFormat: aspNetDateTime,
        value: { start: '2026-01-01T00:00:00Z', end: '2026-02-01T00:00:00Z' },
      });
      expect(values(screen)).toEqual(['01/01/2026', '31/01/2026']);
      await screen.set({ value: { start: '2026-01-01T00:00:00Z', end: 'later' } });
      expect(values(screen)).toEqual(['', '']);
    });

    test('reports failures of the formats', async () => {
      const onError = vi.fn();
      const fail = () => {
        throw new Error('no');
      };
      const outputFormat = { read: fail, write: fail };
      const screen = await open({ outputFormat, onError });
      await type(screen, 0, '01012026');
      await type(screen, 1, '02012026');
      expect(last(screen)).toMatchObject({ value: null, reason: 'failed' });
      expect(onError).toHaveBeenCalled();
      onError.mockClear();
      await screen.set({ valueFormat: outputFormat, value: january });
      expect(onError).toHaveBeenCalled();
      expect(values(screen)).toEqual(['', '']);
    });

    test('with time, works in the zone of the screen and delivers UTC', async () => {
      const screen = await open({
        withTime: true,
        format: 'dd/MM/yyyy HH:mm',
        displayZone: 'America/Sao_Paulo',
        showZone: true,
      });
      await type(screen, 0, '241220260800');
      await type(screen, 1, '241220260700');
      expect(last(screen)?.reason).toBe('wrong-order');
      await type(screen, 1, '241220260930');
      expect(last(screen)).toEqual({
        value: { start: '2026-12-24T11:00:00Z', end: '2026-12-24T12:30:00Z' },
        reason: null,
        field: null,
        text: { start: '24/12/2026 08:00', end: '24/12/2026 09:30' },
        zone: 'America/Sao_Paulo',
        ambiguous: false,
      });
      expect(hidden(screen)).toEqual(['2026-12-24T11:00:00Z', '2026-12-24T12:30:00Z']);
      expect(screen.root.textContent).toContain('America/Sao_Paulo');
      const zone = screen.root.querySelector('.lu-date-input__zone')!;
      const described = Array.from(screen.root.querySelectorAll('input[type=text]'), (field) =>
        field.getAttribute('aria-describedby'),
      );
      expect(zone.id).not.toBe('');
      expect(described).toEqual([zone.id, zone.id]);
    });

    test('editing one side does not move the other at a clock change', async () => {
      // In New York, 01:30 of 1 November 2026 happens twice. These are the second ones.
      const screen = await open({
        withTime: true,
        format: 'dd/MM/yyyy HH:mm',
        displayZone: 'America/New_York',
        value: { start: '2026-11-01T06:30:00Z', end: '2026-11-01T06:50:00Z' },
      });
      await type(screen, 1, '011120260300');
      expect((last(screen)?.value as { start: string }).start).toBe('2026-11-01T06:30:00Z');
      await type(screen, 1, '011120260150');
      await type(screen, 0, '011020261000');
      expect(fields(screen)[1].value).toBe('01/11/2026 01:50');
    });

    test('with time, shows moments, accepts pasted ones and crosses weekdays', async () => {
      const screen = await open({
        withTime: true,
        format: undefined,
        locale: 'en-GB',
        displayZone: 'UTC',
        value: { start: '2026-01-02T10:00:00Z', end: '2026-01-05T10:00:00Z' },
        unavailableWeekdays: [6],
        isUnavailable: () => false,
      });
      expect(values(screen)).toEqual(['02/01/2026 10:00', '05/01/2026 10:00']);
      expect(fields(screen)[1].validationMessage).not.toBe('');
      fields(screen)[0].focus();
      fields(screen)[0].select();
      await screen.paste('2026-01-04T08:00:00Z');
      fields(screen)[0].blur();
      expect(values(screen)[0]).toBe('04/01/2026 08:00');
      expect((last(screen)?.value as { start: string }).start).toBe('2026-01-04T08:00:00Z');
      fields(screen)[1].focus();
      fields(screen)[1].select();
      document.execCommand('insertText', false, '2026-01-04T09:00:00Z');
      await screen.settle();
      expect((last(screen)?.value as { end: string }).end).toBe('2026-01-04T09:00:00Z');
    });

    test('with time, delivers other formats', async () => {
      const screen = await open({
        withTime: true,
        format: 'dd/MM/yyyy HH:mm',
        displayZone: 'UTC',
        outputFormat: jsDate,
      });
      await type(screen, 0, '010120261000');
      await type(screen, 1, '010120261100');
      expect(last(screen)?.value).toEqual({
        start: new Date('2026-01-01T10:00:00Z'),
        end: new Date('2026-01-01T11:00:00Z'),
      });
    });

    test('with time, each side has its own picker', async () => {
      const screen = await open({
        withTime: true,
        format: 'dd/MM/yyyy HH:mm',
        displayZone: 'UTC',
        picker: calendar(),
        min: '2026-01-01',
      });
      expect(screen.root.querySelectorAll('.lu-date-input__button').length).toBe(2);
      await screen.set({ withTime: false, format: 'dd/MM/yyyy' });
      expect(triggers(screen)).toHaveLength(2);
      await screen.set({ picker: undefined });
      expect(triggers(screen)).toHaveLength(0);
    });

    test('the calendar chooses the start and then the end, marking the days between', async () => {
      const onOpen = vi.fn();
      const onClose = vi.fn();
      const onChange = vi.fn();
      const selected = new Set<string>();
      const renderDay = (info: { date: string; selected: boolean }) => {
        if (info.selected) selected.add(info.date);
        return null;
      };
      const picker = calendar({ renderDay });
      const screen = await open({ picker, value: january, onOpen, onClose, onChange });
      await openPicker(screen);
      expect([...selected]).toEqual([january.start, january.end]);
      expect(day(screen, january.start).getAttribute('aria-label')).toMatch(/, Start$/);
      expect(day(screen, january.end).getAttribute('aria-label')).toMatch(/, End$/);
      expect(onOpen).toHaveBeenCalled();
      expect(between(screen)).toHaveLength(9);
      await userEvent.click(day(screen, '2026-01-05'));
      await screen.settle();
      expect(between(screen)).toEqual([]);
      // The day chosen is the start, and the others are now offered as the end.
      expect(document.activeElement!.getAttribute('aria-label')).toMatch(/, Start$/);
      expect(day(screen, '2026-01-08').getAttribute('aria-label')).toMatch(/, End$/);
      await userEvent.hover(day(screen, '2026-01-08'));
      expect(between(screen)).toEqual(['2026-01-06', '2026-01-07']);
      await userEvent.click(day(screen, '2026-01-08'));
      await screen.settle();
      expect(values(screen)).toEqual(['05/01/2026', '08/01/2026']);
      expect(last(screen)?.value).toEqual({ start: '2026-01-05', end: '2026-01-08' });
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onClose).toHaveBeenCalled();
    });

    test('the calendar follows the keyboard, and a date before the start starts again', async () => {
      const screen = await open({ picker: calendar(), value: january });
      await openPicker(screen);
      await userEvent.keyboard('{Enter}{ArrowRight}{ArrowRight}');
      await screen.settle();
      expect(between(screen)).toEqual(['2026-01-11']);
      await userEvent.keyboard('{ArrowUp}{Enter}{ArrowRight}{Enter}');
      await screen.settle();
      expect(values(screen)).toEqual(['05/01/2026', '06/01/2026']);
    });

    test('the calendar refuses periods that the rules refuse', async () => {
      const screen = await open({
        picker: calendar(),
        value: { start: '2026-01-10', end: '2026-01-11' },
        maxDays: 3,
      });
      await openPicker(screen);
      await userEvent.click(day(screen, '2026-01-10'));
      await screen.settle();
      expect(day(screen, '2026-01-13').getAttribute('aria-disabled')).toBe('true');
      expect(day(screen, '2026-01-12').hasAttribute('aria-disabled')).toBe(false);
      expect(day(screen, '2026-01-02').hasAttribute('aria-disabled')).toBe(false);
    });

    test('the wheels choose the start and then the end', async () => {
      const screen = await open({ picker: wheels(), value: january, locale: 'en-GB' });
      await openPicker(screen);
      const box = screen.root.querySelector('dialog')!;
      const title = () => box.querySelector('.lu-wheels__title')!.textContent;
      const confirm = () => box.querySelector<HTMLButtonElement>('.lu-wheels__confirm')!;
      expect(title()).toBe('Start');
      await userEvent.click(confirm());
      expect(title()).toBe('End');
      await userEvent.keyboard('{ArrowDown}');
      await userEvent.click(confirm());
      await screen.settle();
      expect(values(screen)).toEqual(['10/01/2026', '11/01/2026']);
      expect(box.open).toBe(false);
    });

    test('has a clear button and arrow keys on each side', async () => {
      const screen = await open({ value: january, addons: [clearButton(), arrowKeys()] });
      const buttons = screen.root.querySelectorAll<HTMLButtonElement>('.lu-date-input__clear');
      expect(buttons.length).toBe(2);
      await userEvent.click(buttons[1]);
      await screen.settle();
      expect(values(screen)).toEqual(['10/01/2026', '']);
      expect(last(screen)).toMatchObject({ reason: 'incomplete', field: 'end' });
      fields(screen)[0].focus();
      fields(screen)[0].setSelectionRange(0, 0);
      await userEvent.keyboard('{ArrowUp}');
      await screen.settle();
      expect(values(screen)[0]).toBe('11/01/2026');
    });

    test('a form reset gives the initial period back', async () => {
      const screen = await open({ value: january });
      await type(screen, 0, '01012026');
      await type(screen, 1, '02012026');
      screen.form.reset();
      await expect.poll(() => values(screen)).toEqual(['10/01/2026', '20/01/2026']);
    });

    test('has names, states, styles and a reference', async () => {
      const fieldRef = vi.fn();
      const onFocus = vi.fn();
      const onBlur = vi.fn();
      const screen = await open({
        fieldRef,
        onFocus,
        onBlur,
        autoFocus: true,
        required: true,
        readOnly: true,
        rootClass: 'mine',
        rootStyle: { marginTop: 4 },
        fieldStyle: 'color: red',
      });
      await expect.poll(() => document.activeElement).toBe(fields(screen)[0]);
      expect(fields(screen).map((field) => field.getAttribute('aria-label'))).toEqual([
        'Start',
        'End',
      ]);
      expect(fields(screen)[1].required && fields(screen)[1].readOnly).toBe(true);
      expect(fields(screen)[1].style.color).toBe('red');
      expect(screen.root.classList.contains('mine')).toBe(true);
      expect(screen.root.querySelector('.lu-date-range__separator')!.textContent!.trim()).toBe(
        '\u2013',
      );
      expect(fieldRef).toHaveBeenLastCalledWith(fields(screen)[0]);
      fields(screen)[1].focus();
      await screen.settle();
      expect(onBlur).not.toHaveBeenCalled();
      fields(screen)[1].blur();
      await screen.settle();
      expect(onFocus).toHaveBeenCalledTimes(1);
      expect(onBlur).toHaveBeenCalledTimes(1);
      await screen.set({ rootStyle: { marginTop: 8 }, disabled: true, autoFocus: false });
      expect(screen.root.style.marginTop).toBe('8px');
      expect(fields(screen)[1].disabled).toBe(true);
      screen.remove();
      expect(fieldRef).toHaveBeenLastCalledWith(null);
    });

    test('shows another format outside the fields', async () => {
      const screen = await open({
        value: january,
        displayFormat: displayStyle('medium'),
        locale: 'en-US',
      });
      expect(values(screen)).toEqual(['Jan 10, 2026', 'Jan 20, 2026']);
      fields(screen)[0].focus();
      await screen.settle();
      expect(values(screen)).toEqual(['10/01/2026', '20/01/2026']);
    });

    test('keeps the typing format when the display format fails', async () => {
      const displayFormat = () => {
        throw new Error('no');
      };
      const screen = await open({ value: january, displayFormat, onValueChange: undefined });
      expect(values(screen)).toEqual(['10/01/2026', '20/01/2026']);
    });

    test('tells the application when a rule that changes refuses the period', async () => {
      const screen = await open();
      await type(screen, 0, '01012026');
      await type(screen, 1, '31012026');
      await screen.set({ maxDays: 7 });
      expect(last(screen)).toMatchObject({ value: null, reason: 'too-long' });
      await screen.set({ maxDays: undefined });
      expect(last(screen)?.reason).toBeNull();
      await screen.set({ isUnavailable: (date: string) => date === '2026-01-15' });
      expect(last(screen)).toMatchObject({ value: null, reason: 'unavailable' });
    });

    test('ends a period on the last day of all, delivered as moments', async () => {
      const screen = await open({ outputFormat: timestamp, unavailableWeekdays: [0] });
      await type(screen, 0, '31129999');
      await type(screen, 1, '31129999');
      expect(last(screen)?.reason).toBeNull();
      const { start, end } = last(screen)!.value as { start: number; end: number };
      expect(end - start).toBe(86_400_000);
    });

    test('a form reset gives both sides back at once', async () => {
      const onChange = vi.fn();
      const displayFormat = displayStyle('medium');
      const screen = await open({ value: january, onChange, displayFormat, locale: 'en-US' });
      const shown = ['Jan 10, 2026', 'Jan 20, 2026'];
      screen.form.reset();
      await screen.settle();
      expect(values(screen)).toEqual(shown);
      expect(screen.changes).toEqual([]);
      await type(screen, 0, '01022026');
      await type(screen, 1, '05022026');
      (document.activeElement as HTMLElement).blur();
      await screen.settle();
      onChange.mockClear();
      screen.form.reset();
      await expect.poll(() => values(screen)).toEqual(shown);
      const reported = onChange.mock.calls.map(([change]) => change.value);
      expect(reported).toEqual([january]);
    });

    test('a form reset empties a period that started empty', async () => {
      const screen = await open();
      await type(screen, 0, '01012026');
      screen.form.reset();
      await screen.settle();
      expect(values(screen)).toEqual(['', '']);
      expect(last(screen)).toMatchObject({ value: null, reason: null });
    });

    test('a form reset gives back the moments of a period with time', async () => {
      const value = { start: '2026-11-01T06:30:00Z', end: '2026-11-02T06:30:00Z' };
      const screen = await open({
        withTime: true,
        format: 'dd/MM/yyyy HH:mm',
        displayZone: 'America/New_York',
        value,
        addons: [arrowKeys()],
      });
      const arrow = async (which: 0 | 1) => {
        fields(screen)[which].focus();
        fields(screen)[which].setSelectionRange(15, 15);
        await userEvent.keyboard('{ArrowUp}');
        await screen.settle();
      };
      // The second 01:30 of that night, which the arrows stay in.
      await arrow(0);
      await arrow(1);
      expect(last(screen)?.value).toEqual({
        start: '2026-11-01T06:31:00Z',
        end: '2026-11-02T06:31:00Z',
      });
      screen.form.reset();
      await screen.settle();
      expect(last(screen)?.value).toEqual(value);
    });

    test('works without any listener', async () => {
      const screen = await open({ onValueChange: undefined, maxDays: 2 });
      await type(screen, 0, '01012026');
      await type(screen, 1, '09012026');
      (document.activeElement as HTMLElement).blur();
      await screen.set({ maxDays: 30 });
      expect(hidden(screen)).toEqual(['2026-01-01', '2026-01-09']);
    });

    test('follows the region without a format, and takes names and ids', async () => {
      const screen = await open({
        format: undefined,
        locale: 'en-US',
        startLabel: 'Arrival',
        endInputId: 'leaving',
      });
      expect(fields(screen)[0].placeholder).toBe('MM/dd/yyyy');
      expect(fields(screen)[0].getAttribute('aria-label')).toBe('Arrival');
      expect(fields(screen)[1].getAttribute('aria-label')).toBeNull();
      expect(fields(screen)[1].id).toBe('leaving');
      await screen.set({
        startLabel: undefined,
        inputId: 'coming',
        endLabel: 'Departure',
        format: 'dd/MM/yyyy hh:mm a',
        withTime: true,
      });
      expect(fields(screen)[0].getAttribute('aria-label')).toBeNull();
      expect(fields(screen)[1].getAttribute('aria-label')).toBe('Departure');
      expect(fields(screen)[0].inputMode).toBe('text');
    });

    test('ignores keys that write nothing, and accepts a pasted period', async () => {
      const screen = await open();
      await type(screen, 0, 'x');
      expect(screen.changes).toEqual([]);
      fields(screen)[1].focus();
      document.execCommand('insertText', false, '2026-01-01/2026-01-05');
      await screen.settle();
      expect(values(screen)).toEqual(['01/01/2026', '05/01/2026']);
      expect(last(screen)?.value).toEqual({ start: '2026-01-01', end: '2026-01-05' });
    });

    test('says that the start is the one missing', async () => {
      const screen = await open();
      await type(screen, 1, '05012026');
      expect(last(screen)).toMatchObject({ reason: 'incomplete', field: 'start' });
    });

    test('shows the problem of the start of a value of the application', async () => {
      const screen = await open({ value: january, min: '2026-01-15', locale: 'en' });
      expect(values(screen)).toEqual(['10/01/2026', '20/01/2026']);
      expect(fields(screen)[0].validationMessage).not.toBe('');
      expect(fields(screen)[1].validationMessage).toBe('');
    });

    test('works without a listener for failures and moments', async () => {
      const fail = () => {
        throw new Error('no');
      };
      const screen = await open({
        outputFormat: { read: fail, write: fail },
        valueFormat: { read: fail, write: fail },
        value: january,
        displayFormat: undefined,
      });
      expect(values(screen)).toEqual(['', '']);
      await type(screen, 0, '01012026');
      await type(screen, 1, '02012026');
      expect(last(screen)?.reason).toBe('failed');
    });

    test('with time, accepts a pasted moment without any listener', async () => {
      const screen = await open({
        onValueChange: undefined,
        withTime: true,
        format: 'dd/MM/yyyy HH:mm',
        displayZone: 'UTC',
      });
      fields(screen)[0].focus();
      await screen.paste('2026-01-04T08:00:00Z');
      expect(values(screen)[0]).toBe('04/01/2026 08:00');
    });

    test('reports a display format that fails', async () => {
      const onError = vi.fn();
      const displayFormat = () => {
        throw new Error('no');
      };
      await open({ value: january, displayFormat, onError });
      expect(onError).toHaveBeenCalled();
    });

    test('keeps the chosen start when the rules change while choosing', async () => {
      const screen = await open({ picker: calendar(), value: january });
      await openPicker(screen);
      await userEvent.click(day(screen, '2026-01-05'));
      await screen.set({ maxDays: 3 });
      expect(day(screen, '2026-01-09').getAttribute('aria-disabled')).toBe('true');
    });

    test('with time, the calendar applies the rules of each side', async () => {
      const screen = await open({
        withTime: true,
        format: 'dd/MM/yyyy HH:mm',
        displayZone: 'UTC',
        picker: calendar(),
        value: { start: '2026-01-10T10:00:00Z', end: '2026-01-11T10:00:00Z' },
        min: '2026-01-05',
      });
      await openPicker(screen);
      expect(day(screen, '2026-01-04').getAttribute('aria-disabled')).toBe('true');
    });

    test('keeps the buttons of each side at its end', async () => {
      const screen = await open({ value: january, picker: calendar(), addons: [clearButton()] });
      const boxes = fields(screen).map((field) => field.getBoundingClientRect());
      const clears = [...screen.root.querySelectorAll('.lu-date-input__clear')];
      triggers(screen).forEach((trigger, side) => {
        const picker = trigger.getBoundingClientRect();
        expect(boxes[side].right - picker.right).toBeCloseTo(0, 0);
        expect(picker.left - clears[side].getBoundingClientRect().right).toBeCloseTo(0, 0);
      });
    });

    test('the calendar of the end keeps the start', async () => {
      const onClose = vi.fn();
      const screen = await open({ picker: calendar(), value: january, onClose });
      await openPicker(screen, 1);
      expect(between(screen)).toHaveLength(9);
      await userEvent.click(day(screen, '2026-01-25'));
      await screen.settle();
      expect(values(screen)).toEqual(['10/01/2026', '25/01/2026']);
      expect(last(screen)?.value).toEqual({ start: '2026-01-10', end: '2026-01-25' });
      expect(onClose).toHaveBeenCalledTimes(1);
      await expect.poll(() => document.activeElement).toBe(fields(screen)[1]);
    });

    test('the calendar of the end asks for the start when there is none', async () => {
      const screen = await open({ picker: calendar(), min: '2026-01-01' });
      await type(screen, 1, '20012026');
      await openPicker(screen, 1);
      await userEvent.click(day(screen, '2026-01-05'));
      await userEvent.click(day(screen, '2026-01-08'));
      await screen.settle();
      expect(values(screen)).toEqual(['05/01/2026', '08/01/2026']);
    });

    test('the calendar of an empty end opens on the month of the start', async () => {
      const screen = await open({ picker: calendar() });
      await type(screen, 0, '10012020');
      await openPicker(screen, 1);
      await userEvent.click(day(screen, '2020-01-12'));
      await screen.settle();
      expect(values(screen)).toEqual(['10/01/2020', '12/01/2020']);
    });

    test('has no accessibility violations', async () => {
      const screen = await open({ value: january, picker: calendar() });
      expect((await axe.run(screen.form)).violations).toEqual([]);
      await openPicker(screen);
      expect((await axe.run(screen.form)).violations).toEqual([]);
    });
  },
  'DateRangeInput',
);

describe('a period written back, typed again and shown anew', () => {
  inReact(
    'a date range',
    (start) => {
      const open = (more: Record<string, unknown> = {}) => start({ format: 'dd/MM/yyyy', ...more });

      test('a "|" typed by mistake does not empty both dates', async () => {
        const screen = await open({ value: january });
        fields(screen)[0].focus();
        fields(screen)[0].setSelectionRange(10, 10);
        await userEvent.keyboard('|');
        await screen.settle();
        expect(values(screen)).toEqual(['10/01/2026', '20/01/2026']);
      });

      test('a new typing format does not turn a typed day into another one', async () => {
        const screen = await open();
        await type(screen, 0, '02012026');
        await screen.set({ format: 'MM/dd/yyyy' });
        expect(values(screen)[0]).toBe('01/02/2026');
      });

      test('a picker that stays open after a choice stays open for a period', async () => {
        const screen = await open({ value: january, picker: calendar({ closeOnSelect: false }) });
        await openPicker(screen);
        await userEvent.click(day(screen, '2026-01-05'));
        await userEvent.click(day(screen, '2026-01-08'));
        await screen.settle();
        expect(values(screen)).toEqual(['05/01/2026', '08/01/2026']);
        expect(screen.root.querySelector('dialog')!.open).toBe(true);
      });

      test('a reset gives back the seconds of a time typed again', async () => {
        const value = { start: '2026-01-10T10:00:30Z', end: '2026-01-11T10:00:00Z' };
        const screen = await open({
          withTime: true,
          format: 'dd/MM/yyyy HH:mm',
          displayZone: 'UTC',
          value,
        });
        await type(screen, 0, '100120261000');
        expect(hidden(screen)[0]).toBe('2026-01-10T10:00:00Z');
        screen.form.reset();
        await screen.settle();
        expect(hidden(screen)[0]).toBe(value.start);
      });

      test('the wheels name the side with the label in use', async () => {
        const screen = await open({ value: january, picker: wheels() });
        await screen.set({ startLabel: 'Arrival' });
        await openPicker(screen);
        expect(screen.root.querySelector('.lu-wheels__title')!.textContent).toBe('Arrival');
      });

      test('each calendar button says which side it chooses', async () => {
        const screen = await open({ picker: calendar() });
        const names = [...screen.root.querySelectorAll('.lu-date-input__button')].map((button) =>
          button.getAttribute('aria-label'),
        );
        expect(names).toEqual(['Choose a date: Start', 'Choose a date: End']);
      });

      test('the wheels of the end respond in 100 ms with a function of unavailable days', async () => {
        const isUnavailable = vi.fn((date: string) => date === '2026-01-01');
        const screen = await open({ value: january, picker: wheels(), isUnavailable });
        await openPicker(screen, 1);
        isUnavailable.mockClear();
        const list = screen.root.querySelector<HTMLElement>('.lu-wheels__wheel--d')!;
        const from = performance.now();
        list.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
        const took = performance.now() - from;
        expect(took).toBeLessThan(100);
      });

      test('a late write back of a period does not replace newer typing', async () => {
        const screen = await open({ name: 'at', value: null, onValueChange: undefined });
        await type(screen, 0, '10012026');
        await type(screen, 1, '20012026');
        const first = { start: '2026-01-10', end: '2026-01-20' };
        await type(screen, 1, '2101202');
        await userEvent.keyboard('6');
        await screen.set({ value: first });
        expect(values(screen)).toEqual(['10/01/2026', '21/01/2026']);
        // Out of the component, the application chooses again.
        fields(screen)[1].blur();
        await screen.set({ value: { start: '2026-01-05', end: '2026-01-08' } });
        await screen.set({ value: first });
        expect(values(screen)).toEqual(['10/01/2026', '20/01/2026']);
      });

      test('after Enter, a value of the application is not taken for a late one', async () => {
        const screen = await open({ value: null, onValueChange: undefined });
        await type(screen, 0, '10012026');
        await type(screen, 1, '20012026{Enter}');
        await screen.set({ value: january });
        await screen.set({ value: null });
        expect(values(screen)).toEqual(['', '']);
      });

      test('a new typing format writes a refused day again, and keeps an incomplete one', async () => {
        const screen = await open({ min: '2026-06-01' });
        await type(screen, 0, '02012026');
        await type(screen, 1, '0301');
        await screen.set({ format: 'MM/dd/yyyy' });
        expect(values(screen)).toEqual(['01/02/2026', '03/01']);
      });

      test('a new typing format writes a refused time again', async () => {
        const screen = await open({
          withTime: true,
          format: 'dd/MM/yyyy HH:mm',
          displayZone: 'UTC',
          min: '2026-06-01',
        });
        await type(screen, 0, '020120261000');
        await type(screen, 1, '03012026');
        await screen.set({ format: 'MM/dd/yyyy HH:mm' });
        expect(values(screen)).toEqual(['01/02/2026 10:00', '03/01/2026']);
      });

      test('typing in the second of a repeated hour stays in it', async () => {
        const screen = await open({
          withTime: true,
          format: 'dd/MM/yyyy HH:mm',
          displayZone: 'America/New_York',
          value: { start: '2026-11-01T06:30:00Z', end: '2026-11-02T10:00:00Z' },
        });
        fields(screen)[0].focus();
        fields(screen)[0].setSelectionRange(15, 16);
        await userEvent.keyboard('{Backspace}');
        await userEvent.keyboard('1');
        await screen.settle();
        expect(hidden(screen)[0]).toBe('2026-11-01T06:31:00Z');
      });

      test('a pasted moment written like the one shown is taken, and one out of the century is not', async () => {
        const screen = await open({
          withTime: true,
          format: 'dd/MM/yy HH:mm',
          resolveYear: (year: number) => 2000 + year,
          displayZone: 'America/New_York',
          value: { start: '2026-11-01T05:30:00Z', end: '2026-11-02T10:00:00Z' },
        });
        fields(screen)[0].focus();
        fields(screen)[0].select();
        document.execCommand('insertText', false, '2026-11-01T06:30:00Z');
        await screen.settle();
        expect(hidden(screen)[0]).toBe('2026-11-01T06:30:00Z');
        fields(screen)[0].select();
        document.execCommand('insertText', false, '1926-11-01T06:30:00Z');
        await screen.settle();
        expect(hidden(screen)[0]).toBe('');
      });

      test('a function of unavailable days is asked again after it changes its answer', async () => {
        let closed = '2026-01-15';
        const screen = await open({ isUnavailable: (date: string) => date === closed });
        await type(screen, 0, '10012026');
        await type(screen, 1, '20012026');
        expect(screen.last()?.reason).toBe('unavailable');
        closed = '';
        await type(screen, 1, '21012026');
        expect(screen.last()?.reason).toBeNull();
      });

      test('a reset gives back the seconds of the end alone', async () => {
        const value = { start: '2026-01-10T10:00:00Z', end: '2026-01-11T10:00:30Z' };
        const screen = await open({
          withTime: true,
          format: 'dd/MM/yyyy HH:mm',
          displayZone: 'UTC',
          value,
        });
        await type(screen, 1, '110120261000');
        screen.form.reset();
        await screen.settle();
        expect(hidden(screen)[1]).toBe(value.end);
      });

      test('the latest onOpen and onClose are called', async () => {
        const screen = await open({ picker: calendar(), onOpen: () => {}, onClose: () => {} });
        const [onOpen, onClose] = [vi.fn(), vi.fn()];
        await screen.set({ onOpen, onClose });
        await openPicker(screen);
        screen.root.querySelector('dialog')!.close();
        await screen.settle();
        expect([onOpen.mock.calls.length, onClose.mock.calls.length]).toEqual([1, 1]);
      });
    },
    'DateRangeInput',
  );

  inReact(
    'date range, another century',
    (start) => {
      const choosers: ((value: string) => void)[] = [];
      const picker = {
        type: 'asking',
        attach: ({ select }: { select(value: string): void }) => {
          choosers.push(select);
          return { update: () => {}, destroy: () => {} };
        },
      };
      const open = async (more: Record<string, unknown>) => {
        choosers.length = 0;
        return start({ resolveYear: (year: number) => 2000 + year, picker, ...more });
      };

      test('a period chosen with the same two digits is taken', async () => {
        const value = { start: '1920-05-01', end: '1920-05-03' };
        const screen = await open({ format: 'dd/MM/yy', value });
        choosers.at(-2)!('2020-05-01/2020-05-03');
        await screen.settle();
        expect(hidden(screen)).toEqual(['2020-05-01', '2020-05-03']);
      });

      test('one side chosen with the same two digits is taken', async () => {
        const value = { start: '1920-05-01T10:00:00Z', end: '2020-06-01T10:00:00Z' };
        const screen = await open({
          format: 'dd/MM/yy HH:mm',
          withTime: true,
          displayZone: 'UTC',
          value,
        });
        choosers.at(-2)!('2020-05-01T10:00:00');
        await screen.settle();
        expect(hidden(screen)).toEqual(['2020-05-01T10:00:00Z', '2020-06-01T10:00:00Z']);
      });
    },
    'DateRangeInput',
  );
});
