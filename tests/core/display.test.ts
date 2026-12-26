import { expect, test } from 'vitest';
import { displayPattern, displayStyle } from '../../src/formats/display';

const date = { year: 2007, month: 3, day: 5 };

test.each([
  ['dd/MM/yyyy', '05/03/2007'],
  ['d.M.yy', '5.3.07'],
  ['EEE MMM', 'Mon Mar'],
  ["EEEE 'day' d", 'Monday day 5'],
])('displayPattern %s', (pattern, text) => {
  expect(displayPattern(pattern)(date, 'en-US')).toBe(text);
});

test('displayStyle follows the region', () => {
  expect(displayStyle('short')(date, 'pt-BR')).toBe('05/03/2007');
  expect(displayStyle('full')(date, 'en-US')).toBe('Monday, March 5, 2007');
});
