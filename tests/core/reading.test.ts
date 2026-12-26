import { describe, expect, test } from 'vitest';
import { parseFormat } from '../../src/core/format';
import { readText, readValue } from '../../src/core/reading';

const fields = parseFormat('dd/MM/yyyy');
const refuse = (reason: string) => ({ value: null, reason });

describe('readText', () => {
  test('gives the calendar date', () => {
    expect(readText('24/12/2026', fields, {})).toEqual({ value: '2026-12-24', reason: null });
    expect(readText('01/01/0001', fields, {})).toEqual({ value: '0001-01-01', reason: null });
  });

  test('an empty text has no value and no reason', () => {
    expect(readText('', fields, {})).toEqual({ value: null, reason: null });
  });

  test.each(['2', '24/12', '24/12/26', '1/05/1990', '/05/1990'])('%s is incomplete', (text) => {
    expect(readText(text, fields, {})).toEqual(refuse('incomplete'));
  });

  test.each(['30/02/2026', '29/02/1900', '00/01/2026', '01/13/2026', '01/01/0000'])(
    '%s is impossible',
    (text) => {
      expect(readText(text, fields, {})).toEqual(refuse('impossible'));
    },
  );

  test('limits are part of the allowed dates', () => {
    const rules = { min: '2026-01-10', max: '2026-01-20' };
    expect(readText('09/01/2026', fields, rules)).toEqual(refuse('before-min'));
    expect(readText('10/01/2026', fields, rules).value).toBe('2026-01-10');
    expect(readText('20/01/2026', fields, rules).value).toBe('2026-01-20');
    expect(readText('21/01/2026', fields, rules)).toEqual(refuse('after-max'));
  });

  test('the application can refuse dates', () => {
    const rules = { isUnavailable: (date: string) => date === '2026-12-25' };
    expect(readText('25/12/2026', fields, rules)).toEqual(refuse('unavailable'));
    expect(readText('24/12/2026', fields, rules).reason).toBeNull();
  });

  test('reasons apply in order', () => {
    const rules = { min: '2027-01-01', max: '2025-01-01', isUnavailable: () => true };
    expect(readText('30/02/20', fields, rules).reason).toBe('incomplete');
    expect(readText('30/02/2026', fields, rules).reason).toBe('impossible');
    expect(readText('24/12/2026', fields, rules).reason).toBe('before-min');
    expect(readText('24/12/2026', fields, { ...rules, min: undefined }).reason).toBe('after-max');
  });

  test('two-digit years use the rule of the application', () => {
    const resolveYear = (year: number) => (year > 30 ? 1900 : 2000) + year;
    const short = parseFormat('dd/MM/yy', resolveYear);
    expect(readText('10/05/90', short, { resolveYear }).value).toBe('1990-05-10');
    expect(readText('10/05/26', short, { resolveYear }).value).toBe('2026-05-10');
  });
});

describe('readValue', () => {
  test('accepts a calendar date and applies the same rules', () => {
    expect(readValue('2026-12-24', {})).toEqual({ value: '2026-12-24', reason: null });
    expect(readValue('2026-12-24', { max: '2026-01-01' })).toEqual(refuse('after-max'));
  });

  test.each([null, undefined, ''])('%j is empty', (value) => {
    expect(readValue(value, {})).toEqual({ value: null, reason: null });
  });

  test.each(['24/12/2026', '2026-02-30', '2026-12-24T00:00:00Z'])('%s is unreadable', (value) => {
    expect(readValue(value, {})).toEqual(refuse('unreadable'));
  });
});

test('a weekday can be refused', () => {
  // 27 December 2026 is a Sunday.
  expect(readValue('2026-12-27', { unavailableWeekdays: [0] }).reason).toBe('unavailable');
  expect(readValue('2026-12-28', { unavailableWeekdays: [0] }).reason).toBeNull();
});
