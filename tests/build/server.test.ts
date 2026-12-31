// What an application may call while a server makes its page, where there is no document.
import { expect, test } from 'vitest';
import { Base, define } from '../../src/core/element';
import { toast } from '../../src/toaster/toast';

test('a message asked on a server is left out', () => {
  const handle = toast.error('nowhere');
  handle.update({ text: 'still nowhere' });
  expect(() => handle.close()).not.toThrow();
});

test('the Web Components are imported on a server, where none is ever made', () => {
  class Made extends Base {}
  expect(() => define('lu-made', Made, ['value'])).not.toThrow();
});
