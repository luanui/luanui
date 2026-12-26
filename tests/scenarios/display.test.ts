import { expect, test, vi } from 'vitest';
import { displayPattern, displayStyle } from '../../src/formats/index';
import { inEveryTarget } from './run';

inEveryTarget('display format', (open) => {
  test('is shown while the input is not used, and the typing format while it is', async () => {
    const displayFormat = displayPattern("EEEE, d 'de' MMMM 'de' yyyy");
    const screen = await open({ value: '2026-12-24', displayFormat, locale: 'pt-BR' });
    expect(screen.field.value).toBe('quinta-feira, 24 de dezembro de 2026');
    screen.select(0);
    await screen.settle();
    expect(screen.field.value).toBe('24/12/2026');
    await screen.leave();
    expect(screen.field.value).toBe('quinta-feira, 24 de dezembro de 2026');
    expect(screen.changes).toEqual([]);
  });

  test('follows the region', async () => {
    const screen = await open({
      value: '2026-12-24',
      displayFormat: displayStyle('long'),
      locale: 'en-US',
      format: undefined,
    });
    expect(screen.field.value).toBe('December 24, 2026');
    expect(screen.field.placeholder).toBe('MM/dd/yyyy');
  });

  test('text that is not a valid date stays as typed', async () => {
    const screen = await open({ displayFormat: displayStyle('long') });
    await screen.press('30022026');
    await screen.leave();
    expect(screen.field.value).toBe('30/02/2026');
  });

  test('a failing function reports the error and shows the typed date', async () => {
    const onError = vi.fn();
    const displayFormat = () => {
      throw new Error('broken');
    };
    const screen = await open({ value: '2026-12-24', displayFormat, onError });
    expect(screen.field.value).toBe('24/12/2026');
    expect(onError).toHaveBeenCalled();
  });

  test('weekdays can be unavailable', async () => {
    const screen = await open({ unavailableWeekdays: [0, 6] });
    await screen.press('26122026');
    expect(screen.last()?.reason).toBe('unavailable');
  });
});
