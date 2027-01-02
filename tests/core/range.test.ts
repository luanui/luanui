import { describe, expect, test, vi } from 'vitest';
import {
  deliverSide,
  judgeRange,
  judgeSide,
  partsOfSide,
  type RangeConfig,
  rangeMessages,
  rangePicking,
  rangeTexts,
  readSide,
  receiveRange,
  shownContext,
  standardSide,
  writeSide,
  keptSide,
  rewriteSide,
} from '../../src/core/range';
import { aspNetDateTime, dateParts, isoDate, jsDate, timestamp } from '../../src/formats/index';
import '../../src/styles/theme.css';
import '../../src/styles/date-input.css';
import '../../src/styles/date-range.css';

const dates: RangeConfig = { withTime: false, format: 'dd/MM/yyyy', zone: 'UTC' };
const times: RangeConfig = {
  withTime: true,
  format: 'dd/MM/yyyy HH:mm',
  zone: 'America/Sao_Paulo',
};
const moments = { ...dates, valueFormat: timestamp, outputFormat: timestamp };

describe('one side', () => {
  test('tells a display format the settings, and the moment of a side with time', () => {
    const moment = Date.parse('2026-01-10T12:00:00Z');
    expect(shownContext('2026-01-10', dates)).toEqual({ format: dates.format });
    expect(shownContext('2026-01-10T12:00:00Z', times)).toEqual({
      format: times.format,
      displayZone: times.zone,
      moment,
    });
  });

  test('reads dates, keeping what is complete when a rule refuses it', () => {
    expect(readSide('10/01/2026', dates)).toMatchObject({ value: '2026-01-10', reason: null });
    expect(readSide('10/01', dates)).toMatchObject({ value: '', reason: 'incomplete', draft: '' });
    expect(readSide('10/01/2026', { ...dates, max: '2026-01-01' })).toMatchObject({
      value: '',
      reason: 'after-max',
      draft: '2026-01-10',
    });
  });

  test('reads times in the zone of the screen, and moments with an offset as they are', () => {
    expect(readSide('24/12/2026 14:30', times)).toMatchObject({
      value: '2026-12-24T17:30:00.000Z',
      draft: '2026-12-24T14:30:00',
    });
    expect(readSide('2026-12-24T17:30:00Z', times).value).toBe('2026-12-24T17:30:00.000Z');
    expect(readSide('24/12/2026', times)).toMatchObject({ value: '', reason: 'incomplete' });
  });

  test('writes the text of a value', () => {
    expect(writeSide('', dates)).toBe('');
    expect(writeSide('2026-01-10', dates)).toBe('10/01/2026');
    expect(writeSide('2026-12-24T17:30:00Z', times)).toBe('24/12/2026 14:30');
  });

  test('judges a value of the application and keeps it', () => {
    expect(judgeSide('', dates)).toMatchObject({ value: '', reason: null });
    expect(judgeSide('2026-01-10', { ...dates, min: '2026-02-01' })).toMatchObject({
      value: '2026-01-10',
      reason: 'before-min',
    });
    expect(judgeSide('2026-12-24T17:30:00Z', times)).toMatchObject({
      reason: null,
      draft: '2026-12-24T14:30:00',
      ambiguous: false,
    });
  });

  test('has parts to be shown', () => {
    expect(partsOfSide('2026-01-10', dates)).toEqual({ year: 2026, month: 1, day: 10 });
    expect(partsOfSide('2026-12-24T17:30:00Z', times)).toMatchObject({ day: 24, hour: 14 });
  });
});

describe('the value of the application', () => {
  test('is empty, unreadable or has two sides', () => {
    for (const empty of [undefined, null, '']) {
      expect(receiveRange(empty, dates)).toEqual(['', '']);
    }
    expect(receiveRange('January', dates)).toEqual(['?', '?']);
    expect(receiveRange({ start: '2026-01-01', end: null }, dates)).toEqual(['2026-01-01', '']);
    expect(receiveRange({ start: 'soon', end: '2026-01-01' }, dates)).toEqual(['?', '?']);
    expect(receiveRange({}, times)).toEqual(['', '']);
  });

  test('takes an end moment as the start of the next day, unless said otherwise', () => {
    const value = { start: Date.parse('2026-01-01'), end: Date.parse('2026-02-01') };
    expect(receiveRange(value, moments)).toEqual(['2026-01-01', '2026-01-31']);
    expect(receiveRange(value, { ...moments, endMoment: 'start-of-day' })).toEqual([
      '2026-01-01',
      '2026-02-01',
    ]);
    expect(receiveRange({ start: value.start, end: 'later' }, moments)).toEqual(['?', '?']);
  });

  test('keeps days where the format is of days', () => {
    const value = {
      start: { year: 2026, month: 1, day: 1 },
      end: { year: 2026, month: 1, day: 2 },
    };
    expect(receiveRange(value, { ...dates, valueFormat: dateParts })).toEqual([
      '2026-01-01',
      '2026-01-02',
    ]);
  });
});

