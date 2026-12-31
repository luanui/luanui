import { expect, test } from 'vitest';
import { userEvent } from 'vitest/browser';
import { arrowKeys } from '../../src/addons/index';
import { calendar, timeSlots, wheels } from '../../src/pickers/index';
import { inEveryTarget, inReact, type Screen } from './run';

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

    test('a day whose clock skips the time kept: calendar', async () => {
      // 14 March 2027: New York skips 02:00 to 02:59.
      const screen = await open({ value: '2027-03-10T07:30:00Z', picker: calendar() });
      await click(screen, '.lu-date-input__button');
      await click(screen, '[data-date="2027-03-14"]');
      expect(screen.field.value).toBe('14/03/2027 02:30');
    });

    test('a day whose clock skips the time kept: calendar with time slots', async () => {
      const screen = await open({
        value: '2027-03-10T07:30:00Z',
        picker: calendar({ time: timeSlots({ start: '01:00', end: '04:00' }) }),
      });
      await click(screen, '.lu-date-input__button');
      await click(screen, '[data-date="2027-03-14"]');
      expect(screen.field.value).toBe('14/03/2027 02:30');
    });

    test('a skipped time chosen in the time field of the calendar', async () => {
      const screen = await open({ value: '2027-03-14T05:00:00Z', picker: calendar() });
      await click(screen, '.lu-date-input__button');
      const time = find<HTMLInputElement>(screen, '.lu-time__field');
      time.value = '02:30';
      time.dispatchEvent(new Event('input'));
      await screen.settle();
      expect(screen.field.value).toBe('14/03/2027 02:30');
    });

    test('a pasted reading of the clock that is skipped', async () => {
      const screen = await open();
      await screen.paste('2027-03-14T02:30:00');
      expect(screen.field.value).toBe('14/03/2027 02:30');
    });

    test('wheels with a step of 45 minutes reach 01:30', async () => {
      const screen = await open({
        value: '2026-12-24T05:00:00Z',
        step: 45,
        picker: wheels(),
      });
      await click(screen, '.lu-date-input__button');
      const minutes = [...screen.root.querySelectorAll('.lu-wheels__wheel--m [role="option"]')].map(
        (item) => item.textContent,
      );
      // 01:30 is 90 minutes after midnight, so it is allowed with this step.
      expect(minutes).toContain('30');
    });

    test('a value becomes unavailable when isUnavailable changes', async () => {
      const screen = await open({ value: '2026-12-24T15:00:00Z', name: 'at' });
      await screen.set({ isUnavailable: () => true });
      expect(screen.field.getAttribute('aria-invalid')).toBe('true');
    });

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

inEveryTarget(
  'bug hunt: skipped time',
  (start) => {
    test('picking a day keeps the date on screen', async () => {
      const screen = await start({ ...options, value: '2027-03-10T07:30:00Z', picker: calendar() });
      screen.root.querySelector<HTMLElement>('.lu-date-input__button')!.click();
      await screen.settle();
      screen.root.querySelector<HTMLElement>('[data-date="2027-03-14"]')!.click();
      await screen.settle();
      expect(screen.field.value).toBe('14/03/2027 02:30');
    });

    // Probe: what the application receives for a day of 2007 (US change on 11 March).
    test('a day of 2007 is not delivered as another date', async () => {
      const screen = await start({ ...options, value: '2007-03-07T07:30:00Z', picker: calendar() });
      screen.root.querySelector<HTMLElement>('.lu-date-input__button')!.click();
      await screen.settle();
      screen.root.querySelector<HTMLElement>('[data-date="2007-03-11"]')!.click();
      await screen.settle();
      expect([screen.field.value, screen.last()?.value, screen.last()?.reason]).toEqual([
        '11/03/2007 02:30',
        null,
        'impossible',
      ]);
    });
  },
  'DateTimeInput',
);
