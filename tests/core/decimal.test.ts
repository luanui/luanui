import { describe, expect, test } from 'vitest';
import {
  add,
  bareOf,
  compare,
  currencyOf,
  grouped,
  negate,
  plainOf,
  plainOfTyped,
  readPasted,
  readTyped,
  regionOf,
  shifted,
} from '../../src/number-input/decimal';

const br = regionOf('pt-BR');
const us = regionOf('en-US');

describe('decimal text', () => {
  test('is exact, however long', () => {
    expect(add('9007199254740993.01', '0.99')).toBe('9007199254740994.00');
    expect(add('-0.5', '0.25')).toBe('-0.25');
    expect(negate('1.50')).toBe('-1.50');
    expect(compare('2', '10')).toBe(-1);
    expect(compare('2.50', '2.5')).toBe(0);
    expect(compare('-1', '-2')).toBe(1);
    expect(shifted('5', 2, false)).toBe('0.05');
    expect(shifted('123456', 2, true)).toBe('-1234.56');
    expect(shifted('7', 0, false)).toBe('7');
    expect(grouped('-1234567890123456789.50', 'pt-BR', br)).toBe('-1.234.567.890.123.456.789,50');
  });

  test('reads values of the application', () => {
    expect(plainOf('0007.50')).toBe('7.50');
    expect(plainOf(1234.56)).toBe('1234.56');
    expect(plainOf(1e21)).toBe('1000000000000000000000');
    expect(['1e5', 'Infinity', '1,5', '', 'x'].map(plainOf)).toEqual([
      null,
      null,
      null,
      null,
      null,
    ]);
    expect(plainOf(Infinity)).toBeNull();
  });

  test('reads what is being typed', () => {
    expect(plainOfTyped('007,50', ',')).toBe('7.50');
    expect(plainOfTyped(',5', ',')).toBe('0.5');
    expect(plainOfTyped('12,', ',')).toBe('12');
    expect(plainOfTyped('-0,5', ',')).toBe('-0.5');
    expect(['', '-', ',', '-0', '-0,0'].map((text) => plainOfTyped(text, ','))).toEqual(
      Array(5).fill(null),
    );
  });

  test('takes the other separator for the decimal one only without doubt', () => {
    expect(readTyped('36.8', ',', 2)).toBe('36,8');
    expect(readTyped('1234.567', ',')).toBe('1234,567');
    expect(readTyped('-.500', ',', 3)).toBe('-,500');
    expect(readTyped('72,5', ',', 0)).toBe('72,5');
    expect(readTyped('36,8', '.', 1)).toBe('36.8');
    expect(
      ['1.500', '-12.500', '1.5,', '1,2.', '1.2.'].map((text) => readTyped(text, ',')),
    ).toEqual(Array(5).fill(null));
    expect(readTyped('36.85', ',', 1)).toBeNull();
    expect(readTyped('72,5,', ',')).toBeNull();
    expect(readTyped('72.5', ',', 0)).toBeNull();
  });

  test('knows where the sign of a currency goes', () => {
    expect(currencyOf('BRL', 'pt-BR')).toEqual({ symbol: 'R$', before: true, places: 2 });
    expect(currencyOf('JPY', 'en-US').places).toBe(0);
    expect(currencyOf('EUR', 'de-DE').before).toBe(false);
  });
});

// The table of SC-001: what each pasted text means in each region.
describe('a pasted number', () => {
  const read = (text: string, region = br, thousands = true, marks: string[] = []) => {
    const answer = readPasted(text, region, thousands, marks);
    return 'plain' in answer ? answer.plain : answer.reason;
  };

  test.each([
    ['1234', br, '1234'],
    ['1.234,56', br, '1234.56'],
    ['1,234.56', br, '1234.56'],
    ['1.234.567', br, '1234567'],
    ['72,5', br, '72.5'],
    ['72.5', br, '72.5'],
    ['1.234', br, '1234'],
    ['1,234', br, '1.234'],
    ['0.234', br, '0.234'],
    ['1234.567', br, '1234.567'],
    [' -1 234,5 ', br, '-1234.5'],
    ['\u22125', br, '-5'],
    ['1,234', us, '1234'],
    ['72,5', us, '72.5'],
    ['1.234', us, '1.234'],
    ["1'234.5", us, '1234.5'],
    ['12,34,567', regionOf('en-IN'), '1234567'],
    ['.5', us, '0.5'],
    ['1,23,45.6', us, 'unreadable'],
    ['1.2.3', br, 'unreadable'],
    ['1,2,3.4.5', br, 'unreadable'],
    ['1.000,2,3', br, 'unreadable'],
    ['1,000.000,5', br, 'unreadable'],
    ['1e5', br, 'unreadable'],
    ['Infinity', br, 'unreadable'],
    ['1-2', br, 'unreadable'],
    ['', br, 'unreadable'],
  ])('%s', (text, region, expected) => {
    expect(read(text, region)).toBe(expected);
  });

  test('is ambiguous when nothing settles it', () => {
    expect(read('1.234', br, false)).toBe('ambiguous');
    expect(read('1,234', us, false)).toBe('ambiguous');
    expect(read('1.234', regionOf('de-CH'), true)).toBe('1.234');
    expect(read('1,234', { decimal: '.', group: ' ' })).toBe('ambiguous');
  });

  test('is never two numbers joined, nor a zero with a sign', () => {
    expect(['72 5', '120 80', '120\t800', '1 23,4'].map((text) => read(text))).toEqual(
      Array(4).fill('unreadable'),
    );
    expect(read('1\u202f234\u00a0567,8')).toBe('1234567.8');
    expect(['-0', '-0,00'].map((text) => read(text))).toEqual(['unreadable', 'unreadable']);
    expect([plainOf('-0'), plainOf('-0.00'), plainOf(-0)]).toEqual([null, null, '0']);
  });

  // SC-001: numbers written in the way of five regions are read back exactly, or reported.
  test.each(['pt-BR', 'en-US', 'de-CH', 'fr-FR', 'en-IN'])('of %s is exact', (locale) => {
    const region = regionOf(locale);
    for (let index = 0; index < 40; index++) {
      const whole = '9876543210987654321'.slice(index % 7, (index % 7) + 1 + (index % 12));
      const number = (index % 3 ? '' : '-') + whole + ['', '.5', '.25', '.125'][index % 4];
      const written = grouped(number, locale, region);
      for (const thousands of [true, false]) {
        expect([number, 'ambiguous'], written).toContain(read(written, region, thousands));
      }
    }
  });

  test('takes away only what does not change the number', () => {
    expect(bareOf(' R$ 1 500,5 ', ['R$'])).toBe('1500,5');
    expect(bareOf('-R$ 5', ['R$'])).toBe('-5');
    expect(bareOf('36,8 \u00b0C', ['\u00b0C'])).toBe('36,8');
    expect(bareOf('1m80', ['m'])).toBe('1m80');
    expect(['72 5', '1500 120'].map((text) => bareOf(text, []))).toEqual([null, null]);
    expect(read('1500 120')).toBe('unreadable');
  });

  test('may come with its unit or currency', () => {
    expect(read('R$ 1.234,56', br, true, ['R$', 'BRL'])).toBe('1234.56');
    expect(read('72,5 kg', br, false, ['kg'])).toBe('72.5');
  });
});
