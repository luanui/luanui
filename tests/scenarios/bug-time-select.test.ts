import { expect, test } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../src/styles/time-select.css';
import { inEveryTarget, inReact, type Screen } from './run';

const items = (screen: Screen) => [
  ...screen.root.querySelectorAll<HTMLElement>('.lu-time-list__item'),
];
const active = (screen: Screen) =>
  screen.root.querySelector('.lu-time-list__item[data-active]')?.textContent;
const isOpen = (screen: Screen) =>
  screen.root.querySelector('.lu-time-list')!.matches(':popover-open');

inReact(
  'bug time select',
  (start) => {
    test.each([
      ['10', '10:00'],
      ['13', '13:00'],
      ['23', '23:00'],
    ])('typing %s goes to %s in the whole day', async (typed, expected) => {
      const screen = await start({ format: 'HH:mm' });
      await screen.press(typed);
      expect(active(screen)).toBe(expected);
    });

    test('a new renderTime is drawn', async () => {
      let places = 0;
      const render = () => (time: string) => `${time.slice(0, 5)} (${places})`;
      const screen = await start({ format: 'HH:mm', times: ['10:00'], renderTime: render() });
      await screen.press('{ArrowDown}{Escape}');
      places = 3;
      await screen.set({ renderTime: render() });
      await screen.press('{ArrowDown}');
      expect(items(screen)[0].textContent).toBe('10:00 (3)');
    });

    test('choosing inside a wrapping label closes the list', async () => {
      const screen = await start({ format: 'HH:mm', times: ['10:00', '11:00'] });
      const label = document.createElement('label');
      label.append('Slot', screen.root.parentElement!);
      screen.form.append(label);
      await userEvent.click(screen.field);
      await userEvent.click(items(screen)[1]);
      await screen.settle();
      expect(screen.field.value).toBe('11:00');
      expect(isOpen(screen)).toBe(false);
    });
  },
  'TimeSelect',
);

inEveryTarget(
  'bug time select rules',
  (start) => {
    test('a value that becomes unavailable is checked again', async () => {
      const screen = await start({ format: 'HH:mm', value: '09:00', name: 'at' });
      await screen.set({ isUnavailable: (time: string) => time === '09:00:00' });
      expect(screen.field.getAttribute('aria-invalid')).toBe('true');
    });
  },
  'TimeSelect',
);
