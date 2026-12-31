import axe from 'axe-core';
import { expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { clearButton } from '../../src/addons/index';
import { aspNetTimeOnly, displayPattern, jsDateOn } from '../../src/formats/index';
import { byDevice, timeList, wheels } from '../../src/pickers/index';
import '../../src/styles/time-select.css';
import { inReact, type Screen } from './run';

const morning = { start: '08:00', end: '12:00', step: 30 };
const list = (screen: Screen) => screen.root.querySelector<HTMLElement>('.lu-time-list')!;
const items = (screen: Screen) => [
  ...screen.root.querySelectorAll<HTMLElement>('.lu-time-list__item'),
];
const texts = (screen: Screen) => items(screen).map((item) => item.textContent);
const active = (screen: Screen) =>
  screen.root.querySelector('.lu-time-list__item[data-active]')?.textContent;
const isOpen = (screen: Screen) => list(screen).matches(':popover-open');
const hidden = (screen: Screen) =>
  screen.form.querySelector<HTMLInputElement>('input[type=hidden]')!.value;

inReact(
  'time select',
  (start) => {
    const open = (more: Record<string, unknown> = {}) =>
      start({ format: 'HH:mm', ...morning, ...more });

    test('lists the times of the period, positioned at the value', async () => {
      const screen = await open({ value: '10:30' });
      expect(screen.field.value).toBe('10:30');
      expect(screen.field.getAttribute('role')).toBe('combobox');
      expect(screen.field.getAttribute('aria-expanded')).toBe('false');
      await userEvent.click(screen.field);
      expect(isOpen(screen)).toBe(true);
      expect(screen.field.getAttribute('aria-expanded')).toBe('true');
      expect(texts(screen)).toEqual([
        '08:00',
        '08:30',
        '09:00',
        '09:30',
        '10:00',
        '10:30',
        '11:00',
        '11:30',
        '12:00',
      ]);
      expect(active(screen)).toBe('10:30');
      expect(screen.field.getAttribute('aria-activedescendant')).toBe(items(screen)[5].id);
      await userEvent.click(screen.field);
      expect(isOpen(screen)).toBe(false);
      expect(screen.changes).toEqual([]);
    });

    test('choosing with the mouse is finishing', async () => {
      const onChange = vi.fn();
      const onOpen = vi.fn();
      const onClose = vi.fn();
      const screen = await open({ onChange, onOpen, onClose });
      await userEvent.click(screen.field);
      await userEvent.click(items(screen)[2]);
      await screen.settle();
      expect(screen.field.value).toBe('09:00');
      expect(isOpen(screen)).toBe(false);
      expect(screen.last()).toEqual({ value: '09:00', reason: null, text: '09:00' });
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onOpen).toHaveBeenCalledTimes(1);
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(hidden(screen)).toBe('09:00');
    });

    test('is used with the keyboard alone', async () => {
      const screen = await open();
      await screen.press('{ArrowDown}');
      expect(active(screen)).toBe('08:00');
      await screen.press('{ArrowDown}{ArrowDown}{ArrowUp}');
      expect(active(screen)).toBe('08:30');
      await screen.press('{End}');
      expect(active(screen)).toBe('12:00');
      await screen.press('{Home}{PageDown}');
      expect(active(screen)).toBe('12:00');
      await screen.press('{PageUp}{Enter}');
      expect(screen.field.value).toBe('08:00');
      expect(isOpen(screen)).toBe(false);
      await screen.press('{End} ');
      expect(screen.field.value).toBe('12:00');
      await screen.press('{Home}{Escape}');
      expect(isOpen(screen)).toBe(false);
      expect(screen.field.value).toBe('12:00');
      await screen.press('{Enter}{ArrowUp}{Alt>}{ArrowUp}{/Alt}');
      expect(screen.field.value).toBe('11:30');
    });

    test('finds a time by its first digits', async () => {
      const screen = await open();
      await screen.press('10');
      expect(isOpen(screen)).toBe(true);
      expect(active(screen)).toBe('10:00');
      await screen.press('3');
      expect(active(screen)).toBe('10:30');
      await screen.press('{Enter}');
      expect(screen.field.value).toBe('10:30');
    });

    test('takes one or two digits as the hour is written, in the whole day', async () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      const screen = await start({ format: 'HH:mm' });
      for (const [typed, expected] of [
        ['10', '10:00'],
        ['13', '13:00'],
        ['23', '23:00'],
        ['130', '01:30'],
      ]) {
        // Typing starts over after a pause.
        vi.setSystemTime(Date.now() + 2000);
        await screen.press(typed);
        expect(active(screen)).toBe(expected);
      }
      vi.useRealTimers();
    });

    test('finds by the half of the day, without the leading zero', async () => {
      const screen = await open({ format: 'hh:mm a', start: '00:00', end: '23:30', locale: 'en' });
      await screen.press('230p');
      expect(active(screen)).toBe('02:30 PM');
      await screen.press('{Enter}');
      expect(screen.last()?.value).toBe('14:30');
    });

    test('leaving closes the list and chooses nothing', async () => {
      const onBlur = vi.fn();
      const screen = await open({ onBlur });
      await screen.press('{ArrowDown}{Tab}');
      expect(isOpen(screen)).toBe(false);
      expect(screen.field.value).toBe('');
      await screen.press('{ArrowDown}');
      await screen.leave();
      expect(isOpen(screen)).toBe(false);
      expect(onBlur).toHaveBeenCalled();
    });

    test('shows a time that is not in the list, without choosing another', async () => {
      const screen = await open({ value: '14:07' });
      expect(screen.field.value).toBe('14:07');
      expect(screen.field.getAttribute('aria-invalid')).toBe('true');
      expect(screen.field.validationMessage).not.toBe('');
      await screen.press('{Tab}');
      expect(screen.field.value).toBe('14:07');
      expect(screen.changes).toEqual([]);
    });

    test('shows unavailable times, or hides them', async () => {
      const isUnavailable = (time: string) => time === '08:00:00';
      const screen = await open({ isUnavailable });
      await userEvent.click(screen.field);
      expect(items(screen)[0].getAttribute('aria-disabled')).toBe('true');
      expect(active(screen)).toBe('08:30');
      await screen.press('{ArrowUp}{Enter}');
      expect(screen.field.value).toBe('');
      await screen.set({ hideUnavailable: true });
      await userEvent.click(screen.field);
      await userEvent.click(screen.field);
      expect(texts(screen)[0]).toBe('08:30');
      await screen.set({ value: '08:00' });
      expect(screen.field.validationMessage).not.toBe('');
    });

    test('flags a time that becomes unavailable', async () => {
      const screen = await open({ value: '09:00' });
      await screen.set({ isUnavailable: (time: string) => time === '09:00:00' });
      expect(screen.field.getAttribute('aria-invalid')).toBe('true');
    });

    test('a rule of the application that fails refuses every time', async () => {
      const onError = vi.fn();
      const fail = () => {
        throw new Error('hours not loaded');
      };
      const screen = await open({ onError, isUnavailable: fail, value: '09:00' });
      expect(screen.field.getAttribute('aria-invalid')).toBe('true');
      expect(hidden(screen)).toBe('');
      expect(onError).toHaveBeenCalled();
      await userEvent.click(screen.field);
      expect(items(screen).every((item) => item.getAttribute('aria-disabled') === 'true')).toBe(
        true,
      );
    });

    test('names the list as the application says', async () => {
      const screen = await open({ locale: 'pt-BR' });
      await screen.press('{ArrowDown}');
      expect(list(screen).getAttribute('aria-label')).toBe('Horário');
      await screen.set({ listLabel: 'Vaga' });
      expect(list(screen).getAttribute('aria-label')).toBe('Vaga');
    });

    test('says when there is no time to choose', async () => {
      const screen = await open({ times: [], locale: 'pt-BR' });
      await screen.press('{ArrowDown}{Enter}');
      expect(list(screen).textContent).toBe('Nenhum horário disponível.');
      await screen.set({ emptyText: 'Agenda cheia' });
      await screen.press('{ArrowDown}');
      expect(list(screen).textContent).toBe('Agenda cheia');
    });

    test('takes the list and the content of the application', async () => {
      const renderTime = (time: string) => `${time.slice(0, 5)}, 2 places`;
      const screen = await open({ times: ['10:30', '22:15'], renderTime });
      // A click on a time inside a label is not also a click on the field.
      const label = document.createElement('label');
      label.append('Slot', screen.root.parentElement!);
      screen.form.append(label);
      await userEvent.click(screen.field);
      expect(texts(screen)).toEqual(['10:30, 2 places', '22:15, 2 places']);
      await userEvent.click(items(screen)[1]);
      await screen.settle();
      expect(screen.field.value).toBe('22:15');
      expect(isOpen(screen)).toBe(false);
      // A new function with the same source draws the list again.
      const places = (count: number) => (time: string) => `${time.slice(0, 5)} (${count})`;
      await screen.set({ renderTime: places(0) });
      await screen.press('{ArrowDown}{Escape}');
      await screen.set({ renderTime: places(3) });
      await screen.press('{ArrowDown}');
      expect(texts(screen)).toEqual(['10:30 (3)', '22:15 (3)']);
    });

    test('follows a list that changes while open', async () => {
      const screen = await open();
      await userEvent.click(screen.field);
      await screen.set({ end: '09:00' });
      expect(texts(screen)).toEqual(['08:00', '08:30', '09:00']);
      await screen.set({ disabled: true });
      expect(isOpen(screen)).toBe(false);
    });

    test('a read-only or disabled field does not open', async () => {
      const screen = await open({ readOnly: true, value: '09:00' });
      await screen.press('{ArrowDown}');
      expect(isOpen(screen)).toBe(false);
      await screen.set({ readOnly: false, disabled: true });
      expect(screen.field.disabled).toBe(true);
    });

    test('cannot be typed or pasted into', async () => {
      const screen = await open();
      await screen.paste('09:00');
      expect(screen.field.value).toBe('');
      screen.field.value = 'soon';
      screen.field.dispatchEvent(new Event('input', { bubbles: true }));
      expect(screen.field.value).toBe('');
      expect(screen.changes).toEqual([]);
    });

    test('takes part in the form: required, reset and clearing', async () => {
      const screen = await open({ required: true, addons: [clearButton()], name: 'at' });
      expect(screen.form.checkValidity()).toBe(false);
      await screen.press('{ArrowDown}{Enter}');
      expect(screen.form.checkValidity()).toBe(true);
      const clear = screen.form.querySelector<HTMLButtonElement>('.lu-date-input__clear')!;
      await userEvent.click(clear);
      await screen.settle();
      expect(screen.field.value).toBe('');
      expect(screen.last()).toMatchObject({ value: null, reason: null });
      await screen.press('{ArrowDown}{Enter}');
      screen.form.reset();
      await expect.poll(() => screen.field.value).toBe('');
    });

    test('works with formats, and reports their failures', async () => {
      const screen = await open({
        valueFormat: aspNetTimeOnly,
        outputFormat: aspNetTimeOnly,
        value: '09:00:00',
      });
      await screen.press('{ArrowDown}{ArrowDown}{Enter}');
      expect(screen.last()?.value).toBe('09:30:00');
      const onError = vi.fn();
      const broken = {
        readTime: () => {
          throw new Error('no');
        },
        writeTime: () => {
          throw new Error('no');
        },
      };
      await screen.set({ onError, outputFormat: broken });
      await screen.press('{ArrowDown}{ArrowDown}{Enter}');
      expect(screen.last()?.reason).toBe('failed');
      await screen.set({ value: '10:00:00' });
      expect(screen.field.validationMessage).not.toBe('');
      await screen.set({ valueFormat: broken, value: '11:00' });
      expect(screen.field.value).toBe('');
      expect(onError).toHaveBeenCalled();
    });

    test('works without any listener', async () => {
      const fail = () => {
        throw new Error('no');
      };
      const outputFormat = jsDateOn('2026-03-08', 'America/New_York');
      const screen = await open({
        onValueChange: undefined,
        outputFormat,
        displayFormat: fail,
        start: '02:00',
        end: '02:30',
      });
      await screen.press('{ArrowDown}{Enter}');
      expect(screen.field.validationMessage).not.toBe('');
      await screen.leave();
      await screen.set({ value: '02:30' });
      expect(screen.field.value).toBe('02:30');
      const valueFormat = { readTime: fail, writeTime: () => '' };
      await screen.set({ valueFormat, value: '03:00' });
      expect(screen.field.value).toBe('');
    });

    test('has another format outside the field, styles and a reference', async () => {
      const fieldRef = vi.fn();
      const screen = await open({
        value: '09:00',
        displayFormat: displayPattern("HH'h'mm"),
        autoFocus: false,
        rootClass: 'mine',
        rootStyle: { marginTop: 4 },
        fieldRef,
      });
      expect(screen.field.value).toBe('09h00');
      expect(screen.root.classList.contains('mine')).toBe(true);
      screen.field.focus();
      screen.field.dispatchEvent(new FocusEvent('focus'));
      await screen.settle();
      expect(screen.field.value).toBe('09:00');
      await screen.set({ rootStyle: { marginTop: 8 } });
      expect(screen.root.style.marginTop).toBe('8px');
      screen.remove();
      expect(fieldRef).toHaveBeenLastCalledWith(null);
    });

    test('focuses the field when asked', async () => {
      const screen = await open({ autoFocus: true });
      await expect.poll(() => document.activeElement).toBe(screen.field);
    });

    test('shows its times in a single wheel', async () => {
      const onOpen = vi.fn();
      const isUnavailable = (time: string) => time === '08:30:00';
      const screen = await open({ picker: wheels(), value: '09:00', isUnavailable, onOpen });
      const box = screen.root.querySelector('dialog')!;
      const trigger = screen.root.querySelector<HTMLButtonElement>('.lu-date-input__button')!;
      expect(trigger.getAttribute('aria-label')).toBe('Time');
      await userEvent.click(screen.field);
      expect(box.open).toBe(true);
      expect(onOpen).toHaveBeenCalled();
      const columns = box.querySelectorAll('[role=listbox]');
      expect(columns.length).toBe(1);
      const chosen = () => box.querySelector('[aria-selected=true]')!.textContent;
      expect(chosen()).toBe('09:00');
      await userEvent.keyboard('{ArrowUp}');
      expect(chosen()).toBe('08:30');
      const confirm = box.querySelector<HTMLButtonElement>('.lu-wheels__confirm')!;
      expect(confirm.disabled).toBe(true);
      await userEvent.keyboard('{ArrowUp}');
      await userEvent.click(confirm);
      await screen.settle();
      expect(screen.field.value).toBe('08:00');
      await screen.press('{Enter}');
      expect(box.open).toBe(true);
    });

    test('opens the wheel on an empty field, and says when it has nothing', async () => {
      const screen = await open({ picker: byDevice(wheels(), timeList(), 'all') });
      const box = screen.root.querySelector('dialog')!;
      await screen.press(' ');
      expect(box.querySelector('[aria-selected=true]')!.textContent).toBe('08:00');
      box.close();
      await screen.set({ times: [] });
      await screen.press('{Enter}');
      expect(box.querySelectorAll('[role=listbox]').length).toBe(0);
      expect(box.textContent).toContain('No times available.');
      expect(box.querySelector<HTMLButtonElement>('.lu-wheels__confirm')!.disabled).toBe(true);
    });

    test('gives a picker of the application the same rules, and reports failures', async () => {
      const update = vi.fn();
      const picker = { type: 'own', attach: () => ({ update, destroy: () => {} }) };
      const displayFormat = () => {
        throw new Error('no');
      };
      const onError = vi.fn();
      const onFocus = vi.fn();
      const screen = await open({ picker, displayFormat, onError, onFocus, value: '09:00' });
      expect(screen.field.value).toBe('09:00');
      expect(onError).toHaveBeenCalled();
      const { check } = update.mock.lastCall![0];
      expect(check('09:00:00')).toBeNull();
      expect(check('09:07:00')).toBe('off-interval');
      screen.field.focus();
      await screen.settle();
      expect(onFocus).toHaveBeenCalled();
    });

    test('follows the region, a list every half hour and values that are refused', async () => {
      const screen = await start({ locale: 'en-US', value: 'soon', step: undefined });
      expect(screen.field.placeholder).toBe('hh:mm a');
      expect(screen.field.value).toBe('');
      await screen.press('{ArrowDown}');
      expect(items(screen)).toHaveLength(48);
      await screen.press('{Enter}');
      expect(screen.field.value).toBe('12:00 AM');
      await screen.press('{Enter}{Enter}');
      expect(screen.changes).toHaveLength(1);
      await screen.set({ value: '00:07' });
      expect(screen.field.value).toBe('12:07 AM');
      expect(screen.field.getAttribute('aria-invalid')).toBe('true');
    });

    test('keeps the typing format when the display format fails without a listener', async () => {
      const displayFormat = () => {
        throw new Error('no');
      };
      const screen = await open({ displayFormat, value: '09:00' });
      expect(screen.field.value).toBe('09:00');
    });

    test('refuses what a picker of the application should not have chosen', async () => {
      let select = (time: string) => void time;
      const picker = {
        type: 'own',
        attach: (parts: { select(time: string): void }) => {
          select = parts.select;
          return { update: () => {}, destroy: () => {} };
        },
      };
      const screen = await open({ picker });
      select('09:07:00');
      await screen.settle();
      expect(screen.field.value).toBe('09:07');
      expect(screen.last()).toMatchObject({ value: null, reason: 'off-interval' });
    });

    test('has no accessibility violations, closed or open', async () => {
      const screen = await open({ inputId: 'at', value: '09:00' });
      const label = document.createElement('label');
      label.htmlFor = 'at';
      label.textContent = 'Slot';
      screen.form.prepend(label);
      expect((await axe.run(screen.form)).violations).toEqual([]);
      await userEvent.click(screen.field);
      expect((await axe.run(screen.form)).violations).toEqual([]);
    });
  },
  'TimeSelect',
);
