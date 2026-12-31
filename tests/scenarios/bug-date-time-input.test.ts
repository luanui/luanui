import { expect, test } from 'vitest';
import { userEvent } from 'vitest/browser';
import { arrowKeys } from '../../src/addons/index';
import { calendar } from '../../src/pickers/index';
import { inReact, type Screen } from './run';

const options = { format: 'dd/MM/yyyy HH:mm', displayZone: 'America/New_York' };

inReact(
  'bug hunt',
  (start) => {
    const open = (more: Record<string, unknown> = {}) => start({ ...options, ...more });
    const find = <Type extends HTMLElement>(screen: Screen, selector: string) =>
      screen.root.querySelector<Type>(selector)!;
    const click = async (screen: Screen, selector: string) => {
      find(screen, selector).click();
      await screen.settle();
    };

    test('arrows pass over the skipped hour', async () => {
      const screen = await open({ value: '2027-03-14T06:30:00Z', addons: [arrowKeys()] });
      expect(screen.field.value).toBe('14/03/2027 01:30');
      screen.select(12);
      await userEvent.keyboard('{ArrowUp}');
      await screen.settle();
      expect(screen.field.value).toBe('14/03/2027 03:30');
    });

    test('a minute arrow in the second of a repeated hour stays in it', async () => {
      const screen = await open({ value: '2026-11-01T06:30:00Z', addons: [arrowKeys()] });
      screen.select(15);
      await userEvent.keyboard('{ArrowUp}');
      await screen.settle();
      expect((screen.last() as { value: string }).value).toBe('2026-11-01T06:31:00Z');
    });

    test('the time field empties when the application clears the value', async () => {
      const screen = await open({ value: '2026-12-24T15:00:00Z', picker: calendar() });
      await click(screen, '.lu-date-input__button');
      await screen.set({ value: null });
      expect(find<HTMLInputElement>(screen, '.lu-time__field').value).toBe('');
    });
  },
  'DateTimeInput',
);
