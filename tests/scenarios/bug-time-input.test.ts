import { expect, test } from 'vitest';
import { inReact } from './run';

inReact(
  'time input bugs',
  (start) => {
    /** Selects the whole field and pastes, as with Ctrl+A, Ctrl+V. */
    const pasteOver = async (format: string, value: string, pasted: string) => {
      const screen = await start({ format, value });
      screen.field.focus();
      screen.field.select();
      await screen.paste(pasted);
      return screen.last()?.value;
    };

    test('a time without seconds pasted over a time with seconds', async () => {
      expect(await pasteOver('HH:mm:ss', '14:30', '14:31')).toBe('14:31:00');
    });

    test('a 24 hour time pasted over a 12 hour time that starts alike', async () => {
      expect(await pasteOver('hh:mm a', '14:30', '02:35')).toBe('02:35');
    });

    test('a 12 hour time with seconds pasted in a field without them', async () => {
      expect(await pasteOver('hh:mm a', '08:00', '2:30:00 PM')).toBe('14:30');
    });

    test('a 12 hour time without seconds pasted in a field with them', async () => {
      expect(await pasteOver('hh:mm:ss a', '08:00', '2:30 PM')).toBe('14:30:00');
    });

    test('a pasted date with a time does not become another time', async () => {
      const screen = await start({ format: 'HH:mm' });
      await screen.paste('2026-12-24T14:30:00');
      expect([null, '14:30']).toContain(screen.last()?.value);
    });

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

    test('a new isUnavailable is applied to the time on screen, as a new min is', async () => {
      const screen = await start({ format: 'HH:mm', value: '10:00' });
      await screen.set({ isUnavailable: () => true });
      expect(screen.field.getAttribute('aria-invalid')).toBe('true');
    });
  },
  'TimeInput',
);
