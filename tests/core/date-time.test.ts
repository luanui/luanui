import { describe, expect, test } from 'vitest';
import type { MomentCodec } from '../../src/core/codec';
import {
  deliver,
  type DateTimeRules,
  momentOfText,
  parseDateTimeFormat,
  readDateTime,
  readMoment,
  receive,
  wholeDateTime,
  zoneName,
  regionalDateTimeFormat,
  wallOf,
  writeDateTime,
} from '../../src/core/date-time';
import { editText, isoDate } from '../../src/core/edit';
import { momentsOf } from '../../src/core/zone';
import {
  aspNetDateTime,
  aspNetDateTimeOffset,
  aspNetJson,
  dateParts,
  dotNetTicks,
  jsDate,
  timestamp,
  timestampSeconds,
} from '../../src/formats/index';

const at = (hour: number, minute = 0) => Date.UTC(2026, 11, 24, hour, minute);
const wall = (year: number, month: number, day: number, hour: number, minute: number) => ({
  year,
  month,
  day,
  hour,
  minute,
  second: 0,
});

describe('a reading of the clock as a moment', () => {
  test.each([
    ['UTC', 14],
    ['America/Sao_Paulo', 17],
    ['America/New_York', 19],
    ['Asia/Tokyo', 5],
    ['Pacific/Honolulu', 24],
  ])('in %s', (zone, hour) => {
    expect(momentsOf(wall(2026, 12, 24, 14, 30), zone)).toEqual([at(hour, 30)]);
  });

  test('in a zone with half an hour of difference', () => {
    expect(momentsOf(wall(2026, 12, 24, 14, 30), 'Asia/Kolkata')).toEqual([at(9)]);
  });

  test('of the device', () => {
    const moments = momentsOf(wall(2026, 12, 24, 14, 30), 'local');
    expect(moments).toEqual([new Date(2026, 11, 24, 14, 30).getTime()]);
  });

  test('skipped by a clock change has none', () => {
    expect(momentsOf(wall(2026, 3, 8, 2, 30), 'America/New_York')).toEqual([]);
    expect(momentsOf(wall(2018, 11, 4, 0, 30), 'America/Sao_Paulo')).toEqual([]);
  });

  test('repeated by a clock change has two, the earlier one first', () => {
    expect(momentsOf(wall(2026, 11, 1, 1, 30), 'America/New_York')).toEqual([
      Date.UTC(2026, 10, 1, 5, 30),
      Date.UTC(2026, 10, 1, 6, 30),
    ]);
  });

  test('and back', () => {
    expect(wallOf(at(17, 30), 'America/Sao_Paulo')).toBe('2026-12-24T14:30:00');
    expect(wallOf(at(3), 'Asia/Tokyo')).toBe('2026-12-24T12:00:00');
  });
});

describe('patterns with time', () => {
  const kinds = (pattern: string) => parseDateTimeFormat(pattern).map((field) => field.kind);

  test('are read in any order of the date, followed by the time', () => {
    expect(kinds('dd/MM/yyyy HH:mm')).toEqual(['d', 'M', 'y', 'H', 'm']);
    expect(kinds('MM/dd/yyyy hh:mm:ss a')).toEqual(['M', 'd', 'y', 'h', 'm', 's', 'a']);
  });

  test.each([
    'dd/MM/yyyy',
    'dd/MM/yyyy HH',
    'dd/MM/yyyy hh:mm',
    'dd/MM/yyyy HH:mm a',
    'dd/dd/yyyy HH:mm',
    'HH:mm',
  ])('refuse %s', (pattern) => {
    expect(() => parseDateTimeFormat(pattern)).toThrow(/format/);
  });

  test('need a rule for short years', () => {
    expect(() => parseDateTimeFormat('dd/MM/yy HH:mm')).toThrow(/resolveYear/);
    expect(parseDateTimeFormat('dd/MM/yy HH:mm', (year) => 2000 + year)).toHaveLength(5);
  });

  test('follow the region', () => {
    expect(regionalDateTimeFormat('pt-BR')).toBe('dd/MM/yyyy HH:mm');
    expect(regionalDateTimeFormat('en-US')).toBe('MM/dd/yyyy hh:mm a');
  });

  test('write a reading of the clock', () => {
    const write = (value: string, pattern: string) =>
      writeDateTime(value, parseDateTimeFormat(pattern));
    expect(write('2026-12-24T14:05:09', 'dd/MM/yyyy HH:mm')).toBe('24/12/2026 14:05');
    expect(write('2026-12-24T14:05:09', 'MM/dd/yyyy hh:mm:ss a')).toBe('12/24/2026 02:05:09 PM');
    expect(write('2026-12-24T00:15:00', 'MM/dd/yyyy hh:mm a')).toBe('12/24/2026 12:15 AM');
  });
});

