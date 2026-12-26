import axe from 'axe-core';
import { expect, test } from 'vitest';
import '../../src/styles/theme.css';
import '../../src/styles/date-input.css';
import '../../src/styles/picker.css';
import '../../src/styles/calendar.css';
import '../../src/styles/wheels.css';
import { calendar, wheels } from '../../src/pickers/index';
import { inEveryTarget } from './run';

const contrast = async (element: Element) =>
  (await axe.run(element, { runOnly: ['wcag2aa', 'wcag22aa'] })).violations.map((item) => item.id);

inEveryTarget('appearance', (open) => {
  test.each(['light', 'dark'])('the %s theme has enough contrast', async (theme) => {
    const screen = await open({ value: '2026-12-24', picker: calendar() });
    screen.form.setAttribute('data-lu-theme', theme);
    screen.form.style.background = 'var(--lu-color-surface)';
    screen.field.setAttribute('aria-label', 'Date');
    expect(await contrast(screen.form)).toEqual([]);
    screen.root.querySelector<HTMLElement>('.lu-date-input__button')!.click();
    await screen.settle();
    expect(await contrast(screen.root.querySelector('dialog')!)).toEqual([]);
  });

  test('sizes grow and settings change one instance', async () => {
    const screen = await open({ size: 'small' });
    const small = screen.field.getBoundingClientRect().height;
    await screen.set({ size: 'large' });
    expect(screen.field.getBoundingClientRect().height).toBeGreaterThan(small);
    screen.root.style.setProperty('--lu-date-input-background', 'rgb(1, 2, 3)');
    screen.field.style.transition = 'none';
    expect(getComputedStyle(screen.field).backgroundColor).toBe('rgb(1, 2, 3)');
  });

  test('the button of the picker is inside the field', async () => {
    const screen = await open({ picker: calendar() });
    const field = screen.field.getBoundingClientRect();
    const button = screen.root.querySelector('.lu-date-input__button')!.getBoundingClientRect();
    expect(button.left).toBeGreaterThan(field.left);
    expect(button.right).toBeLessThanOrEqual(field.right);
    expect(button.width).toBeGreaterThanOrEqual(24);
  });

  test('the calendar stays inside the window and the wheels at its bottom', async () => {
    const screen = await open({ picker: calendar() });
    screen.form.style.cssText = 'position: fixed; right: 0; bottom: 0';
    screen.root.querySelector<HTMLElement>('.lu-date-input__button')!.click();
    await screen.settle();
    const box = screen.root.querySelector('dialog')!.getBoundingClientRect();
    expect(box.right).toBeLessThanOrEqual(innerWidth);
    expect(box.bottom).toBeLessThanOrEqual(innerHeight);
    expect(box.top).toBeGreaterThanOrEqual(0);
    screen.root.querySelector('dialog')!.close();
    await screen.set({ picker: wheels() });
    screen.root.querySelector<HTMLElement>('.lu-date-input__button')!.click();
    await screen.settle();
    const sheet = screen.root.querySelector('dialog')!.getBoundingClientRect();
    expect(Math.round(sheet.bottom)).toBe(innerHeight);
  });

  test('the theme changes in one place or one area, and application styles win', async () => {
    const screen = await open();
    const rules = document.head.appendChild(document.createElement('style'));
    const color = () => getComputedStyle(screen.field).backgroundColor;
    screen.field.style.transition = 'none';

    rules.textContent = ':root { --lu-color-surface: rgb(1, 2, 3) }';
    expect(color()).toBe('rgb(1, 2, 3)');
    rules.textContent += 'form { --lu-color-surface: rgb(4, 5, 6) }';
    expect(color()).toBe('rgb(4, 5, 6)');
    // A plain class is enough, because the library keeps its own rules in a layer.
    rules.textContent += '.lu-date-input__field { background-color: rgb(7, 8, 9) }';
    expect(color()).toBe('rgb(7, 8, 9)');
    rules.remove();
  });
});

