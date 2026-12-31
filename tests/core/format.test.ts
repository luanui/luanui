import { describe, expect, test } from 'vitest';
import {
  parseFormat,
  regionalFormat,
  splitText,
  writeText,
  yearLimits,
} from '../../src/core/format';

const resolveYear = (twoDigits: number) => 2000 + twoDigits;

test('a picker of a two-digit year offers only its hundred years', () => {
  const check = () => null;
  const four = yearLimits(parseFormat('dd/MM/yyyy'), check, '1800-01-01');
  expect([four.min, four.max]).toEqual(['1800-01-01', undefined]);
  const two = yearLimits(parseFormat('dd/MM/yy', resolveYear), check);
  expect([two.min, two.max]).toEqual(['2000-01-01', '2099-12-31']);
  expect(['1999-12-31', '2000-01-01T10:00:00', '2100-01-01'].map(two.check)).toEqual([
    'before-min',
    null,
    'after-max',
  ]);
  const narrow = yearLimits(
    parseFormat('dd/MM/yy', resolveYear),
    check,
    '2010-05-05',
    '2020-01-01',
  );
  expect([narrow.min, narrow.max]).toEqual(['2010-05-05', '2020-01-01']);
});

describe('parseFormat', () => {
  test('reads the fields and the separators after them', () => {
    expect(parseFormat('dd/MM/yyyy')).toEqual([
      { kind: 'd', size: 2, after: '/' },
      { kind: 'M', size: 2, after: '/' },
      { kind: 'y', size: 4, after: '' },
    ]);
  });

  test('accepts other orders, long separators and no separators', () => {
    expect(parseFormat('yyyy. MM. dd').map((field) => field.after)).toEqual(['. ', '. ', '']);
    expect(parseFormat('MMddyyyy').map((field) => field.kind)).toEqual(['M', 'd', 'y']);
  });

  test.each([
    '',
    'dd/MM',
    'dd/MM/yyyy/dd',
    'dd/dd/yyyy',
    'd/M/yyyy',
    'dd/MMM/yyyy',
    'dd/MM/yyy',
    'dd de MM de yyyy',
    'dd/mm/yyyy',
    'dd1MM1yyyy',
    '/dd/MM/yyyy',
    'dd/MM/yyyy.',
  ])('reports the pattern %j as a developer error', (pattern) => {
    expect(() => parseFormat(pattern)).toThrow(/luanui.*format/);
  });

  test('requires a century rule for two-digit years', () => {
    expect(() => parseFormat('dd/MM/yy')).toThrow(/resolveYear/);
    expect(parseFormat('dd/MM/yy', resolveYear)[2]).toEqual({
      kind: 'y',
      size: 2,
      after: '',
      century: resolveYear,
    });
  });
});

describe('regionalFormat', () => {
  test.each([
    ['pt-BR', 'dd/MM/yyyy'],
    ['en-US', 'MM/dd/yyyy'],
    ['de-DE', 'dd.MM.yyyy'],
    ['sv-SE', 'yyyy-MM-dd'],
  ])('follows %s', (region, pattern) => {
    expect(regionalFormat(region)).toBe(pattern);
  });

  test.each(['ar-EG', 'fa-IR', 'th-TH', 'ja-JP', 'ko-KR', 'bg-BG', 'he-IL', 'hu-HU', undefined])(
    'gives a pattern that can be typed for %s',
    (region) => {
      expect(parseFormat(regionalFormat(region))).toHaveLength(3);
    },
  );
});

describe('splitText', () => {
  const fields = parseFormat('dd/MM/yyyy');

  test.each([
    ['24/12/2026', ['24', '12', '2026']],
    ['24/1', ['24', '1', '']],
    ['1/05/1990', ['1', '05', '1990']],
    ['//1990', ['', '', '1990']],
    ['', ['', '', '']],
  ])('separates %j', (text, parts) => {
    expect(splitText(text, fields)).toEqual(parts);
  });
});

describe('writeText', () => {
  const date = { year: 987, month: 5, day: 1 };

  test('writes a date in the format', () => {
    expect(writeText(date, parseFormat('dd/MM/yyyy'))).toBe('01/05/0987');
    expect(writeText(date, parseFormat('yyyy-MM-dd'))).toBe('0987-05-01');
  });

  test('writes the last two digits of the year when the format asks for them', () => {
    expect(writeText({ ...date, year: 2007 }, parseFormat('dd/MM/yy', resolveYear))).toBe(
      '01/05/07',
    );
  });
});

test('what a picker cannot check is not offered', () => {
  const fail = () => {
    throw new Error('holidays not loaded');
  };
  expect(yearLimits(parseFormat('dd/MM/yyyy'), fail).check('2026-12-24')).toBe('failed');
});