describe('what is delivered', () => {
  const end = (config: Partial<RangeConfig>) =>
    deliverSide('2026-01-31', 'end', { ...moments, ...config });

  test('has an end moment as chosen', () => {
    expect(deliverSide('', 'end', dates)).toBeNull();
    expect(deliverSide('2026-01-31', 'end', dates)).toBe('2026-01-31');
    expect(deliverSide('2026-01-31', 'start', moments)).toBe(Date.parse('2026-01-31'));
    expect(end({})).toBe(Date.parse('2026-02-01'));
    expect(end({ endMoment: 'last-instant' })).toBe(Date.parse('2026-02-01') - 1);
    expect(end({ endMoment: 'start-of-day' })).toBe(Date.parse('2026-01-31'));
    expect(end({ outputFormat: dateParts })).toEqual({ year: 2026, month: 1, day: 31 });
    expect(end({ outputFormat: isoDate })).toBe('2026-01-31');
    expect(end({ outputFormat: aspNetDateTime, outputZone: 'America/Sao_Paulo' })).toBe(
      '2026-02-01T00:00:00',
    );
  });

  test('has moments in the format and zone asked', () => {
    const at = '2026-12-24T17:30:00.000Z';
    expect(deliverSide(at, 'end', times)).toBe('2026-12-24T17:30:00Z');
    expect(deliverSide(at, 'end', { ...times, outputFormat: jsDate })).toEqual(new Date(at));
  });

  test('has a standard text for a form', () => {
    expect(standardSide('2026-01-01', dates)).toBe('2026-01-01');
    expect(standardSide('', times)).toBe('');
    expect(standardSide('2026-12-24T17:30:00.000Z', times)).toBe('2026-12-24T17:30:00Z');
    expect(standardSide('2026-12-24T17:30:00.000Z', { ...times, outputZone: 'Asia/Tokyo' })).toBe(
      '2026-12-25T02:30:00+09:00',
    );
  });
});

describe('a period', () => {
  const judge = (start: string, end: string, config: Partial<RangeConfig> = {}) =>
    judgeRange(start, end, { ...dates, ...config });

  test('has its end after its start', () => {
    expect(judge('2026-01-02', '2026-01-01')).toBe('wrong-order');
    expect(judge('2026-01-01', '2026-01-01')).toBeNull();
    const at = '2026-01-01T10:00:00Z';
    expect(judgeRange(at, at, times)).toBe('wrong-order');
    expect(judgeRange(at, '2026-01-01T10:01:00Z', times)).toBeNull();
  });

  test('counts the first and the last day', () => {
    expect(judge('2026-01-01', '2026-01-03', { minDays: 4 })).toBe('too-short');
    expect(judge('2026-01-01', '2026-01-03', { maxDays: 2 })).toBe('too-long');
    expect(judge('2026-01-01', '2026-01-03', { minDays: 3, maxDays: 3 })).toBeNull();
  });

  test('does not cross unavailable days, unless allowed', () => {
    const isUnavailable = (date: string) => date === '2026-01-03';
    expect(judge('2026-01-01', '2026-01-05', { isUnavailable })).toBe('unavailable');
    expect(judge('2026-01-03', '2026-01-04', { isUnavailable })).toBeNull();
    expect(judge('2026-01-01', '2026-01-05', { isUnavailable, allowUnavailable: true })).toBeNull();
    expect(judge('2026-01-02', '2026-01-05', { unavailableWeekdays: [6] })).toBe('unavailable');
    expect(judge('2026-01-05', '2026-01-07', { unavailableWeekdays: [6] })).toBeNull();
  });

  test('with time, only weekdays count in between', () => {
    const config = { ...times, zone: 'UTC', isUnavailable: () => true };
    const start = '2026-01-02T10:00:00Z';
    const end = '2026-01-05T10:00:00Z';
    expect(judgeRange(start, end, config)).toBeNull();
    expect(judgeRange(start, end, { ...config, unavailableWeekdays: [6] })).toBe('unavailable');
  });

  test('has its texts in the language', () => {
    expect(rangeTexts('pt-BR').start).toBe('Início');
    expect(rangeTexts('es').end).toBe('Fin');
    expect(rangeMessages('en')['wrong-order']).toBe('The end must come after the start.');
  });
});

