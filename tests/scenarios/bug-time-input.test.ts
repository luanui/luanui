import { expect, test } from 'vitest';
import { inReact } from './run';

inReact(
  'time input bugs',
  (start) => {
    test('a form reset gives back the seconds of the initial value', async () => {
      const screen = await start({ format: 'HH:mm', value: '14:30:45', name: 'at' });
      screen.select(3, 5);
      await screen.press('00');
      screen.form.reset();
      await screen.settle();
      await screen.settle();
      expect(screen.form.querySelector<HTMLInputElement>('input[type=hidden]')!.value).toBe(
        '14:30:45',
      );
    });
  },
  'TimeInput',
);