describe('typing a date with time', () => {
  const fields = parseDateTimeFormat('dd/MM/yyyy HH:mm');
  const twelve = parseDateTimeFormat('dd/MM/yyyy hh:mm a');
  const type = (keys: string, format = fields) => {
    let text = '';
    let caret = 0;
    for (const key of keys) {
      const raw = text.slice(0, caret) + key + text.slice(caret);
      ({ text, caret } = editText(text, raw, caret + 1, format, false, isoDate));
    }
    return text;
  };
  const erase = (text: string, caret: number, format = fields) =>
    editText(text, text.slice(0, caret - 1) + text.slice(caret), caret - 1, format, false, isoDate)
      .text;

  test('adds every separator', () => {
    expect(type('241220261430')).toBe('24/12/2026 14:30');
    expect(type('1/2/2026 9:5')).toBe('01/02/2026 09:5');
  });

  test('takes the half of the day from a letter', () => {
    expect(type('241220260230p', twelve)).toBe('24/12/2026 02:30 PM');
    expect(type('241220260230 am', twelve)).toBe('24/12/2026 02:30 AM');
    expect(type('2412202602 3p', twelve)).toBe('24/12/2026 02:03 PM');
    expect(type('p', twelve)).toBe('');
    const full = '24/12/2026 02:30 PM';
    expect(editText(full, full + 'a', 20, twelve, false, isoDate).text).toBe('24/12/2026 02:30 AM');
  });

  test('erases the half of the day as one', () => {
    expect(erase('24/12/2026 02:30 PM', 19, twelve)).toBe('24/12/2026 02:30');
    expect(erase('24/12/2026 14:30', 16)).toBe('24/12/2026 14:3');
    expect(erase('24/12/2026 14:30', 14)).toBe('24/12/2026 1:30');
  });
});

