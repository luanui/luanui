import { describe, expect, test, vi } from 'vitest';
import { listTexts, listTimes, unavailableReason } from '../../src/core/time-list';

const short = (list: string[]) => list.map((time) => time.slice(0, 5));

describe('the list of times', () => {
  test('goes from the start to the end, both included', () => {
    expect(short(listTimes({ start: '08:00', end: '09:00', step: 30 }))).toEqual([
      '08:00',
      '08:30',
      '09:00',
    ]);
  });

  test('covers the day every half hour by default', () => {
    const day = listTimes({});
    expect([day.length, day[0], day.at(-1)]).toEqual([48, '00:00:00', '23:30:00']);
    expect(listTimes({ step: 0.5, end: '00:02' })).toHaveLength(3);
  });

  test('counts the interval from the start, and goes around midnight', () => {
    expect(short(listTimes({ start: '23:10', end: '00:10', step: 30 }))).toEqual([
      '23:10',
      '23:40',
      '00:10',
    ]);
  });

  test('takes the list of the application', () => {
    expect(listTimes({ times: ['10:30', '22:15:05'], start: '08:00' })).toEqual([
      '10:30:00',
      '22:15:05',
    ]);
  });

  test.each([{ start: 'soon' }, { end: '25:00' }, { times: ['noon'] }])('refuses %o', (range) =>
    expect(() => listTimes(range)).toThrow('invalid time'),
  );
});

test('has texts in the language', () => {
  expect(listTexts('en').label).toBe('Time');
  expect(listTexts('es').empty).toBe('No hay horarios disponibles.');
});

test('asks the application whether a time is unavailable', () => {
  const onError = vi.fn();
  const fail = () => {
    throw new Error('hours not loaded');
  };
  expect(unavailableReason('08:00:00')).toBeNull();
  expect(unavailableReason('08:00:00', () => true)).toBe('unavailable');
  expect(unavailableReason('08:00:00', fail)).toBe('failed');
  expect(unavailableReason('08:00:00', fail, onError)).toBe('failed');
  expect(onError).toHaveBeenCalledTimes(1);
});
