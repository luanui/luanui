import { describe, expect, test } from 'vitest';
import { decode, encode, formText, valueKey } from '../../src/core/codec';
import { dayIn, offsetAt, startOfDay } from '../../src/core/zone';
import {
  aspNetDateOnly,
  aspNetDateTime,
  aspNetDateTimeOffset,
  aspNetJson,
  dateParts,
  dotNetTicks,
  isoDate,
  jsDate,
  patternText,
  timestamp,
  timestampSeconds,
} from '../../src/formats/index';

const date = { year: 2026, month: 12, day: 24 };
const midnight = Date.UTC(2026, 11, 24);

describe('zones', () => {
  test('a day starts at a different moment in each zone', () => {
    expect(startOfDay(date, 'UTC')).toBe(midnight);
    expect(startOfDay(date, 'America/Sao_Paulo')).toBe(Date.UTC(2026, 11, 24, 3));
    expect(startOfDay(date, 'Asia/Tokyo')).toBe(Date.UTC(2026, 11, 23, 15));
    expect(startOfDay(date, 'Asia/Kolkata')).toBe(Date.UTC(2026, 11, 23, 18, 30));
  });

  test('the local zone is the one of the device', () => {
    expect(startOfDay(date, 'local')).toBe(new Date(2026, 11, 24).getTime());
  });

  test('a midnight skipped by a clock change gives the first moment of the day', () => {
    const skipped = { year: 2018, month: 11, day: 4 };
    expect(startOfDay(skipped, 'America/Sao_Paulo')).toBe(Date.UTC(2018, 10, 4, 3));
  });

  test('a day that did not exist in a zone is an error', () => {
    expect(() => startOfDay({ year: 2011, month: 12, day: 30 }, 'Pacific/Apia')).toThrow(/luanui/);
  });

  test('gives the day of a moment and the offset in minutes', () => {
    const moment = Date.UTC(2026, 11, 24, 2, 30);
    expect(dayIn(moment, 'America/Sao_Paulo')).toEqual({ year: 2026, month: 12, day: 23 });
    expect(dayIn(moment, 'UTC')).toEqual(date);
    expect(offsetAt(moment, 'America/Sao_Paulo')).toBe(-180);
    expect(offsetAt(moment, 'UTC')).toBe(0);
  });

  test('works with years before 100', () => {
    const old = { year: 7, month: 3, day: 9 };
    expect(dayIn(startOfDay(old, 'UTC'), 'UTC')).toEqual(old);
  });
});

describe('formats', () => {
  const all = [
    ['isoDate', isoDate, '2026-12-24'],
    ['aspNetDateOnly', aspNetDateOnly, '2026-12-24'],
    ['aspNetDateTime', aspNetDateTime, '2026-12-24T00:00:00Z'],
    ['aspNetDateTimeOffset', aspNetDateTimeOffset, '2026-12-24T00:00:00+00:00'],
    ['aspNetJson', aspNetJson, `/Date(${midnight})/`],
    ['dotNetTicks', dotNetTicks, '639336672000000000'],
    ['timestamp', timestamp, midnight],
    ['timestampSeconds', timestampSeconds, midnight / 1000],
    ['dateParts', dateParts, date],
    ['jsDate', jsDate, new Date(midnight)],
    ['patternText', patternText('dd/MM/yyyy'), '24/12/2026'],
  ] as const;

  test.each(all)('%s writes and reads the date', (_name, format, written) => {
    expect(format.write(date, 'UTC')).toEqual(written);
    expect(format.read(written as never, 'UTC')).toEqual(date);
  });

  test.each(all)('%s refuses what it does not understand', (_name, format) => {
    for (const value of ['today', '', {}, NaN, true]) {
      expect(format.read(value as never, 'UTC')).toBeNull();
    }
  });

  test('a time of day with no offset belongs to the zone of the value', () => {
    expect(aspNetDateTime.read('2026-12-24T23:59:59.1234567', 'America/Sao_Paulo')).toEqual(date);
    expect(aspNetDateTime.write(date, 'America/Sao_Paulo')).toBe('2026-12-24T00:00:00');
  });

  test('an offset in the value wins over the zone', () => {
    const value = '2026-12-24T23:00:00-03:00';
    expect(aspNetDateTimeOffset.read(value, 'UTC')).toEqual({ ...date, day: 25 });
    expect(aspNetDateTimeOffset.read('2026-12-24T23:00:00+0300', 'UTC')).toEqual(date);
    expect(aspNetDateTimeOffset.read('2026-02-30T00:00:00Z', 'UTC')).toBeNull();
    expect(aspNetDateTimeOffset.read('2026-12-24T25:00:00Z', 'UTC')).toBeNull();
  });

  test('writes the offset of the zone', () => {
    expect(aspNetDateTimeOffset.write(date, 'America/Sao_Paulo')).toBe('2026-12-24T00:00:00-03:00');
    expect(aspNetDateTimeOffset.write(date, 'Asia/Kolkata')).toBe('2026-12-24T00:00:00+05:30');
  });

  test('reads the old .NET JSON with an offset', () => {
    expect(aspNetJson.read(`/Date(${midnight}-0300)/`, 'UTC')).toEqual(date);
  });

  test('ticks of the first moment of the calendar', () => {
    const first = { year: 1, month: 1, day: 1 };
    expect(dotNetTicks.write(first, 'UTC')).toBe('0');
    expect(dotNetTicks.read('0', 'UTC')).toEqual(first);
  });
});

describe('decode, encode and form text', () => {
  test('empty, standard and unreadable values', () => {
    expect([null, undefined, ''].map((value) => decode(value))).toEqual(['', '', '']);
    expect(decode('2026-12-24')).toBe('2026-12-24');
    expect(decode('24/12/2026')).toBe('24/12/2026');
    expect(decode(12)).toBe('?');
    expect(decode('x', timestamp)).toBe('?');
    expect(decode(midnight, timestamp, 'UTC')).toBe('2026-12-24');
  });

  test('encode uses standard text and UTC by default', () => {
    expect(encode('2026-12-24')).toBe('2026-12-24');
    expect(encode('2026-12-24', timestamp)).toBe(midnight);
    expect(encode('', timestamp)).toBeNull();
  });

  test('the form receives text, or standard text for other outputs', () => {
    expect(formText(midnight, '2026-12-24')).toBe(String(midnight));
    expect(formText('24/12/2026', '2026-12-24')).toBe('24/12/2026');
    expect(formText(date, '2026-12-24')).toBe('2026-12-24');
    expect(formText(null, '')).toBe('');
  });

  test('values are compared by content', () => {
    expect(valueKey({ ...date })).toBe(valueKey({ ...date }));
    expect(valueKey(new Date(midnight))).toBe(valueKey(new Date(midnight)));
    expect(valueKey(null)).toBe('');
    expect(valueKey(5)).toBe('5');
  });
});

test('a moment outside the years of a date is not one', async () => {
  const { timestamp } = await import('../../src/formats/index');
  expect(timestamp.read(8.6e15, 'UTC')).toBeNull();
});
