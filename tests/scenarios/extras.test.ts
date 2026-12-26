import { expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { arrowKeys, clearButton } from '../../src/addons/index';
import { calendar, dayShortcuts } from '../../src/pickers/index';
import { inEveryTarget, type Screen } from './run';

const find = <Type extends HTMLElement>(screen: Screen, selector: string) =>
  screen.root.querySelector<Type>(selector)!;
const clear = (screen: Screen) => find<HTMLButtonElement>(screen, '.lu-date-input__clear');
const iso = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return new Intl.DateTimeFormat('sv-SE').format(date);
};

inEveryTarget('focus', (open) => {
  test('the application receives the field, and loses it when the input is removed', async () => {
    const fieldRef = vi.fn();
    const screen = await open({ fieldRef });
    expect(fieldRef).toHaveBeenLastCalledWith(screen.field);
    screen.remove();
    expect(fieldRef).toHaveBeenLastCalledWith(null);
  });

  test('can have the focus from the start', async () => {
    const onFocus = vi.fn();
    const screen = await open({ autoFocus: true, onFocus });
    expect(document.activeElement).toBe(screen.field);
    expect(onFocus).toHaveBeenCalledTimes(1);
  });
});

inEveryTarget('clear button', (open) => {
  test('appears when there is text and empties the input', async () => {
    const onChange = vi.fn();
    const screen = await open({ addons: [clearButton()], onChange, name: 'birth' });
    expect(clear(screen).hidden).toBe(true);
    await screen.press('24');
    expect(clear(screen).hidden).toBe(false);
    await userEvent.click(clear(screen));
    await screen.settle();
    expect(screen.field.value).toBe('');
    expect(clear(screen).hidden).toBe(true);
    expect(screen.last()).toEqual({ value: null, reason: null, text: '' });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(screen.field);
  });

  test('is not offered when the input cannot change, and goes away with the option', async () => {
    const screen = await open({ addons: [clearButton({ label: 'Limpar' })], value: '2026-12-24' });
    expect(clear(screen).hidden).toBe(false);
    expect(clear(screen).getAttribute('aria-label')).toBe('Limpar');
    await screen.set({ readOnly: true });
    expect(clear(screen).hidden).toBe(true);
    await screen.set({ readOnly: false, disabled: true });
    expect(clear(screen).hidden).toBe(true);
    await screen.set({ disabled: false, addons: [] });
    expect(clear(screen)).toBeNull();
    await screen.set({ addons: [clearButton()] });
    expect(clear(screen).hidden).toBe(false);
  });
});

inEveryTarget('arrow keys', (open) => {
  const options = { addons: [arrowKeys()], value: '2026-01-31' };

  test.each([
    [0, '{ArrowUp}', '01/02/2026'],
    [0, '{ArrowDown}', '30/01/2026'],
    [4, '{ArrowUp}', '28/02/2026'],
    [8, '{ArrowDown}', '31/01/2025'],
    [10, '{ArrowDown}', '31/01/2025'],
  ])('with the cursor at %i, %s gives %s', async (caret, key, text) => {
    const screen = await open(options);
    screen.select(caret);
    await screen.press(key);
    expect(screen.field.value).toBe(text);
    expect(screen.field.selectionStart).toBe(caret);
  });

  test('stop at the limits and start on today when empty', async () => {
    const screen = await open({ ...options, max: '2026-01-31' });
    screen.select(0);
    await screen.press('{ArrowUp}');
    expect(screen.field.value).toBe('31/01/2026');
    await screen.set({ value: null, max: undefined });
    await screen.press('{ArrowUp}');
    expect(screen.last()?.value).toBe(iso(0));
  });

  test('leave other keys, unfinished text and read-only inputs alone', async () => {
    const screen = await open({ addons: [arrowKeys()] });
    await screen.press('24{ArrowUp}{ArrowLeft}{Alt>}{ArrowDown}{/Alt}');
    expect(screen.field.value).toBe('24');
    await screen.set({ value: '2026-01-31', readOnly: true });
    await screen.press('{ArrowUp}');
    expect(screen.field.value).toBe('31/01/2026');
  });
});

inEveryTarget('shortcuts', (open) => {
  async function openCalendar(screen: Screen) {
    find(screen, '.lu-date-input__button').click();
    await screen.settle();
  }

  test('shortcuts choose a number of days from today', async () => {
    const picker = calendar({ renderFooter: dayShortcuts([0, 7, 30]) });
    const screen = await open({ picker, max: iso(10) });
    await openCalendar(screen);
    const buttons = [...screen.root.querySelectorAll<HTMLButtonElement>('.lu-calendar__shortcut')];
    expect(buttons.map((button) => button.textContent)).toEqual(['Today', '+7 days', '+30 days']);
    expect(buttons[2].disabled).toBe(true);
    buttons[1].click();
    await screen.settle();
    expect(screen.last()?.value).toBe(iso(7));
  });
});

inEveryTarget('a failing output', (open) => {
  test('of a value of the application is reported', async () => {
    const onError = vi.fn();
    const outputFormat = {
      read: () => null,
      write: () => {
        throw new Error('no');
      },
    };
    const screen = await open({ outputFormat, onError, value: '2026-12-24' });
    expect(onError).toHaveBeenCalled();
    expect(screen.field.validationMessage).toBe('This date could not be processed.');
  });
});

inEveryTarget('failures nobody listens to', (open) => {
  const fail = () => {
    throw new Error('no');
  };

  test('are still shown by the input', async () => {
    const outputFormat = { read: fail, write: fail };
    const screen = await open({ outputFormat });
    await screen.press('24122026');
    expect(screen.field.validationMessage).toBe('This date could not be processed.');
    await screen.set({ value: '2026-01-01' });
    expect(screen.field.validationMessage).toBe('This date could not be processed.');
    await screen.set({ valueFormat: outputFormat, value: '2026-02-01' });
    expect(screen.field.value).toBe('');
  });

  test('of the display format leave the typing format', async () => {
    const screen = await open({ displayFormat: fail, value: '2026-12-24' });
    expect(screen.field.value).toBe('24/12/2026');
  });
});
