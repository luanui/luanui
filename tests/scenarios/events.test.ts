import { expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { calendar, wheels } from '../../src/pickers/index';
import { inEveryTarget, type Screen } from './run';

const spies = () => ({
  onChange: vi.fn(),
  onFocus: vi.fn(),
  onBlur: vi.fn(),
  onOpen: vi.fn(),
  onClose: vi.fn(),
});

function outside(): HTMLButtonElement {
  const button = document.createElement('button');
  document.body.append(button);
  return button;
}

async function click(screen: Screen, selector: string) {
  await userEvent.click(screen.root.querySelector(selector)!);
  await screen.settle();
}

inEveryTarget('events', (open) => {
  test('onChange is sent once, when the user finishes', async () => {
    const events = spies();
    const screen = await open(events);
    await screen.press('24122026');
    expect(events.onChange).not.toHaveBeenCalled();
    await screen.leave();
    expect(events.onChange.mock.calls).toEqual([
      [{ value: '2026-12-24', reason: null, text: '24/12/2026' }],
    ]);
    screen.select(0);
    await screen.leave();
    expect(events.onChange).toHaveBeenCalledTimes(1);
  });

  test('Enter also finishes, and a value of the application is not a change', async () => {
    const events = spies();
    const screen = await open(events);
    await screen.press('24{Enter}');
    expect(events.onChange).toHaveBeenLastCalledWith({
      value: null,
      reason: 'incomplete',
      text: '24',
    });
    await screen.press('1');
    await screen.set({ value: '2026-01-01' });
    await screen.leave();
    expect(events.onChange).toHaveBeenCalledTimes(1);
  });

  test('using the calendar is not leaving the input', async () => {
    const events = spies();
    const screen = await open({ ...events, picker: calendar(), value: '2026-12-24' });
    screen.select(0);
    await screen.settle();
    await click(screen, '.lu-date-input__button');
    expect(events.onOpen).toHaveBeenCalledTimes(1);
    await click(screen, '[data-date="2026-12-10"]');
    expect(events.onClose).toHaveBeenCalledTimes(1);
    expect(events.onChange).toHaveBeenCalledTimes(1);
    expect(events.onChange.mock.calls[0][0].value).toBe('2026-12-10');
    expect(events.onFocus).toHaveBeenCalledTimes(1);
    expect(events.onBlur).not.toHaveBeenCalled();
    await screen.leave();
    expect(events.onBlur).toHaveBeenCalledTimes(1);
    expect(events.onChange).toHaveBeenCalledTimes(1);
  });

  test('leaving from the button of the calendar is leaving the input', async () => {
    const events = spies();
    const screen = await open({ ...events, picker: calendar() });
    const next = outside();
    screen.select(0);
    screen.root.querySelector<HTMLElement>('.lu-date-input__button')!.focus();
    await screen.settle();
    expect(events.onBlur).not.toHaveBeenCalled();
    next.focus();
    await screen.settle();
    expect(events.onBlur).toHaveBeenCalledTimes(1);
    screen.select(0);
    await screen.settle();
    expect(events.onFocus).toHaveBeenCalledTimes(2);
  });
});

inEveryTarget('a field removed with its picker open', (start) => {
  test('says once that it closed', async () => {
    for (const picker of [calendar(), wheels()]) {
      let closed = 0;
      const screen = await start({ picker, onClose: () => closed++ });
      await click(screen, '.lu-date-input__button');
      screen.remove();
      await new Promise((resolve) => setTimeout(resolve, 50));
      await screen.settle();
      expect(closed).toBe(1);
      screen.form.remove();
    }
  });
});
