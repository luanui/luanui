import { expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { timestamp } from '../../src/formats/index';
import '../../src/styles/theme.css';
import '../../src/styles/date-input.css';
import '../../src/styles/date-range.css';
import { inReact, type Screen } from './run';

const fields = (screen: Screen) => [
  ...screen.form.querySelectorAll<HTMLInputElement>('.lu-date-input__field'),
];
const last = (screen: Screen) => screen.last() as unknown as Record<string, unknown> | undefined;

async function type(screen: Screen, which: 0 | 1, keys: string) {
  const field = fields(screen)[which];
  field.focus();
  field.select();
  await userEvent.keyboard(keys);
  await screen.settle();
}

inReact(
  'bug date range',
  (start) => {
    const newYork = {
      withTime: true,
      format: 'dd/MM/yyyy HH:mm',
      displayZone: 'America/New_York',
    };
    // 1 November 2026: 01:30 happens twice in New York. This end is the second one.
    const period = { start: '2026-10-01T10:00:00Z', end: '2026-11-01T06:30:00Z' };

    test('editing the start does not move the untouched end', async () => {
      const screen = await start({ ...newYork, value: period });
      expect(fields(screen)[1].value).toBe('01/11/2026 01:30');
      await type(screen, 0, '021020261000');
      expect((last(screen)?.value as { end: string }).end).toBe('2026-11-01T06:30:00Z');
    });

    test('editing the end of a period inside the repeated hour keeps the start', async () => {
      // 01:30 (first time, 05:30Z) until 01:10 (second time, 06:10Z).
      const screen = await start({
        ...newYork,
        value: { start: '2026-11-01T06:30:00Z', end: '2026-11-01T06:50:00Z' },
      });
      await type(screen, 1, '011120260300');
      expect((last(screen)?.value as { start: string }).start).toBe('2026-11-01T06:30:00Z');
    });

    test('an end of 31/12/9999 can be delivered as a moment', async () => {
      const onError = vi.fn();
      const screen = await start({ format: 'dd/MM/yyyy', outputFormat: timestamp, onError });
      await type(screen, 0, '01012026');
      await type(screen, 1, '31129999');
      expect(onError).not.toHaveBeenCalled();
      expect(last(screen)?.reason).toBeNull();
    });

    test('a period that a new rule refuses is reported to the application', async () => {
      const screen = await start({ format: 'dd/MM/yyyy' });
      await type(screen, 0, '01012026');
      await type(screen, 1, '31012026');
      await screen.set({ maxDays: 7 } as never);
      expect(last(screen)).toMatchObject({ value: null, reason: 'too-long' });
    });

    test('a form reset never reports a period the person did not have', async () => {
      const onChange = vi.fn();
      const screen = await start({
        format: 'dd/MM/yyyy',
        value: { start: '2026-01-10', end: '2026-01-20' },
        onChange,
      });
      await type(screen, 0, '01022026');
      await type(screen, 1, '05022026');
      (document.activeElement as HTMLElement).blur();
      await screen.settle();
      onChange.mockClear();
      screen.form.reset();
      await expect.poll(() => fields(screen)[1].value).toBe('20/01/2026');
      await screen.settle();
      const reported = onChange.mock.calls.map(([change]) => change.value);
      expect(reported.filter(Boolean)).toEqual([{ start: '2026-01-10', end: '2026-01-20' }]);
    });
  },
  'DateRangeInput',
);