describe('what the text means', () => {
  const fields = parseDateTimeFormat('dd/MM/yyyy HH:mm');
  const read = (text: string, rules: Partial<DateTimeRules> = {}) =>
    readDateTime(text, fields, { zone: 'America/Sao_Paulo', ...rules });
  const good = (moment: number) => ({ moment, reason: null, ambiguous: false });
  const bad = (reason: string) => ({ moment: null, reason, ambiguous: false });

  test('is a moment in the zone of the screen', () => {
    expect(read('24/12/2026 14:30')).toEqual(good(at(17, 30)));
    expect(read('')).toEqual({ moment: null, reason: null, ambiguous: false });
  });

  test('is never completed with midnight', () => {
    expect(read('24/12/2026')).toEqual(bad('incomplete'));
    expect(read('24/12/2026 14')).toEqual(bad('incomplete'));
  });

  test.each(['30/02/2026 10:00', '24/12/2026 24:00', '24/12/2026 10:60', '24/12/2026 99:00'])(
    'refuses %s',
    (text) => {
      expect(read(text)).toEqual(bad('impossible'));
    },
  );

  test('refuses an hour beyond the 12 of its half', () => {
    const twelve = parseDateTimeFormat('dd/MM/yyyy hh:mm a');
    const at12 = (text: string) => readDateTime(text, twelve, { zone: 'UTC' });
    expect(at12('24/12/2026 13:00 PM')).toEqual(bad('impossible'));
    expect(at12('24/12/2026 00:00 AM')).toEqual(bad('impossible'));
    expect(at12('24/12/2026 12:15 AM')).toEqual(good(at(0, 15)));
    expect(at12('24/12/2026 12:15 PM')).toEqual(good(at(12, 15)));
  });

  test('refuses a time skipped by the clock', () => {
    expect(read('08/03/2026 02:30', { zone: 'America/New_York' })).toEqual(bad('impossible'));
  });

  test('tells a repeated time, using the first unless asked', () => {
    const repeated = (rules: Partial<DateTimeRules>) =>
      read('01/11/2026 01:30', { zone: 'America/New_York', ...rules });
    expect(repeated({})).toEqual({
      moment: Date.UTC(2026, 10, 1, 5, 30),
      reason: null,
      ambiguous: true,
    });
    expect(repeated({ repeatedTime: 'second' }).moment).toBe(Date.UTC(2026, 10, 1, 6, 30));
  });

  test('applies limits given as moments or as whole days', () => {
    expect(read('24/12/2026 14:29', { min: '2026-12-24T17:30:00Z' })).toEqual(bad('before-min'));
    expect(read('24/12/2026 14:30', { min: '2026-12-24T17:30:00Z' }).reason).toBeNull();
    expect(read('24/12/2026 14:31', { max: '2026-12-24T14:30:00-03:00' })).toEqual(
      bad('after-max'),
    );
    expect(read('24/12/2026 00:00', { min: '2026-12-24', max: '2026-12-24' }).reason).toBeNull();
    expect(read('24/12/2026 23:59', { max: '2026-12-24' }).reason).toBeNull();
    expect(read('23/12/2026 23:59', { min: '2026-12-24' })).toEqual(bad('before-min'));
    expect(read('25/12/2026 00:00', { max: '2026-12-24' })).toEqual(bad('after-max'));
  });

  test('applies the interval, the weekdays and the function of the application', () => {
    expect(read('24/12/2026 14:07', { step: 15 })).toEqual(bad('off-interval'));
    expect(read('24/12/2026 14:45', { step: 15 }).reason).toBeNull();
    expect(read('24/12/2026 14:45', { unavailableWeekdays: [4] })).toEqual(bad('unavailable'));
    const lunch = (value: string) => value.slice(11, 13) === '12';
    expect(read('24/12/2026 12:00', { isUnavailable: lunch })).toEqual(bad('unavailable'));
    expect(read('24/12/2026 13:00', { isUnavailable: lunch }).reason).toBeNull();
  });

  test('keeps the moment received from the application', () => {
    const second = Date.UTC(2026, 10, 1, 6, 30, 15);
    expect(readMoment(second, { zone: 'America/New_York' })).toEqual({
      moment: second,
      reason: null,
      ambiguous: true,
    });
    expect(readMoment(at(17, 7), { zone: 'UTC', step: 15 })).toEqual(bad('off-interval'));
  });
});

describe('a moment written as text', () => {
  test('carries its offset, or belongs to the zone given', () => {
    expect(momentOfText('2026-12-24T17:30:00Z', 'Asia/Tokyo')).toBe(at(17, 30));
    expect(momentOfText('2026-12-24T14:30:00.000-03:00', 'UTC')).toBe(at(17, 30));
    expect(momentOfText('2026-12-24 14:30', 'America/Sao_Paulo')).toBe(at(17, 30));
  });

  test.each(['2026-12-24', '2026-02-30T10:00Z', '2026-12-24T24:00Z', 'tomorrow', 5])(
    'refuses %s',
    (text) => {
      expect(momentOfText(text, 'UTC')).toBeNull();
    },
  );

  test('refuses a time the zone skips', () => {
    expect(momentOfText('2026-03-08T02:30', 'America/New_York')).toBeNull();
  });
});

