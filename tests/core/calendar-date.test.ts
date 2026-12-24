import { describe, expect, test } from 'vitest';
import { isCalendarDate, parseDate, writeDate } from '../../src/core/calendar-date';

describe('isCalendarDate', () => {
  test.each([
    [2024, 2, 29],
    [2000, 2, 29],
    [2026, 1, 31],
    [2026, 4, 30],
    [2026, 12, 31],
    [1, 1, 1],
    [9999, 12, 31],
  ])('accepts %i-%i-%i', (year, month, day) => {
    expect(isCalendarDate(year, month, day)).toBe(true);
  });

  test.each([
    [2026, 2, 29],
    [1900, 2, 29],
    [2026, 2, 30],
    [2026, 4, 31],
    [2026, 1, 32],
    [2026, 0, 10],
    [2026, 13, 10],
    [2026, 5, 0],
    [0, 1, 1],
    [10000, 1, 1],
    [NaN, 1, 1],
  ])('refuses %i-%i-%i', (year, month, day) => {
    expect(isCalendarDate(year, month, day)).toBe(false);
  });
});

describe('parseDate', () => {
  test('reads year, month and day', () => {
    expect(parseDate('2026-12-24')).toEqual({ year: 2026, month: 12, day: 24 });
    expect(parseDate('0001-01-01')).toEqual({ year: 1, month: 1, day: 1 });
  });

  test.each([
    '',
    'today',
    '24/12/2026',
    '2026-2-3',
    '2026-02-30',
    '2026-12-24T10:00:00Z',
    ' 2026-12-24',
    null,
    undefined,
    20261224,
  ])('refuses %j', (value) => {
    expect(parseDate(value)).toBeNull();
  });
});

test('writeDate always uses four digits for the year and two for the rest', () => {
  expect(writeDate({ year: 7, month: 3, day: 9 })).toBe('0007-03-09');
  expect(writeDate({ year: 2026, month: 12, day: 24 })).toBe('2026-12-24');
});
