import { expect, test, vi } from 'vitest';
import { aspNetDateTimeOffset, jsDate, timestamp } from '../../src/formats/index';
import { inEveryTarget } from './run';

const midnight = Date.UTC(2026, 11, 24);

inEveryTarget('formats', (open) => {
  test('receives one format and delivers another', async () => {
    const screen = await open({
      name: 'birth',
      value: '2026-12-24',
      outputFormat: aspNetDateTimeOffset,
      outputZone: 'America/Sao_Paulo',
    });
    screen.select(9, 10);
    await screen.press('5');
    expect(screen.last()?.value).toBe('2025-12-24T00:00:00-03:00');
    expect(screen.field.value).toBe('24/12/2025');
    expect(new FormData(screen.form).get('birth')).toBe('2025-12-24T00:00:00-03:00');
  });

  test('a JavaScript Date comes in and goes out', async () => {
    const screen = await open({
      name: 'birth',
      value: new Date(midnight),
      valueFormat: jsDate,
      outputFormat: jsDate,
    });
    expect(screen.field.value).toBe('24/12/2026');
    screen.select(1, 2);
    await screen.press('5');
    expect(screen.last()?.value).toEqual(new Date(Date.UTC(2026, 11, 25)));
    expect(screen.field.value).toBe('25/12/2026');
    expect(new FormData(screen.form).get('birth')).toBe('2026-12-25');
  });

  test('the day is read in the zone of the value', async () => {
    const screen = await open({
      value: midnight,
      valueFormat: timestamp,
      valueZone: 'America/Sao_Paulo',
    });
    expect(screen.field.value).toBe('23/12/2026');
    await screen.set({ valueZone: 'Asia/Tokyo' });
    expect(screen.field.value).toBe('24/12/2026');
    expect(screen.changes).toEqual([]);
  });

  test('a custom function receives the parts and the zone', async () => {
    const write = vi.fn((date: { day: number }) => `day ${date.day}`);
    const screen = await open({ outputFormat: { read: () => null, write }, outputZone: 'UTC' });
    await screen.press('24122026');
    expect(screen.last()?.value).toBe('day 24');
    const day = { year: 2026, month: 12, day: 24 };
    const settings = expect.objectContaining({ format: 'dd/MM/yyyy', parts: day });
    expect(write).toHaveBeenLastCalledWith(day, 'UTC', settings);
  });

  test('a failing output keeps the text, reports the error and delivers nothing', async () => {
    const error = new Error('broken');
    const onError = vi.fn();
    const outputFormat = {
      read: () => null,
      write: () => {
        throw error;
      },
    };
    const screen = await open({ outputFormat, onError, name: 'birth' });
    await screen.press('24122026');
    expect(screen.field.value).toBe('24/12/2026');
    expect(screen.last()).toEqual({ value: null, reason: 'failed', text: '24/12/2026' });
    expect(new FormData(screen.form).get('birth')).toBe('');
    expect(onError).toHaveBeenCalledWith(error);
    expect(screen.field.validationMessage).not.toBe('');
  });

  test('a failing input is reported as unreadable', async () => {
    const onError = vi.fn();
    const valueFormat = {
      read: (): never => {
        throw new Error('broken');
      },
      write: () => '',
    };
    const screen = await open({ value: 'x', valueFormat, onError });
    expect(screen.field.value).toBe('');
    expect(screen.root.hasAttribute('data-invalid')).toBe(true);
    expect(onError).toHaveBeenCalled();
  });

  test('a value that does not match the declared format is unreadable', async () => {
    const screen = await open({ value: '2026-12-24', valueFormat: timestamp });
    expect(screen.field.value).toBe('');
    expect(screen.root.hasAttribute('data-invalid')).toBe(true);
  });
});
