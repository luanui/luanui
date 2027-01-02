import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { expect, onTestFinished, test } from 'vitest';
import { DateInput } from '../../output/react/src/index';
import { arrowKeys } from '../../src/addons/index';
import { calendar } from '../../src/pickers/index';
import { inReact } from './run';

// The eight acceptance scenarios of User Story 1, followed by the rest of the entry behavior.
inReact('typing', (open) => {
  test('1. separators are added and the date is delivered', async () => {
    const screen = await open();
    await screen.press('24122026');
    expect(screen.field.value).toBe('24/12/2026');
    expect(screen.last()).toEqual({ value: '2026-12-24', reason: null, text: '24/12/2026' });
  });

  test('2. the cursor stays where a digit was replaced', async () => {
    const screen = await open({ value: '2026-12-24' });
    screen.select(3, 5);
    await screen.press('0');
    expect(screen.field.value).toBe('24/0/2026');
    expect(screen.field.selectionStart).toBe(4);
    await screen.press('5');
    expect(screen.field.value).toBe('24/05/2026');
    expect(screen.field.selectionStart).toBe(5);
    expect(screen.last()?.value).toBe('2026-05-24');
  });

  test('3. a date that does not exist is kept and reported', async () => {
    const screen = await open();
    await screen.press('30/02/2026');
    expect(screen.field.value).toBe('30/02/2026');
    expect(screen.last()).toEqual({ value: null, reason: 'impossible', text: '30/02/2026' });
    expect(screen.root.hasAttribute('data-invalid')).toBe(true);
  });

  test('4. erasing part of a date removes the value', async () => {
    const screen = await open({ value: '2026-12-24' });
    screen.select(10);
    await screen.press('{Backspace}');
    expect(screen.field.value).toBe('24/12/202');
    expect(screen.last()).toEqual({ value: null, reason: 'incomplete', text: '24/12/202' });
    await screen.press('5');
    expect(screen.last()?.value).toBe('2025-12-24');
  });

  test('5. a date after the maximum is kept and reported', async () => {
    const screen = await open({ max: '2026-12-24' });
    await screen.press('25122026');
    expect(screen.field.value).toBe('25/12/2026');
    expect(screen.last()).toEqual({ value: null, reason: 'after-max', text: '25/12/2026' });
  });

  test('6. the international format can be pasted', async () => {
    const screen = await open();
    await screen.paste('2026-12-24');
    expect(screen.field.value).toBe('24/12/2026');
    expect(screen.last()?.value).toBe('2026-12-24');
  });

  test('7. there is no picker', async () => {
    const screen = await open();
    const content = screen.root.innerHTML;
    await screen.press('{ArrowDown}');
    await screen.press('{Enter}');
    expect(screen.root.querySelector('button')).toBeNull();
    expect(screen.root.innerHTML).toBe(content);
  });

  test('8. a two-digit year is incomplete and no century is guessed', async () => {
    const screen = await open();
    await screen.press('24/12/26');
    expect(screen.last()).toEqual({ value: null, reason: 'incomplete', text: '24/12/26' });
    expect(screen.root.hasAttribute('data-invalid')).toBe(false);
    await screen.leave();
    expect(screen.field.value).toBe('24/12/26');
    expect(screen.root.hasAttribute('data-invalid')).toBe(true);
  });

  test('a separator completes a day or month with one digit', async () => {
    const screen = await open();
    await screen.press('1/5/1990');
    expect(screen.field.value).toBe('01/05/1990');
    expect(screen.last()?.value).toBe('1990-05-01');
  });

  test('Backspace and Delete skip the separators', async () => {
    const screen = await open({ value: '2026-12-24' });
    screen.select(3);
    await screen.press('{Backspace}');
    expect(screen.field.value).toBe('2/12/2026');
    expect(screen.field.selectionStart).toBe(1);
    await screen.press('{Delete}');
    expect(screen.field.value).toBe('2/2/2026');
    expect(screen.field.selectionStart).toBe(2);
  });

  test('letters are ignored and send no change', async () => {
    const screen = await open({ value: '2026-12-24' });
    screen.select(4);
    await screen.press('x');
    expect(screen.field.value).toBe('24/12/2026');
    expect(screen.field.selectionStart).toBe(4);
    expect(screen.changes).toEqual([]);
  });

  test('clearing gives an empty value without a reason', async () => {
    const screen = await open({ value: '2026-12-24' });
    screen.select(0, 10);
    await screen.press('{Delete}');
    expect(screen.field.value).toBe('');
    expect(screen.changes).toEqual([{ value: null, reason: null, text: '' }]);
  });

  test('a two-digit year never turns the date chosen into another one', async () => {
    const resolveYear = (year: number) => (year < 30 ? 2000 : 1900) + year;
    const screen = await open({
      format: 'dd/MM/yy',
      resolveYear,
      value: '1930-06-15',
      picker: calendar(),
      addons: [arrowKeys()],
    });
    screen.select(0);
    await screen.press('{ArrowUp}');
    expect(screen.field.value).toBe('16/06/30');
    await screen.press('{Alt>}{ArrowDown}{/Alt}');
    // The calendar offers only the years that two digits can hold.
    const years = [...document.querySelector<HTMLSelectElement>('.lu-calendar__year')!.options];
    expect([years[0].value, years.at(-1)!.value]).toEqual(['1930', '2029']);
    document.querySelector<HTMLDialogElement>('dialog')!.close();
    await screen.settle();
    screen.select(0, 8);
    await screen.paste('1929-06-14');
    expect(screen.last()).toMatchObject({ value: null, reason: 'incomplete' });
    await screen.set({ value: '2029-12-31', min: '2000-01-01', max: '2040-01-01' });
    await screen.press('{Alt>}{ArrowDown}{/Alt}{ArrowRight}');
    const next = document.querySelector('[data-date="2030-01-01"]')!;
    expect(next.getAttribute('aria-disabled')).toBe('true');
  });

  test('two-digit years follow the rule of the application', async () => {
    const resolveYear = (year: number) => (year > 26 ? 1900 : 2000) + year;
    const screen = await open({ format: 'dd/MM/yy', resolveYear });
    await screen.press('100590');
    expect(screen.last()?.value).toBe('1990-05-10');
  });
});

// A key pressed right after the application gives a value, before React has run all it does then.
test('what is typed as React draws a new value is not overwritten by the old text', async () => {
  const container = document.body.appendChild(document.createElement('div'));
  const root = createRoot(container);
  onTestFinished(() => {
    root.unmount();
    container.remove();
  });
  const draw = (value: string, placeholder: string) =>
    root.render(createElement(DateInput, { format: 'dd/MM/yyyy', value, placeholder }));
  const later = () => new Promise((resolve) => setTimeout(resolve, 50));
  flushSync(() => draw('2026-01-01', 'first'));
  await later();
  const field = container.querySelector('input')!;
  // Heard in the microtask after React changes the page, which comes before its next task.
  new MutationObserver((_, observer) => {
    observer.disconnect();
    field.focus();
    field.value = '0';
    field.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
  }).observe(field, { attributeFilter: ['placeholder'] });
  draw('2026-12-24', 'next');
  await later();
  expect(field.value).toBe('0');
});
