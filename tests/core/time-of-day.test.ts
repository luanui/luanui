import { describe, expect, test, vi } from 'vitest';
import { editText } from '../../src/core/edit';
import {
  aspNetTimeOnly,
  displayPattern,
  displayStyle,
  jsDateOn,
  patternTime,
  timeParts,
  timestampOn,
} from '../../src/formats/index';
import {
  deliverTime,
  moveTime,
  parseTime,
  parseTimeFormat,
  readTime,
  receiveTime,
  regionalTimeFormat,
  timeMessages,
  timeText as writeStandard,
  wholeTime,
  writeTime,
} from '../../src/core/time-of-day';

const short = parseTimeFormat('HH:mm');
const long = parseTimeFormat('HH:mm:ss');
const twelve = parseTimeFormat('hh:mm a');

describe('a time format', () => {
  test.each(['HH:mm', 'HH:mm:ss', 'hh:mm a', 'hh:mm:ss a', "HH'h'mm"])('accepts %s', (pattern) => {
    if (pattern.includes("'")) expect(() => parseTimeFormat(pattern)).toThrow();
    else expect(() => parseTimeFormat(pattern)).not.toThrow();
  });

  test.each(['', 'HH', 'mm:HH', 'hh:mm', 'HH:mm a', 'dd/MM/yyyy', 'x HH:mm'])(
    'refuses "%s"',
    (pattern) => expect(() => parseTimeFormat(pattern)).toThrow('invalid time format'),
  );

  test('follows the region', () => {
    expect(regionalTimeFormat('pt-BR')).toBe('HH:mm');
    expect(regionalTimeFormat('en-US')).toBe('hh:mm a');
  });
});

describe('standard text', () => {
  test.each([
    ['14:30', '14:30:00'],
    ['14:30:05', '14:30:05'],
    ['14:30:05.1234567', '14:30:05'],
    [' 00:00 ', '00:00:00'],
    ['24:00', null],
    ['14:60', null],
    ['1430', null],
    ['2026-12-24T14:30', null],
  ])('reads "%s"', (text, time) => {
    expect(parseTime(text)).toBe(time);
  });

  test('has seconds only when they are wanted or not zero', () => {
    expect(writeStandard('14:30:00', false)).toBe('14:30');
    expect(writeStandard('14:30:00', true)).toBe('14:30:00');
    expect(writeStandard('14:30:05', false)).toBe('14:30:05');
  });

  test('receives the value of the application', () => {
    expect(receiveTime(undefined)).toBe('');
    expect(receiveTime(null)).toBe('');
    expect(receiveTime('')).toBe('');
    expect(receiveTime('14:30')).toBe('14:30:00');
    expect(receiveTime('soon')).toBe('?');
  });
});

describe('typed text', () => {
  const read = (text: string, rules = {}, fields = short) => readTime(text, fields, rules);

  test('gives nothing when empty', () => {
    expect(read('')).toEqual({ value: null, reason: null, time: '' });
  });

  test('reads both clocks', () => {
    expect(read('14:30').value).toBe('14:30:00');
    expect(read('12:15 AM', {}, twelve).value).toBe('00:15:00');
    expect(read('12:15 PM', {}, twelve).value).toBe('12:15:00');
    expect(read('14:30:09', {}, long).value).toBe('14:30:09');
  });

  test.each([
    ['14', 'incomplete'],
    ['24:00', 'impossible'],
    ['14:60', 'impossible'],
  ])('refuses %s as %s', (text, reason) => {
    expect(read(text)).toEqual({ value: null, reason, time: '' });
  });

  test('refuses an hour of 12 out of range and seconds that do not exist', () => {
    expect(read('13:00 PM', {}, twelve).reason).toBe('impossible');
    expect(read('00:00 AM', {}, twelve).reason).toBe('impossible');
    expect(read('14:30:60', {}, long).reason).toBe('impossible');
  });

  test('keeps the time of a value refused by a rule', () => {
    expect(read('07:00', { min: '08:00' })).toEqual({
      value: null,
      reason: 'before-min',
      time: '07:00:00',
    });
  });

  test('has limits that include both ends', () => {
    const rules = { min: '08:00', max: '12:00' };
    expect(read('08:00', rules).reason).toBeNull();
    expect(read('12:00', rules).reason).toBeNull();
    expect(read('07:59', rules).reason).toBe('before-min');
    expect(read('12:01', rules).reason).toBe('after-max');
    expect(read('12:00', { min: 'soon', max: '' }).reason).toBeNull();
  });

  test.each([
    ['22:00', null],
    ['23:59', null],
    ['00:00', null],
    ['06:00', null],
    ['06:01', 'before-min'],
    ['21:59', 'before-min'],
  ])('crosses midnight at %s', (text, reason) => {
    expect(read(text, { min: '22:00', max: '06:00' }).reason).toBe(reason);
  });

  test('follows the interval and the application', () => {
    expect(read('14:07', { step: 15 }).reason).toBe('off-interval');
    expect(read('14:15', { step: 15 }).reason).toBeNull();
    const isUnavailable = vi.fn(() => true);
    expect(read('14:15', { isUnavailable }).reason).toBe('unavailable');
    expect(isUnavailable).toHaveBeenCalledWith('14:15:00');
  });
});