describe('formats of a date with time', () => {
  const moment = at(17, 30);

  test.each([
    ['aspNetDateTime', aspNetDateTime, '2026-12-24T17:30:00Z'],
    ['aspNetDateTimeOffset', aspNetDateTimeOffset, '2026-12-24T17:30:00+00:00'],
    ['aspNetJson', aspNetJson, `/Date(${moment})/`],
    ['dotNetTicks', dotNetTicks, `${moment + 62_135_596_800_000}0000`],
    ['timestamp', timestamp, moment],
    ['timestampSeconds', timestampSeconds, moment / 1000],
    ['jsDate', jsDate, new Date(moment)],
  ])('%s writes and reads a moment', (_, codec, written) => {
    const format = codec as MomentCodec<unknown>;
    expect(format.writeMoment(moment, 'UTC')).toEqual(written);
    expect(format.readMoment(written, 'UTC')).toBe(moment);
    expect(format.readMoment('x', 'UTC')).toBeNull();
  });

  test('separate parts follow the zone', () => {
    const parts = { ...wall(2026, 12, 24, 14, 30) };
    expect(dateParts.writeMoment(moment, 'America/Sao_Paulo')).toEqual(parts);
    expect(dateParts.readMoment(parts, 'America/Sao_Paulo')).toBe(moment);
    for (const wrong of [{}, { ...parts, hour: 24 }, { ...parts, minute: 60 }]) {
      expect(dateParts.readMoment(wrong, 'UTC')).toBeNull();
    }
    expect(dateParts.readMoment(wall(2026, 3, 8, 2, 30), 'America/New_York')).toBeNull();
  });

  test('the text carries the offset of the zone', () => {
    expect(aspNetDateTimeOffset.writeMoment(moment, 'America/Sao_Paulo')).toBe(
      '2026-12-24T14:30:00-03:00',
    );
    expect(deliver(moment, undefined, 'Asia/Kolkata')).toBe('2026-12-24T23:00:00+05:30');
    expect(aspNetDateTime.writeMoment(moment, 'Asia/Tokyo')).toBe('2026-12-25T02:30:00');
  });

  test('a moment beyond what JavaScript holds is refused', () => {
    expect(timestamp.readMoment(9e15, 'UTC')).toBeNull();
  });

  test('ticks count from year 1', () => {
    expect(dotNetTicks.writeMoment(-62_135_596_800_000, 'UTC')).toBe('0');
  });
});

describe('values of the application', () => {
  test('become a moment in UTC, and one that cannot be read is marked', () => {
    expect(receive(undefined)).toBe('');
    expect(receive('')).toBe('');
    expect(receive('2026-12-24T14:30:00-03:00')).toBe('2026-12-24T17:30:00.000Z');
    expect(receive(at(17), timestamp)).toBe('2026-12-24T17:00:00.000Z');
    expect(receive('nothing')).toBe('?');
    expect(receive(9e15, timestamp)).toBe('?');
    expect(receive(Number.NaN, { readMoment: () => Number.NaN, writeMoment: () => 0 })).toBe('?');
  });

  test('are delivered in the output format and zone', () => {
    expect(deliver(null)).toBeNull();
    expect(deliver(at(17, 30))).toBe('2026-12-24T17:30:00Z');
    expect(deliver(at(17, 30), undefined, 'America/Sao_Paulo')).toBe('2026-12-24T14:30:00-03:00');
    expect(deliver(at(17, 30), timestamp, 'UTC')).toBe(at(17, 30));
    // An old offset has seconds, which the text cannot write, but it stays the same moment.
    const old = Date.parse('1900-06-01T15:00:00Z');
    expect(deliver(old, undefined, 'America/Sao_Paulo')).toBe('1900-06-01T11:54:00-03:06');
  });

  test('a pasted text is written in the pattern of the field', () => {
    const fields = parseDateTimeFormat('dd/MM/yyyy HH:mm');
    const whole = wholeDateTime('America/Sao_Paulo');
    expect(whole('2026-12-24T17:30Z', fields)).toBe('24/12/2026 14:30');
    expect(whole('24', fields)).toBeUndefined();
  });

  test('the zone of the device is given by its name', () => {
    expect(zoneName('UTC')).toBe('UTC');
    expect(zoneName('local')).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
  });

  test('a limit that cannot be read limits nothing', () => {
    const fields = parseDateTimeFormat('dd/MM/yyyy HH:mm');
    const rules = { zone: 'UTC', min: 'soon', max: 'later' };
    expect(readDateTime('24/12/2026 10:00', fields, rules).reason).toBeNull();
  });

  test('a short year follows the rule given', () => {
    const fields = parseDateTimeFormat('dd/MM/yy HH:mm', (year) => 2000 + year);
    const rules = { zone: 'UTC', resolveYear: (year: number) => 2000 + year };
    expect(readDateTime('24/12/26 10:00', fields, rules).moment).toBe(at(10));
  });
});