describe('choosing both dates', () => {
  const calendar = () => {
    const box = document.createElement('div');
    for (let day = 1; day <= 9; day++) {
      const cell = box.appendChild(document.createElement('div'));
      cell.appendChild(document.createElement('button')).dataset.date = `2026-01-0${day}`;
    }
    return box;
  };
  const marked = (box: HTMLElement, selector: string) =>
    [...box.querySelectorAll<HTMLElement>(`${selector} button`)].map((day) =>
      Number(day.dataset.date!.slice(-1)),
    );
  const paint = (box: HTMLElement, range: ReturnType<typeof rangePicking>) =>
    box
      .querySelectorAll<HTMLElement>('button')
      .forEach((day) => range.mark(day.parentElement!, day.dataset.date!));

  const labels = { start: 'Start', end: 'End' };
  const choosing = (side: 'start' | 'end', from: string, to: string) => {
    const range = rangePicking(side);
    range.update(from, to, labels);
    range.reset();
    return range;
  };

  test('takes the start and then the end', () => {
    const range = choosing('start', '2026-01-02', '2026-01-05');
    const box = calendar();
    paint(box, range);
    expect(marked(box, '[data-between]')).toEqual([3, 4]);
    expect(marked(box, '[aria-selected="true"]')).toEqual([2, 5]);
    range.preview(box, '2026-01-09');
    expect(range.title()).toBe('Start');

    expect(range.pick('2026-01-04')).toBe('');
    expect(range.from()).toBe('2026-01-04');
    expect(range.title()).toBe('End');
    range.preview(box, '2026-01-07');
    range.preview(box, '2026-01-07');
    expect(marked(box, '[data-between]')).toEqual([5, 6]);
    expect(marked(box, '[aria-selected="true"]')).toEqual([4]);

    expect(range.pick('2026-01-03')).toBe('');
    expect(range.pick('2026-01-06')).toBe('2026-01-03/2026-01-06');
    range.reset();
    expect(range.from()).toBe('');
  });

  test('keeps the start when opened from the end', () => {
    const range = choosing('end', '2026-01-02', '2026-01-05');
    const box = calendar();
    paint(box, range);
    expect(range.title()).toBe('End');
    expect(marked(box, '[data-between]')).toEqual([3, 4]);
    expect(marked(box, '[aria-selected="true"]')).toEqual([2, 5]);
    expect(range.pick('2026-01-08')).toBe('2026-01-02/2026-01-08');
    range.reset();
    expect(range.pick('2026-01-01')).toBe('');
    expect(range.pick('2026-01-03')).toBe('2026-01-01/2026-01-03');
  });

  test('names the selected ends by what they are, whichever is being chosen', () => {
    const range = choosing('start', '2026-01-02', '2026-01-05');
    const named = () => ['01', '02', '05'].map((day) => range.title(`2026-01-${day}`));
    expect(named()).toEqual(['Start', 'Start', 'End']);
    range.pick('2026-01-04');
    expect(named()).toEqual(['End', 'End', 'End']);
    expect(range.title('2026-01-04')).toBe('Start');
  });

  test('marks nothing without a start', () => {
    const range = choosing('end', '', '');
    const box = calendar();
    paint(box, range);
    expect(range.title()).toBe('Start');
    expect(marked(box, '[data-between]')).toEqual([]);
    expect(marked(box, '[aria-selected="true"]')).toEqual([]);
  });
});

test('the days found free are remembered until the task ends', async () => {
  const isUnavailable = vi.fn((date: string) => date === '2026-01-05');
  const config: RangeConfig = { withTime: false, format: 'dd/MM/yyyy', zone: 'UTC', isUnavailable };
  expect(judgeRange('2026-01-01', '2026-01-04', config)).toBeNull();
  expect(judgeRange('2026-01-01', '2026-01-09', config)).toBe('unavailable');
  expect(judgeRange('2026-01-01', '2026-01-05', config)).toBeNull();
  expect(judgeRange('2026-01-01', '2026-01-03', config)).toBeNull();
  // The 2nd to the 5th, each asked once.
  expect(isUnavailable).toHaveBeenCalledTimes(4);
  expect(judgeRange('2026-01-06', '2026-01-08', config)).toBeNull();
  await Promise.resolve();
  expect(config.free).toBeUndefined();
});

test('a side read before is written again in another format', () => {
  const config: RangeConfig = { withTime: true, format: 'MM/dd/yyyy HH:mm', zone: 'UTC' };
  const days = { ...config, withTime: false, format: 'MM/dd/yyyy' };
  expect(rewriteSide('', '2026-01-02', '02/01/2026', days)).toBe('01/02/2026');
  expect(rewriteSide('', '', '02/01', days)).toBe('02/01');
  expect(rewriteSide('', '2026-01-02', '02/01/2026', config)).toBe('02/01/2026');
  expect(rewriteSide('', '2026-01-02T10:00:00', '', config)).toBe('01/02/2026 10:00');
  expect(rewriteSide('2026-01-02T10:00:00.000Z', '', '', config)).toBe('01/02/2026 10:00');
  const side = { value: '', reason: null, draft: '', ambiguous: false };
  expect(keptSide(side, 'text', 1)).toBe(1);
  expect(keptSide({ ...side, value: '2026-01-02T10:00:00.000Z' }, 'text', 1)).toBeUndefined();
});