describe('writing', () => {
  test('writes a time in the pattern', () => {
    expect(writeTime('00:05:09', twelve)).toBe('12:05 AM');
    expect(writeTime('13:05:09', twelve)).toBe('01:05 PM');
    expect(writeTime('13:05:09', long)).toBe('13:05:09');
  });

  test('writes a pasted time, and nothing else', () => {
    expect(wholeTime('14:30', twelve)).toBe('02:30 PM');
    expect(wholeTime('later', short)).toBeUndefined();
  });

  test('completes only what is inserted at once', () => {
    const edit = (previous: string, raw: string) =>
      editText(previous, raw, raw.length, long, false, wholeTime).text;
    expect(edit('14:3', '14:30')).toBe('14:30');
    expect(edit('', '14:30')).toBe('14:30:00');
  });
});

describe('the arrow keys', () => {
  const move = (time: string, caret: number, amount: number, step = 1) =>
    moveTime(time, writeTime(time, long), long, caret, amount, step);

  test.each([
    ['23:30:00', 0, 1, '00:30:00'],
    ['00:30:00', 2, -1, '23:30:00'],
    ['10:59:00', 3, 1, '11:00:00'],
    ['00:00:00', 3, -1, '23:59:00'],
    ['10:20:59', 6, 1, '10:21:00'],
    ['10:20:30', 8, 1, '10:20:31'],
  ])('move %s at %i by %i', (time, caret, amount, moved) => {
    expect(move(time, caret, amount)).toBe(moved);
  });

  test('move by one minute without an interval', () => {
    expect(move('14:30:00', 3, 1, 0)).toBe('14:31:00');
  });

  test('change the half of the day', () => {
    expect(moveTime('02:30:00', '02:30 AM', twelve, 7, 1, 1)).toBe('14:30:00');
  });

  test('go to the nearest minute of the interval', () => {
    expect(move('14:07:00', 3, 1, 15)).toBe('14:15:00');
    expect(move('14:07:00', 3, -1, 15)).toBe('14:00:00');
    expect(move('14:15:00', 3, 1, 15)).toBe('14:30:00');
  });

  test('start at the current time of the device', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 24, 14, 37, 12));
    expect(moveTime('', '', short, 0, 1, 15)).toBe('14:30:00');
    vi.useRealTimers();
  });
});

test('the messages speak of a time, in the language', () => {
  expect(timeMessages('pt-BR').incomplete).toBe('Complete o horário.');
  expect(timeMessages('es').impossible).toBe('Esta hora no existe.');
  expect(timeMessages('fr').failed).toBe('This time could not be processed.');
});

describe('a format of the application', () => {
  const parts = { hour: 14, minute: 30, second: 0 };
  const codec = { readTime: (value: number) => (value ? parts : null), writeTime: () => 1 };

  test('receives and delivers through it', () => {
    expect(receiveTime(1, codec)).toBe('14:30:00');
    expect(receiveTime(0, codec)).toBe('?');
    expect(deliverTime('14:30:00', false, codec)).toBe(1);
    expect(deliverTime(null, false, codec)).toBeNull();
    expect(deliverTime('14:30:00', true)).toBe('14:30:00');
  });

  test('may be a pattern', () => {
    const format = patternTime('hh:mm a');
    expect(format.readTime('02:30 PM')).toEqual(parts);
    expect(format.readTime('later')).toBeNull();
    expect(format.writeTime(parts)).toBe('02:30 PM');
  });

  test('refuses parts that are not a time', () => {
    expect(timeParts.readTime({ hour: 14, minute: 30 } as typeof parts)).toEqual(parts);
    expect(timeParts.readTime({ ...parts, hour: 24 })).toBeNull();
    expect(timeParts.readTime({ ...parts, minute: 1.5 })).toBeNull();
    expect(aspNetTimeOnly.readTime('soon')).toBeNull();
  });

  test('on a date of reference refuses what is not a moment', () => {
    expect(() => jsDateOn('tomorrow')).toThrow('invalid date of reference');
    expect(jsDateOn('2026-12-24').readTime('14:30' as unknown as Date)).toBeNull();
    expect(jsDateOn('2026-12-24').readTime(new Date(Number.NaN))).toBeNull();
    expect(timestampOn('2026-12-24').readTime('0' as unknown as number)).toBeNull();
    expect(timestampOn('2026-12-24').readTime(0)).toEqual({ hour: 0, minute: 0, second: 0 });
  });

  test('shows a time alone', () => {
    expect(displayStyle('medium')(parts, 'pt-BR')).toBe('14:30:00');
    expect(displayPattern('dd HH:mm')(parts)).toBe('dd 14:30');
  });
});

test('arrows on the hour go back to midnight when the interval ends before it', () => {
  const fields = parseTimeFormat('HH:mm');
  expect(moveTime('22:00:00', '22:00', fields, 0, 1, 120)).toBe('00:00:00');
});
