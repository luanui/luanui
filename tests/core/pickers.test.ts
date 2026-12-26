import { afterEach, expect, test } from 'vitest';
import type { PickerState } from '../../src/core/picker';
import { calendar, wheels } from '../../src/pickers/index';

const restore: (() => void)[] = [];

afterEach(() => {
  restore.splice(0).forEach((undo) => undo());
  document.body.replaceChildren();
});

/** A browser without the information about weeks. */
function forgetWeeks(): void {
  const prototype = Intl.Locale.prototype;
  for (const name of ['getWeekInfo', 'weekInfo']) {
    const descriptor = Object.getOwnPropertyDescriptor(prototype, name);
    if (!descriptor) continue;
    delete (prototype as unknown as Record<string, unknown>)[name];
    restore.push(() => Object.defineProperty(prototype, name, descriptor));
  }
}

function attach(picker: ReturnType<typeof calendar>, state: Partial<PickerState>) {
  const container = document.createElement('div');
  const field = document.createElement('input');
  container.append(field);
  document.body.append(container);
  const handle = picker.attach({ container, field, select: () => {} });
  const situation = { value: '2026-12-24', check: () => null, ...state } as PickerState;
  handle.update(situation, picker.config);
  restore.push(() => handle.destroy());
  return { container, field, handle };
}

test.each([
  ['en-US', 'Sun'],
  ['en-GB', 'Mon'],
])('without information about weeks, %s starts on %s', (locale, first) => {
  forgetWeeks();
  const { container } = attach(calendar(), { locale });
  container.querySelector<HTMLButtonElement>('.lu-date-input__button')!.click();
  expect(container.querySelector('th')!.textContent).toBe(first);
});

test('a read-only input does not open the picker by the keyboard', () => {
  const { container, field } = attach(calendar(), { readOnly: true });
  field.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', altKey: true }));
  expect(container.querySelector('dialog')!.open).toBe(false);
});

test('a wheel still moving when the picker closes changes nothing', async () => {
  const { container } = attach(wheels(), {});
  container.querySelector<HTMLButtonElement>('.lu-date-input__button')!.click();
  const wheel = container.querySelector<HTMLElement>('.lu-wheels__wheel--y')!;
  const selected = () => wheel.querySelector('[aria-selected="true"]')!.textContent;
  wheel.dispatchEvent(new Event('scroll'));
  container.querySelector('dialog')!.close();
  wheel.scrollTop = 0;
  await new Promise((resolve) => setTimeout(resolve, 200));
  expect(selected()).toBe('2026');
});

function openCalendar(options: Parameters<typeof calendar>[0], value: string) {
  const { container } = attach(calendar(options), { value, locale: 'en-US' });
  container.querySelector<HTMLButtonElement>('.lu-date-input__button')!.click();
  return (from: string, key: string) => {
    container
      .querySelector(from)!
      .dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    return container.querySelector<HTMLElement>('[tabindex="0"][data-date]')!.dataset.date;
  };
}

test('the keyboard stops at the last year there is', () => {
  const press = openCalendar({}, '9999-12-31');
  expect(press('[data-date="9999-12-31"]', 'ArrowRight')).toBe('9999-12-31');
});

test('keys of the days follow the first day of the application, and only on days', () => {
  // 24 December 2026 is a Thursday.
  const press = openCalendar({ firstDay: 3 }, '2026-12-24');
  expect(press('.lu-calendar__month', 'ArrowRight')).toBe('2026-12-24');
  expect(press('[data-date="2026-12-24"]', 'Home')).toBe('2026-12-23');
});

test('keys of the days follow the browser without a locale', () => {
  const { container } = attach(calendar(), {});
  container.querySelector<HTMLButtonElement>('.lu-date-input__button')!.click();
  container
    .querySelector('[data-date="2026-12-24"]')!
    .dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
  const focused = container.querySelector<HTMLElement>('[tabindex="0"][data-date]')!;
  // The tests run in a browser in English of the United States, where weeks start on Sunday.
  expect(focused.dataset.date).toBe('2026-12-20');
});