inEveryTarget('moving wheels', (open) => {
  const pause = (time: number) => new Promise((resolve) => setTimeout(resolve, time));

  async function wheelsOn(options: Record<string, unknown> = {}) {
    const screen = await open({ value: '2026-06-15', picker: wheels(), ...options });
    const find = (selector: string) => screen.root.querySelector<HTMLElement>(selector)!;
    find('.lu-date-input__button').click();
    await screen.settle();
    await pause(300);
    return {
      screen,
      find,
      turn(part: string, rows: number) {
        find(`.lu-wheels__wheel--${part}`).scrollTop += rows * 44;
      },
      chosen: (part: string) =>
        find(`.lu-wheels__wheel--${part} [aria-selected="true"]`).textContent,
    };
  }

  test('a wheel still moving is not pulled back when another one stops', async () => {
    const { turn, chosen } = await wheelsOn();
    turn('d', -2);
    await pause(80);
    turn('y', 2);
    await pause(400);
    expect(chosen('d')).toBe('13');
    expect(chosen('y')).toBe('2028');
  });

  test('confirming takes what the wheels show, even before they stop', async () => {
    const { screen, find, turn } = await wheelsOn();
    turn('d', 2);
    await pause(40);
    find('.lu-wheels__confirm').click();
    await screen.settle();
    expect(screen.last()?.value).toBe('2026-06-17');
  });

  test('a wheel stopped on a refused date is not confirmed', async () => {
    const { screen, find, turn } = await wheelsOn({ min: '2026-06-15' });
    turn('d', -2);
    await pause(40);
    find('.lu-wheels__confirm').click();
    await screen.settle();
    expect(screen.changes).toEqual([]);
    expect(screen.root.querySelector('dialog')!.open).toBe(true);
  });
});

inEveryTarget(
  'a date with time on a narrow screen',
  (open) => {
    const narrow = async (options: Record<string, unknown>) => {
      const screen = await open({ value: '2026-12-10T12:15:00Z', locale: 'pt-BR', ...options });
      screen.form.style.width = '300px';
      return screen;
    };
    const box = (screen: { root: HTMLElement }, selector: string) =>
      screen.root.querySelector(selector)!.getBoundingClientRect();

    test('the name of the zone goes below, and the button stays in the field', async () => {
      const screen = await narrow({ showZone: true, picker: calendar(), displayZone: 'UTC' });
      const field = screen.field.getBoundingClientRect();
      const button = box(screen, '.lu-date-input__button');
      expect(button.right).toBeLessThanOrEqual(field.right);
      expect(button.top).toBeLessThan(field.bottom);
      expect(box(screen, '.lu-date-input__zone').top).toBeGreaterThanOrEqual(field.bottom);
    });

    test.each(['pt-BR', 'en-US', 'es-ES'])('no wheel cuts its text in %s', async (locale) => {
      const screen = await narrow({ locale, picker: wheels() });
      screen.root.querySelector<HTMLElement>('.lu-date-input__button')!.click();
      await screen.settle();
      const dialog = screen.root.querySelector('dialog')!;
      dialog.style.width = '320px';
      for (const item of dialog.querySelectorAll<HTMLElement>('.lu-wheels__item')) {
        expect(item.scrollWidth, item.textContent!).toBeLessThanOrEqual(item.clientWidth);
      }
    });
  },
  'DateTimeInput',
);

inEveryTarget(
  'a calendar with time on a short screen',
  (open) => {
    test('keeps the time and its button in sight', async () => {
      const screen = await open({ value: '2026-12-10T12:15:00Z', picker: calendar() });
      screen.root.querySelector<HTMLElement>('.lu-date-input__button')!.click();
      await screen.settle();
      const dialog = screen.root.querySelector('dialog')!;
      dialog.style.maxHeight = '300px';
      const shown = dialog.getBoundingClientRect();
      for (const selector of ['.lu-time__field', '.lu-time__confirm']) {
        const box = dialog.querySelector(selector)!.getBoundingClientRect();
        expect(box.bottom, selector).toBeLessThanOrEqual(shown.bottom);
      }
    });
  },
  'DateTimeInput',
);

inEveryTarget('large text on a narrow screen', (open) => {
  test('the input does not grow past a grid that holds it', async () => {
    const screen = await open({});
    const root = screen.field.parentElement!;
    root.parentElement!.style.cssText = 'display: grid; width: 200px';
    root.style.fontSize = '24px';
    expect(root.getBoundingClientRect().width).toBeLessThanOrEqual(200);
  });
});
