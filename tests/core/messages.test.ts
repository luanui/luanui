import { expect, test } from 'vitest';
import { messageFor } from '../../src/core/messages';

test('there is no message without a reason', () => {
  expect(messageFor('')).toBe('');
});

test('each reason has a different message', () => {
  const reasons = [
    'incomplete',
    'impossible',
    'before-min',
    'after-max',
    'unavailable',
    'unreadable',
  ] as const;
  const messages = reasons.map((reason) => messageFor(reason));
  expect(messages.every(Boolean)).toBe(true);
  expect(new Set(messages).size).toBe(reasons.length);
});

test('a message of the application is used, and the others stay in English', () => {
  const messages = { incomplete: 'Data incompleta' };
  expect(messageFor('incomplete', messages)).toBe('Data incompleta');
  expect(messageFor('impossible', messages)).toBe('This date does not exist.');
});
