import { expect, test } from 'vitest';
import { forgetSent, isLate, noteSent } from '../../src/core/echo';
import type { Link } from '../../src/core/field';

test('a value written back late is told apart from a new one', () => {
  const box = document.body.appendChild(document.createElement('input'));
  const link: Link = {};
  expect(isLate({}, 'a', '', undefined)).toBe(false);
  // Nothing to wait for: the application already has it.
  noteSent(link, null, null);
  expect(link.owed).toEqual([]);
  expect(isLate(link, 'a', '', undefined)).toBe(false);
  noteSent(link, 'b', 'a');
  noteSent(link, 'b', 'a');
  noteSent(link, 'c', 'a');
  box.focus();
  // The Angular forms mark what they write as new.
  expect(isLate(link, 'b', '\u0000', box)).toBe(false);
  noteSent(link, 'd', 'a');
  noteSent(link, 'e', 'a');
  expect(isLate(link, 'd', '', box)).toBe(true);
  expect(isLate(link, 'd', '', box)).toBe(true);
  expect(isLate(link, 'e', '', box)).toBe(false);
  for (let value = 0; value < 102; value++) noteSent(link, value, 'c');
  expect(link.owed).toHaveLength(100);
  forgetSent(link);
  expect(link.owed).toEqual([]);
  box.remove();
});
