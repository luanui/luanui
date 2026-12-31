import { expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { arrowKeys } from '../../src/addons';
import { displayPattern } from '../../src/formats';
import { byDevice, calendar, dayShortcuts, wheels } from '../../src/pickers';
import { inEveryTarget, inReact } from './run';

const century = (two: number) => (two < 30 ? 2000 + two : 1900 + two);
const day = (date: string) =>
  document.querySelector<HTMLButtonElement>(`.lu-calendar__day[data-date="${date}"]`)!;

inReact('bugs', (open) => {
  test('arrowKeys works with a two-digit year', async () => {
    const errors: string[] = [];
    const listen = (event: ErrorEvent) => {
      errors.push(event.message);
      event.preventDefault();
    };
    window.addEventListener('error', listen);
    const screen = await open({
      format: 'dd/MM/yy',
      resolveYear: century,
      value: '2026-03-10',
      addons: [arrowKeys()],
    });
    screen.select(0);
    await screen.press('{ArrowUp}');
    window.removeEventListener('error', listen);
    expect(errors).toEqual([]);
    expect(screen.field.value).toBe('11/03/26');
  });

  test('a day chosen in the calendar is the day delivered, with a two-digit year', async () => {
    const screen = await open({
      format: 'dd/MM/yy',
      resolveYear: century,
      value: '1930-06-15',
      picker: calendar(),
    });
    await screen.press('{Alt>}{ArrowDown}{/Alt}');
    // 1929 is outside of the window of the rule, but the calendar offers it.
    const year = document.querySelector<HTMLSelectElement>('.lu-calendar__year')!;
    year.value = '1929';
    year.dispatchEvent(new Event('change'));
    day('1929-06-14').click();
    await screen.settle();
    // Either refused, or delivered as chosen. Never another date.
    expect([null, '1929-06-14']).toContain(screen.last()!.value);
  });

  test('a function of unavailable dates that arrives later is applied', async () => {
    const screen = await open({});
    await screen.press('25122026');
    await screen.set({ isUnavailable: (date: string) => date === '2026-12-25' });
    expect(screen.field.validity.valid).toBe(false);
  });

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

  test('byDevice can be called where there is no window, as on a server', () => {
    vi.stubGlobal('matchMedia', undefined);
    try {
      expect(() => byDevice(wheels(), calendar())).not.toThrow();
    } finally {
      vi.unstubAllGlobals();
    }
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
