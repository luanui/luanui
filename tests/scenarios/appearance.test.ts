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
