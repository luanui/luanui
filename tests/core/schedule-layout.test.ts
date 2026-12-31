import { afterEach, describe, expect, test, vi } from 'vitest';
import { createClock } from '../../src/schedule/clock';
import {
  firstDayOf,
  isWorked,
  lanesOf,
  minutesOf,
  placeOf,
  weekOf,
} from '../../src/schedule/layout';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('the places of a schedule', () => {
  test('give a lane to each of what overlaps, and the width back after it', () => {
    const spans = [
      { from: 60, to: 120 },
      { from: 0, to: 30 },
      { from: 60, to: 180 },
      { from: 120, to: 150 },
    ];
    expect(lanesOf(spans)).toEqual([
      { lane: 1, lanes: 2 },
      { lane: 0, lanes: 1 },
      { lane: 0, lanes: 2 },
      { lane: 1, lanes: 2 },
    ]);
    expect(lanesOf([])).toEqual([]);
  });

  test('keep to the visible hours, and tall enough', () => {
    const visible = { from: 480, to: 1080 };
    expect(placeOf(540, 545, visible, 20)).toEqual({
      from: 540,
      to: 560,
      before: false,
      after: false,
    });
    expect(placeOf(0, 60, visible, 20)).toMatchObject({ from: 480, to: 500, before: true });
    expect(placeOf(1200, 1300, visible, 20)).toMatchObject({ from: 1060, to: 1080, after: true });
  });

  test('know what is worked and where a week starts', () => {
    const hours = { 2: { start: '08:00', end: '24:00' } };
    expect(minutesOf('24:00')).toBe(1440);
    expect(isWorked({ from: 480, to: 1440 }, hours, 2)).toBe(true);
    expect(isWorked({ from: 450, to: 480 }, hours, 2)).toBe(false);
    expect(isWorked({ from: 480, to: 510 }, hours)).toBe(false);
    expect(isWorked({ from: 0, to: 30 })).toBe(true);
    expect(weekOf('2027-01-05', 1)[0]).toBe('2027-01-04');
    expect(weekOf('2027-01-03', 0)).toHaveLength(7);
    expect(weekOf('2027-01-03', 1)[0]).toBe('2026-12-28');
  });

  test('follow the region, also in browsers that do not say', () => {
    const region = Intl.Locale.prototype as unknown as Record<string, unknown>;
    const names = ['getWeekInfo', 'weekInfo'];
    const kept = names.map((name) => Object.getOwnPropertyDescriptor(region, name));
    const give = (name: string, value: unknown) =>
      Object.defineProperty(region, name, { configurable: true, value });
    give('getWeekInfo', () => ({ firstDay: 7 }));
    expect(firstDayOf('pt-PT')).toBe(0);
    give('getWeekInfo', undefined);
    give('weekInfo', { firstDay: 1 });
    expect(firstDayOf('en-US')).toBe(1);
    give('weekInfo', undefined);
    expect([firstDayOf('en-US'), firstDayOf('fr-FR')]).toEqual([0, 1]);
    names.forEach((name, index) => {
      delete region[name];
      if (kept[index]) Object.defineProperty(region, name, kept[index]!);
    });
  });

  test('turn readings of the clock into moments, with its changes', () => {
    const clock = createClock('America/New_York');
    const reading = (text: string) => Date.parse(`${text}Z`);
    const moment = (text: string, second?: boolean) => {
      const found = clock.moment(reading(text), second);
      return found === null ? null : new Date(found).toISOString().slice(11, 16);
    };
    expect(moment('2027-01-05T09:00')).toBe('14:00');
    expect(moment('2027-03-14T01:30')).toBe('06:30');
    expect(moment('2027-03-14T02:30')).toBeNull();
    expect(moment('2027-11-07T01:30')).toBe('05:30');
    expect(moment('2027-11-07T01:30', true)).toBe('06:30');
    expect(clock.wall(Date.parse('2027-01-05T14:00:00Z'))).toBe(reading('2027-01-05T09:00'));
    // The first and last readings in a time, which a clock that goes back shows out of order.
    const span = (start: string, end: string) => clock.span(Date.parse(start), Date.parse(end));
    expect(span('2027-11-07T05:30:00Z', '2027-11-07T06:15:00Z')).toEqual({
      from: reading('2027-11-07T01:00'),
      to: reading('2027-11-07T02:00'),
    });
    expect(span('2027-01-05T14:00:00Z', '2027-01-05T14:00:00Z')).toEqual({
      from: reading('2027-01-05T09:00'),
      to: reading('2027-01-05T09:00'),
    });
  });
});
