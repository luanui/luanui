import { clearButton } from '../../src/addons/index';
import { expect, test, vi } from 'vitest';
import { parseFormat, regionalFormat } from '../../src/core/format';
import { displayPattern } from '../../src/formats';
import { inEveryTarget } from './run';
import '@angular/compiler';
import { createElement, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { userEvent } from 'vitest/browser';
import * as library from '../../output/react/src/index';
import '../../output/webcomponent/src/index';
import { settle as frames } from './entry-run';
import '../../src/styles/theme.css';
import '../../src/styles/date-input.css';
import '../../src/styles/picker.css';
import '../../src/styles/calendar.css';

inEveryTarget('value', (open) => {
  test('the initial value is shown and sends no change', async () => {
    const screen = await open({ value: '1990-05-10' });
    expect(screen.field.value).toBe('10/05/1990');
    expect(screen.changes).toEqual([]);
  });

  test('a new value from the application is shown and sends no change', async () => {
    const screen = await open({ value: '1990-05-10' });
    await screen.set({ value: '2000-02-29' });
    expect(screen.field.value).toBe('29/02/2000');
    await screen.set({ value: null });
    expect(screen.field.value).toBe('');
    await screen.set({ value: '2000-02-29' });
    expect(screen.field.value).toBe('29/02/2000');
    expect(screen.changes).toEqual([]);
  });

  test('a new value from the application replaces what is being typed', async () => {
    const screen = await open();
    await screen.press('24/1');
    await screen.set({ value: '1990-05-10' });
    expect(screen.field.value).toBe('10/05/1990');
    expect(screen.root.hasAttribute('data-invalid')).toBe(false);
  });

  test('incomplete text is kept when the application gives the empty value back', async () => {
    const screen = await open({ value: '2026-12-24' });
    screen.select(10);
    await screen.press('{Backspace}{Backspace}');
    expect(screen.field.value).toBe('24/12/20');
    await screen.set({ placeholder: 'Birth date' });
    expect(screen.field.value).toBe('24/12/20');
  });

  test('each edit sends one change', async () => {
    const screen = await open();
    await screen.press('241');
    expect(screen.changes.map((change) => change.text)).toEqual(['2', '24', '24/1']);
  });

  test('a value that is not a calendar date is reported and never shown', async () => {
    const screen = await open({ value: '2026-12-24T00:00:00Z' });
    expect(screen.field.value).toBe('');
    expect(screen.root.hasAttribute('data-invalid')).toBe(true);
    expect(screen.field.validationMessage).not.toBe('');
    await screen.press('10051990');
    expect(screen.last()?.value).toBe('1990-05-10');
    expect(screen.root.hasAttribute('data-invalid')).toBe(false);
  });

  test('changing the format keeps the date', async () => {
    const screen = await open({ value: '2026-12-24' });
    await screen.set({ format: 'yyyy-MM-dd' });
    expect(screen.field.value).toBe('2026-12-24');
    expect(screen.field.placeholder).toBe('yyyy-MM-dd');
    expect(screen.changes).toEqual([]);
  });

  test('changing a limit checks the date again without changing it', async () => {
    const screen = await open({ value: '2026-12-24' });
    await screen.set({ max: '2026-01-01' });
    expect(screen.field.value).toBe('24/12/2026');
    expect(screen.root.hasAttribute('data-invalid')).toBe(true);
    await screen.set({ max: undefined });
    expect(screen.root.hasAttribute('data-invalid')).toBe(false);
  });

  test('the application can refuse dates', async () => {
    const screen = await open({ isUnavailable: (date) => date === '2026-12-25' });
    await screen.press('25122026');
    expect(screen.last()?.reason).toBe('unavailable');
  });

  test('without a format, the region of the device is followed', async () => {
    const screen = await open({ format: undefined, value: '2026-12-24' });
    const pattern = regionalFormat();
    expect(parseFormat(pattern)).toHaveLength(3);
    expect(screen.field.placeholder).toBe(pattern);
    expect(screen.field.value).toHaveLength(pattern.length);
  });

  test('entering and leaving are reported and change nothing', async () => {
    const onFocus = vi.fn();
    const onBlur = vi.fn();
    const screen = await open({ value: '2026-12-24', onFocus, onBlur });
    screen.select(0);
    await screen.leave();
    expect(onFocus).toHaveBeenCalledTimes(1);
    expect(onBlur).toHaveBeenCalledTimes(1);
    expect(onFocus.mock.calls[0][0]).toBeInstanceOf(FocusEvent);
    expect(onBlur.mock.calls[0][0]).toBeInstanceOf(FocusEvent);
    expect(screen.changes).toEqual([]);
  });

  test('entering and leaving work without listeners', async () => {
    const screen = await open({ onValueChange: undefined });
    await screen.press('24');
    await screen.leave();
    expect(screen.field.value).toBe('24');
  });
});

inEveryTarget('limits that change', (open) => {
  test('a typed date refused by a limit is checked again', async () => {
    const finished: unknown[] = [];
    const screen = await open({
      min: '2027-01-01',
      onChange: (change) => void finished.push(change.value),
    });
    await screen.press('24122026');
    await screen.leave();
    await screen.set({ min: '2027-06-01' });
    expect(screen.field.getAttribute('aria-invalid')).toBe('true');
    await screen.set({ min: '2026-01-01' });
    expect(screen.field.hasAttribute('aria-invalid')).toBe(false);
    expect(screen.last()?.value).toBe('2026-12-24');
    expect(finished.at(-1)).toBe('2026-12-24');
  });
});

for (const [component, value] of [
  ['DateInput', '2026-12-24'],
  ['DateTimeInput', '2026-12-24T17:30:00Z'],
] as const) {
  inEveryTarget(
    `the extras of a ${component} that starts with a value`,
    (open) => {
      test('are there from the start', async () => {
        const screen = await open({ value, addons: [clearButton()] });
        const clear = screen.root.querySelector<HTMLElement>('.lu-date-input__clear')!;
        expect(clear.hidden).toBe(false);
      });
    },
    component,
  );
}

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

test('a value written back late does not replace what was typed since', async () => {
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const answers: (() => void)[] = [];
  function App() {
    const [value, setValue] = useState<string | null>(null);
    return createElement(library.DateInput as (props: object) => never, {
      format: 'dd/MM/yyyy',
      value,
      onValueChange: (change: { value: string | null }) =>
        answers.push(() => setValue(change.value)),
    });
  }
  root.render(createElement(App));
  await frames();
  const field = host.querySelector('input')!;
  field.focus();
  await userEvent.keyboard('24122026{Backspace}');
  await frames();
  expect(field.value).toBe('24/12/202');
  // The answers up to the complete date arrive. The one of the erased digit is still on the way.
  for (const give of answers.splice(0, answers.length - 1)) {
    give();
    await frames();
  }
  const shown = field.value;
  root.unmount();
  host.remove();
  expect(shown).toBe('24/12/202');
});

test('after a while, a date it had delivered is what the application wants', async () => {
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const give = async (value: string | null) => {
    root.render(
      createElement(library.DateInput as (props: object) => never, { format: 'dd/MM/yyyy', value }),
    );
    await frames();
  };
  await give(null);
  const field = host.querySelector('input')!;
  field.focus();
  await userEvent.keyboard('24122026{Backspace}5');
  await frames();
  const now = Date.now();
  vi.spyOn(Date, 'now').mockReturnValue(now + 11_000);
  await give('2026-12-24');
  const taken = field.value;
  field.focus();
  field.setSelectionRange(10, 10);
  await userEvent.keyboard('{Backspace}7');
  vi.mocked(Date.now).mockReturnValue(now + 22_000);
  await give(null);
  const kept = field.value;
  root.unmount();
  host.remove();
  vi.restoreAllMocks();
  expect([taken, kept]).toEqual(['24/12/2026', '24/12/2027']);
});

test('after a while, a Web Component takes a date it had delivered', async () => {
  // With a listener, the element notes what it tells.
  const element = Object.assign(document.createElement('lu-date-input'), {
    format: 'dd/MM/yyyy',
    onValueChange: () => {},
  }) as HTMLElement & { value?: string };
  document.body.append(element);
  await frames();
  const field = element.querySelector('input')!;
  field.focus();
  await userEvent.keyboard('24122026{Backspace}5');
  await frames();
  const now = Date.now();
  vi.spyOn(Date, 'now').mockReturnValue(now + 11_000);
  element.value = '2026-12-24';
  await frames();
  const taken = field.value;
  element.remove();
  vi.restoreAllMocks();
  expect(taken).toBe('24/12/2026');
});
