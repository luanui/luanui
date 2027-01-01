// Each component takes its options, a new value of the application and what the person does. With
// value, events and templates, this is what runs in every framework.
import { expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { timeList } from '../../src/pickers/index';
import { inEveryTarget } from './run';

const sent = (form: HTMLFormElement, name: string) => new FormData(form).get(name);

inEveryTarget(
  'a date and time input',
  (open) => {
    test('shows, takes and sends a moment', async () => {
      const screen = await open({
        format: 'dd/MM/yyyy HH:mm',
        displayZone: 'America/Sao_Paulo',
        name: 'when',
        value: '2026-12-24T17:30:00Z',
      });
      expect(screen.field.value).toBe('24/12/2026 14:30');
      await screen.set({ value: '2026-12-25T17:30:00Z' });
      expect(screen.field.value).toBe('25/12/2026 14:30');
      screen.select(0, 16);
      await screen.press('261220260900');
      expect(screen.last()?.value).toBe('2026-12-26T12:00:00Z');
      expect(sent(screen.form, 'when')).toBe('2026-12-26T12:00:00Z');
    });
  },
  'DateTimeInput',
);

inEveryTarget(
  'a time input',
  (open) => {
    test('shows, takes and sends a time', async () => {
      const screen = await open({ format: 'HH:mm', name: 'at', value: '14:30' });
      expect(screen.field.value).toBe('14:30');
      await screen.set({ value: '15:45' });
      expect(screen.field.value).toBe('15:45');
      screen.select(0, 5);
      await screen.press('0805');
      expect(screen.last()?.value).toBe('08:05');
      expect(sent(screen.form, 'at')).toBe('08:05');
    });
  },
  'TimeInput',
);

inEveryTarget(
  'a time select',
  (open) => {
    test('lists, chooses and sends a time', async () => {
      const screen = await open({
        format: 'HH:mm',
        name: 'at',
        picker: timeList(),
        start: '08:00',
        end: '10:00',
        step: 60,
        value: '09:00',
      });
      expect(screen.field.value).toBe('09:00');
      await userEvent.click(screen.field);
      await screen.settle();
      const items = () => [...screen.root.querySelectorAll<HTMLElement>('.lu-time-list__item')];
      expect(items().map((item) => item.textContent)).toEqual(['08:00', '09:00', '10:00']);
      await userEvent.click(items()[2]);
      await screen.settle();
      expect(screen.last()?.value).toBe('10:00');
      expect(sent(screen.form, 'at')).toBe('10:00');
      await screen.set({ value: '08:00' });
      expect(screen.field.value).toBe('08:00');
    });
  },
  'TimeSelect',
);

inEveryTarget(
  'a date range input',
  (open) => {
    test('shows, takes and sends a period', async () => {
      const screen = await open({
        format: 'dd/MM/yyyy',
        startName: 'from',
        endName: 'to',
        value: { start: '2026-01-10', end: '2026-01-20' },
      });
      const fields = () => [
        ...screen.form.querySelectorAll<HTMLInputElement>('.lu-date-input__field'),
      ];
      expect(fields().map((field) => field.value)).toEqual(['10/01/2026', '20/01/2026']);
      fields()[1].focus();
      fields()[1].select();
      await userEvent.keyboard('31012026');
      await screen.settle();
      expect(screen.last()?.value).toEqual({ start: '2026-01-10', end: '2026-01-31' });
      expect([sent(screen.form, 'from'), sent(screen.form, 'to')]).toEqual([
        '2026-01-10',
        '2026-01-31',
      ]);
    });
  },
  'DateRangeInput',
);

test('a Web Component gives its field to a fieldRef set after it is on the page', async () => {
  await import('../../output/webcomponent/src/index');
  const element = document.createElement('lu-date-input') as HTMLElement & Record<string, unknown>;
  document.body.append(element);
  const fieldRef = vi.fn();
  element.fieldRef = fieldRef;
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(fieldRef).toHaveBeenCalled();
  element.remove();
});
