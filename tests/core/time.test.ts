import { describe, expect, test, vi } from 'vitest';
import {
  checkWall,
  dayOfLimit,
  parseDateTimeFormat,
  partsOf,
  wholeDateTime,
} from '../../src/core/date-time';
import { isRuleReason } from '../../src/core/reading';
import { draftOf, timePicking } from '../../src/core/time';
import { displayPattern, displayStyle } from '../../src/formats/index';

const day = parseDateTimeFormat('dd/MM/yyyy HH:mm:ss');
const twelve = parseDateTimeFormat('dd/MM/yy hh:mm a', (year) => 2000 + year);

describe('the parts already typed', () => {
  test.each([
    ['', ''],
    ['24/12', ''],
    ['30/02/2026', ''],
    ['24/12/2026', '2026-12-24'],
    ['24/12/2026 14', '2026-12-24'],
    ['24/12/2026 24:00:00', '2026-12-24'],
    ['24/12/2026 14:60:00', '2026-12-24'],
    ['24/12/2026 14:30:05', '2026-12-24T14:30:05'],
  ])('of %s', (text, draft) => {
    expect(draftOf(text, day)).toBe(draft);
  });

  test('an hour that 12 do not have is not turned into another one', () => {
    const twelve = parseDateTimeFormat('dd/MM/yyyy hh:mm a');
    expect(draftOf('24/12/2026 13:00 PM', twelve)).toBe('2026-12-24');
    expect(draftOf('24/12/2026 00:00 AM', twelve)).toBe('2026-12-24');
  });

  test('with a short year and the half of the day', () => {
    const century = (year: number) => 2000 + year;
    expect(draftOf('24/12/26 02:30 PM', twelve, century)).toBe('2026-12-24T14:30:00');
    expect(draftOf('24/12/26 12:15 AM', twelve, century)).toBe('2026-12-24T00:15:00');
  });
});

describe('a date chosen by a picker', () => {
  const rules = { zone: 'America/New_York', min: '2026-03-01T12:00:00Z', max: '2026-11-30' };

  test('is judged by the day alone', () => {
    expect(checkWall('2026-02-28', rules)).toBe('before-min');
    expect(checkWall('2026-03-01', rules)).toBeNull();
    expect(checkWall('2026-12-01', rules)).toBe('after-max');
    expect(checkWall('2026-03-01', { ...rules, unavailableWeekdays: [0] })).toBe('unavailable');
    expect(checkWall('2026-03-02', { zone: 'UTC' })).toBeNull();
  });

  test('or with its time', () => {
    expect(checkWall('2026-03-08T02:30:00', rules)).toBe('impossible');
    expect(checkWall('2026-11-01T01:30:00', rules)).toBeNull();
    expect(checkWall('2026-11-01T01:30:00', { ...rules, repeatedTime: 'second' })).toBeNull();
  });

  test('limits become days of the zone', () => {
    expect(dayOfLimit(undefined, 'UTC')).toBeUndefined();
    expect(dayOfLimit('', 'UTC')).toBeUndefined();
    expect(dayOfLimit('2026-03-01', 'Asia/Tokyo')).toBe('2026-03-01');
    expect(dayOfLimit('2026-03-01T20:00:00Z', 'Asia/Tokyo')).toBe('2026-03-02');
    expect(dayOfLimit('soon', 'UTC')).toBeUndefined();
  });

  test('a day without time is written without time', () => {
    expect(wholeDateTime('UTC')('2026-12-24', day)).toBe('24/12/2026');
  });
});

