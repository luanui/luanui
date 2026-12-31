import { expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { displayPattern } from '../../src/formats';
import { calendar, dayShortcuts } from '../../src/pickers';
import { inEveryTarget, inReact } from './run';

inReact('bugs', (open) => {
  test('a function of unavailable dates that fails is reported', async () => {
    const onError = vi.fn();
    const listen = (event: ErrorEvent) => event.preventDefault();
    window.addEventListener('error', listen);
    const screen = await open({
      name: 'date',
      onError,
      isUnavailable: (date: string) => {
        if (date === '2026-12-25') throw new Error('holidays not loaded');
        return false;
      },
    });
    await screen.press('24122026');
    screen.select(0, 10);
    await screen.press('25122026');
    window.removeEventListener('error', listen);
    expect(screen.field.value).toBe('25/12/2026');
    expect(onError).toHaveBeenCalled();
  });

  test('a render of the application keeps the focus in the open calendar', async () => {
    const screen = await open({ picker: calendar(), value: '2026-12-24' });
    await screen.press('{Alt>}{ArrowDown}{/Alt}');
    const month = document.querySelector<HTMLSelectElement>('.lu-calendar__month')!;
    month.focus();
    // What `picker={calendar()}` of the doc does on each render of the parent.
    await screen.set({ picker: calendar() });
    expect(month.isConnected).toBe(true);
    expect(document.activeElement).toBe(month);
  });

  test('choosing in the calendar the date just typed finishes the change', async () => {
    const onChange = vi.fn();
    const screen = await open({ picker: calendar(), onChange });
    await screen.press('24122026');
    await screen.press('{Alt>}{ArrowDown}{/Alt}');
    await userEvent.keyboard('{Enter}');
    await screen.settle();
    expect(document.querySelector('.lu-picker[open]')).toBeNull();
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  test('shortcuts to days before today are named properly', async () => {
    const screen = await open({ picker: calendar({ renderFooter: dayShortcuts([-7, 1]) }) });
    await screen.press('{Alt>}{ArrowDown}{/Alt}');
    const texts = [...document.querySelectorAll('.lu-calendar__shortcut')].map(
      (item) => item.textContent,
    );
    expect(texts).not.toContain('+-7 days');
    expect(texts).not.toContain('+1 days');
  });
});

inEveryTarget('reset with a display format', (open) => {
  test('a reset keeps the display format while the field is not focused', async () => {
    const screen = await open({
      value: '2026-12-24',
      displayFormat: displayPattern('d MMMM yyyy'),
    });
    const before = screen.field.value;
    screen.form.reset();
    await screen.settle();
    await screen.settle();
    expect(screen.field.value).toBe(before);
  });
});