describe('the time of a picker', () => {
  const picking = timePicking('America/Sao_Paulo', 0, day);
  const text = '31/01/2026 10:20:30';
  const value = '2026-01-31T10:20:30';

  test.each([
    [0, '2026-02-01T10:20:30'],
    [3, '2026-02-28T10:20:30'],
    [8, '2027-01-31T10:20:30'],
    [12, '2026-01-31T11:20:30'],
    [15, '2026-01-31T10:21:30'],
    [18, '2026-01-31T10:20:31'],
    [19, '2026-01-31T10:20:31'],
  ])('moves the part at %i', (caret, moved) => {
    expect(picking.move(value, text, caret, 1)).toBe(moved);
  });

  test('passes over skipped times, and stays in the hour on screen of a repeated one', () => {
    let shown = '2026-11-01T06:30:00Z';
    const wall = timePicking('America/New_York', 0, day, () => shown);
    expect(wall.move('2026-11-01T01:30:00', text, 15, 1)).toBe('2026-11-01T01:31:00-05:00');
    shown = '2026-11-01T05:30:00Z';
    expect(wall.move('2026-11-01T01:30:00', text, 15, 1)).toBe('2026-11-01T01:31:00-04:00');
    expect(wall.move('2027-03-14T01:59:00', text, 15, 1)).toBe('2027-03-14T03:00:00');
    expect(wall.move('2027-02-14T02:30:00', text, 3, 1)).toBe('2027-03-14T03:30:00');
  });

  test('moves nothing before the date and the time', () => {
    expect(picking.move('', '', 0, 1)).toBe('');
    expect(picking.move('2026-01-31', '31/01/2026', 0, 1)).toBe('');
  });

  test('moves the hour and the half of a 12 hour clock', () => {
    const half = timePicking('local', 15, twelve);
    const moved = (caret: number) => half.move(value, '31/01/26 10:20 AM', caret, 1);
    expect(moved(10)).toBe('2026-01-31T11:20:30');
    expect(moved(13)).toBe('2026-01-31T10:35:30');
    expect(moved(16)).toBe('2026-01-31T22:20:30');
  });

  test('now is in the zone, on the interval', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-24T17:37:00Z'));
    expect(timePicking('America/Sao_Paulo', 15, day).now()).toEqual({ H: 14, m: 30, s: 0 });
    expect(timePicking('local', 0, day).now().m).toBe(new Date().getMinutes());
    vi.useRealTimers();
  });

  test('its row asks for the time and tells when it is done', () => {
    const chosen = vi.fn();
    const done = vi.fn();
    const row = picking.row({ time: '10:20:00', locale: 'pt-BR', chosen, done });
    const input = row.querySelector('input')!;
    expect([row.textContent, input.value, input.step]).toEqual(['HoraConfirmar', '10:20', '60']);
    input.value = '';
    input.dispatchEvent(new Event('input'));
    input.value = '08:05';
    input.dispatchEvent(new Event('input'));
    expect(chosen.mock.calls).toEqual([['08:05:00']]);
    row.querySelector('button')!.click();
    expect(done).toHaveBeenCalled();
  });

  test('its wheels write the choice', () => {
    const [hour, minute] = picking.columns('en', { minute: 'Min' });
    const choice = { H: 0, m: 0, s: 9 };
    hour.write(choice, 23);
    minute.write(choice, 59);
    expect([hour.read(choice), minute.read(choice), minute.label]).toEqual([23, 59, 'Min']);
    expect(picking.write(choice)).toBe('23:59:00');
    const [, , half] = timePicking('UTC', 0, twelve).columns('es');
    half.write(choice, 0);
    expect([half.read(choice), choice.H, half.text(0), half.text(1)]).toEqual([0, 11, 'AM', 'PM']);
    const [short] = timePicking('UTC', 0, twelve).columns('en');
    short.write(choice, 12);
    expect([short.read(choice), choice.H]).toEqual([12, 0]);
    short.write(choice, 1);
    expect(choice.H).toBe(1);
    choice.H = 13;
    short.write(choice, 2);
    expect([choice.H, half.read(choice)]).toEqual([14, 1]);
  });
});

describe('a display with time', () => {
  const at = partsOf('2026-12-24T00:05:09');

  test('has tokens for it, which a date alone keeps as letters', () => {
    expect(displayPattern('HH:mm:ss hh a')(at)).toBe('00:05:09 12 AM');
    expect(displayPattern('a')({ ...at, hour: 12 })).toBe('PM');
    expect(displayPattern('a HH')({ year: 2026, month: 12, day: 24 })).toBe('a HH');
    expect(displayPattern('ss')({ year: 2026, month: 12, day: 24, hour: 1, minute: 2 })).toBe('00');
  });

  test('has a regional style with the time', () => {
    expect(displayStyle('short')(at, 'pt-BR')).toContain('00:05');
  });

  test('tells which refusals may end with other limits', () => {
    expect(isRuleReason('before-min')).toBe(true);
    expect(isRuleReason('impossible')).toBe(false);
  });
});
