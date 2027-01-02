import axe from 'axe-core';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { arrowKeys, clearButton } from '../../src/addons/index';
import {
  aspNetTimeOnly,
  displayPattern,
  displayStyle,
  jsDateOn,
  timeParts,
  timestampOn,
} from '../../src/formats/index';
import { inReact, type Screen } from './run';

const hidden = (screen: Screen) =>
  screen.form.querySelector<HTMLInputElement>('input[type=hidden]')!.value;
const clear = (screen: Screen) =>
  screen.form.querySelector<HTMLButtonElement>('.lu-date-input__clear')!;

inReact(
  'time',
  (start) => {
    const open = (more: Record<string, unknown> = {}) => start({ format: 'HH:mm', ...more });

    test('typing delivers the time and adds the separator', async () => {
      const screen = await open();
      expect(screen.field.inputMode).toBe('numeric');
      await screen.press('1430');
      expect(screen.field.value).toBe('14:30');
      expect(screen.last()).toEqual({ value: '14:30', reason: null, text: '14:30' });
      expect(hidden(screen)).toBe('14:30');
      expect(screen.root.classList.contains('lu-time-input')).toBe(true);
    });

    test('12:15 AM is after midnight', async () => {
      const screen = await start({ locale: 'en-US' });
      expect(screen.field.placeholder).toBe('hh:mm a');
      expect(screen.field.inputMode).toBe('text');
      await screen.press('1215a');
      expect(screen.field.value).toBe('12:15 AM');
      expect(screen.last()?.value).toBe('00:15');
    });

    test('typed digits are never completed, and a pasted time is', async () => {
      const screen = await open({ format: 'HH:mm:ss' });
      await screen.press('1430');
      expect(screen.field.value).toBe('14:30');
      expect(screen.last()?.reason).toBe('incomplete');
      screen.field.select();
      await screen.paste('08:05');
      expect(screen.field.value).toBe('08:05:00');
      expect(screen.last()?.value).toBe('08:05:00');
    });

    test('shows a value without rewriting it, seconds included', async () => {
      const screen = await open({ value: '14:30:45' });
      expect(screen.field.value).toBe('14:30');
      expect(hidden(screen)).toBe('14:30:45');
      await screen.press('{Tab}');
      expect(screen.changes).toEqual([]);
      await screen.set({ format: 'HH:mm:ss' });
      expect(screen.field.value).toBe('14:30:45');
    });

    test('a form reset gives back the seconds that the field does not show', async () => {
      const screen = await open({ value: '14:30:45', name: 'at' });
      screen.form.reset();
      await screen.settle();
      expect(screen.changes).toEqual([]);
      screen.select(3, 5);
      await screen.press('00');
      screen.select(3, 5);
      await screen.press('30');
      screen.form.reset();
      await screen.settle();
      expect(hidden(screen)).toBe('14:30:45');
    });

    test('keeps what a rule refuses, and reads it again when the rule changes', async () => {
      const screen = await open({ step: 15 });
      await screen.press('1407');
      expect(screen.field.value).toBe('14:07');
      expect(screen.last()?.reason).toBe('off-interval');
      expect(screen.field.getAttribute('aria-invalid')).toBe('true');
      await screen.set({ step: 1 });
      expect(screen.last()?.value).toBe('14:07');
      expect(screen.field.hasAttribute('aria-invalid')).toBe(false);
    });

    test('checks the time again when the application refuses other times', async () => {
      const screen = await open({ value: '10:00' });
      await screen.set({ isUnavailable: () => true });
      expect(screen.field.getAttribute('aria-invalid')).toBe('true');
    });

    test('a rule of the application that fails refuses the time', async () => {
      const onError = vi.fn();
      const fail = () => {
        throw new Error('hours not loaded');
      };
      const screen = await open({ onError, isUnavailable: fail });
      await screen.press('1430');
      expect(screen.last()).toMatchObject({ value: null, reason: 'failed' });
      expect(hidden(screen)).toBe('');
      onError.mockClear();
      await screen.set({ value: '10:00' });
      expect(screen.field.value).toBe('10:00');
      expect(screen.field.getAttribute('aria-invalid')).toBe('true');
      expect(hidden(screen)).toBe('');
      expect(onError).toHaveBeenCalled();
      await screen.set({ onError: undefined, value: '11:00' });
      expect(hidden(screen)).toBe('');
    });

    test.each([
      ['HH:mm:ss', '14:30', '14:31', '14:31:00'],
      ['hh:mm a', '14:30', '02:35', '02:35'],
      ['hh:mm a', '08:00', '2:30:00 PM', '14:30'],
      ['hh:mm:ss a', '08:00', '2:30 PM', '14:30:00'],
      ['HH:mm', '', '2026-12-24T14:30:00-03:00', '14:30'],
    ])('a %s field with "%s" takes %s pasted over it', async (format, value, pasted, taken) => {
      const screen = await open({ format, value });
      screen.field.focus();
      screen.field.select();
      await screen.paste(pasted);
      expect(screen.last()?.value).toBe(taken);
    });

    test('accepts a period across midnight', async () => {
      const screen = await open({ min: '22:00', max: '06:00' });
      await screen.press('2330');
      expect(screen.last()?.value).toBe('23:30');
      screen.field.select();
      await screen.press('1200');
      expect(screen.last()?.reason).toBe('before-min');
    });

    test('speaks of a time, in the language or with the text of the application', async () => {
      const screen = await open({ locale: 'pt-BR', value: '99:99' });
      expect(screen.field.value).toBe('');
      expect(screen.field.validationMessage).toBe('Não foi possível ler o horário salvo.');
      await screen.set({ messages: { unreadable: 'Outro' } });
      expect(screen.field.validationMessage).toBe('Outro');
    });

    test('the value of the application replaces the text without an event', async () => {
      const screen = await open({ value: '08:00' });
      await screen.set({ value: '09:45' });
      expect(screen.field.value).toBe('09:45');
      await screen.set({ value: null });
      expect(screen.field.value).toBe('');
      expect(screen.changes).toEqual([]);
    });

    test('reports the finished change on leaving, with focus and blur', async () => {
      const onChange = vi.fn();
      const onFocus = vi.fn();
      const onBlur = vi.fn();
      const screen = await open({ onChange, onFocus, onBlur });
      await screen.press('1430');
      expect(onChange).not.toHaveBeenCalled();
      await screen.press('{Enter}');
      expect(onChange).toHaveBeenCalledTimes(1);
      await screen.leave();
      expect(onFocus).toHaveBeenCalled();
      expect(onBlur).toHaveBeenCalledTimes(1);
    });

    test('moving to the clear button is not leaving', async () => {
      const onBlur = vi.fn();
      const screen = await open({ value: '14:30', addons: [clearButton()], onBlur });
      screen.field.focus();
      clear(screen).focus();
      await screen.settle();
      expect(onBlur).not.toHaveBeenCalled();
      clear(screen).blur();
      await screen.settle();
      expect(onBlur).toHaveBeenCalledTimes(1);
    });

    test('a form reset gives the initial value back', async () => {
      const screen = await open({ value: '08:00', name: 'at' });
      screen.field.select();
      await screen.press('0915');
      screen.form.reset();
      await expect.poll(() => screen.field.value).toBe('08:00');
    });

    test('has the states, styles and reference of the field', async () => {
      const fieldRef = vi.fn();
      const screen = await open({
        disabled: true,
        readOnly: true,
        required: true,
        autoFocus: true,
        rootClass: 'mine',
        rootStyle: { marginTop: 4 },
        fieldStyle: 'color: red',
        fieldRef,
      });
      expect(screen.field.disabled).toBe(true);
      expect(screen.field.readOnly).toBe(true);
      expect(screen.field.required).toBe(true);
      expect(screen.root.classList.contains('mine')).toBe(true);
      expect(screen.root.style.marginTop).toBe('4px');
      expect(screen.field.style.color).toBe('red');
      expect(fieldRef).toHaveBeenLastCalledWith(screen.field);
      await screen.set({ disabled: false, autoFocus: false, rootStyle: { marginTop: 8 } });
      expect(screen.root.style.marginTop).toBe('8px');
      screen.remove();
      expect(fieldRef).toHaveBeenLastCalledWith(null);
    });

    test('focuses the field when asked', async () => {
      const screen = await open({ autoFocus: true });
      await expect.poll(() => document.activeElement).toBe(screen.field);
    });

    test('shows another format outside the field', async () => {
      const screen = await open({ value: '14:30', displayFormat: displayPattern("HH'h'mm") });
      expect(screen.field.value).toBe('14h30');
      // The whole text stays selected when the focus arrives with Tab.
      document.body.insertBefore(document.createElement('input'), screen.form).focus();
      await userEvent.tab();
      await screen.settle();
      expect(screen.field.value).toBe('14:30');
      expect([screen.field.selectionStart, screen.field.selectionEnd]).toEqual([0, 5]);
      await screen.leave();
      await screen.set({ displayFormat: displayStyle('short'), locale: 'en-US' });
      expect(screen.field.value).toBe('2:30 PM');
    });

    test('keeps the typing format when the display format fails', async () => {
      const onError = vi.fn();
      const displayFormat = () => {
        throw new Error('no');
      };
      const screen = await open({ value: '14:30', displayFormat, onError });
      expect(screen.field.value).toBe('14:30');
      expect(onError).toHaveBeenCalled();
    });

    test.each([
      [aspNetTimeOnly, '14:30:00'],
      [timeParts, { hour: 14, minute: 30, second: 0 }],
      [jsDateOn('2026-12-24', 'America/Sao_Paulo'), new Date('2026-12-24T17:30:00Z')],
      [timestampOn('2026-12-24'), Date.parse('2026-12-24T14:30:00Z')],
    ])('receives and delivers other formats %#', async (codec, value) => {
      const screen = await open({ valueFormat: codec, outputFormat: codec, value });
      expect(screen.field.value).toBe('14:30');
      screen.field.select();
      await screen.press('1431');
      screen.field.select();
      await screen.press('1430');
      expect(screen.last()?.value).toEqual(value);
    });

    test('reports a failure of a format and delivers nothing', async () => {
      const onError = vi.fn();
      const outputFormat = jsDateOn('2026-03-08', 'America/New_York');
      const screen = await open({ outputFormat, onError });
      await screen.press('0230');
      expect(screen.last()).toMatchObject({ value: null, reason: 'failed' });
      expect(onError).toHaveBeenCalled();
      await screen.set({ value: '02:45' });
      expect(screen.field.value).toBe('02:45');
      expect(screen.field.getAttribute('aria-invalid')).toBe('true');
      const broken = {
        readTime: () => {
          throw new Error('no');
        },
        writeTime: () => '',
      };
      onError.mockClear();
      await screen.set({ valueFormat: broken, value: '03:00' });
      expect(onError).toHaveBeenCalled();
      expect(screen.field.value).toBe('');
    });

    test('has the clear button and the arrow keys', async () => {
      const screen = await open({ step: 15, addons: [clearButton(), arrowKeys()], locale: 'en' });
      expect(clear(screen).hidden).toBe(true);
      await screen.press('1445');
      expect(clear(screen).getAttribute('aria-label')).toBe('Clear time');
      screen.select(3);
      await screen.press('{ArrowUp}');
      expect(screen.field.value).toBe('15:00');
      screen.select(0);
      await screen.press('{ArrowDown}');
      expect(screen.field.value).toBe('14:00');
      await userEvent.click(clear(screen));
      await screen.settle();
      expect(screen.field.value).toBe('');
      expect(screen.last()).toMatchObject({ value: null, reason: null });
      await screen.set({ addons: [] });
      expect(clear(screen)).toBeNull();
    });

    test('works without any listener', async () => {
      const displayFormat = () => {
        throw new Error('no');
      };
      const outputFormat = jsDateOn('2026-03-08', 'America/New_York');
      const screen = await open({ onValueChange: undefined, outputFormat, displayFormat });
      await screen.press('0230');
      expect(screen.field.validationMessage).not.toBe('');
      await screen.leave();
      await screen.set({ value: '02:45' });
      expect(screen.field.value).toBe('02:45');
      const valueFormat = {
        readTime: () => {
          throw new Error('no');
        },
        writeTime: () => '',
      };
      await screen.set({ valueFormat, value: '03:00' });
      expect(screen.field.value).toBe('');
      await screen.set({ valueFormat: aspNetTimeOnly, value: '14:30', displayFormat });
      expect(screen.field.value).toBe('14:30');
    });

    test('ignores what changes nothing', async () => {
      const screen = await open({ step: 15, addons: [arrowKeys()] });
      await screen.press('x');
      expect(screen.changes).toEqual([]);
      await screen.press('1407');
      screen.field.dispatchEvent(new FocusEvent('focus'));
      screen.field.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
      await screen.settle();
      expect(screen.field.value).toBe('14:07');
      const before = screen.changes.length;
      await screen.set({ step: 10 });
      expect(screen.changes.length).toBe(before);
    });

    test('moves by one minute without an interval', async () => {
      const screen = await open({ value: '14:30', addons: [arrowKeys()] });
      screen.select(3);
      await screen.press('{ArrowUp}');
      expect(screen.field.value).toBe('14:31');
    });

    test('has no accessibility violations', async () => {
      const screen = await open({ inputId: 'at', value: '14:30' });
      const label = document.createElement('label');
      label.htmlFor = 'at';
      label.textContent = 'Given at';
      screen.form.prepend(label);
      expect((await axe.run(screen.form)).violations).toEqual([]);
    });
  },
  'TimeInput',
);

describe('intervals, resets and values written back', () => {
  const sent = (screen: Screen) => new FormData(screen.form).get('at');

  inReact(
    'a reset of a time that started empty',
    (start) => {
      test('a reset empties the field and what the form sends', async () => {
        const screen = await start({ format: 'HH:mm', name: 'at' });
        await screen.press('1430');
        screen.form.reset();
        await screen.settle();
        expect(screen.field.value).toBe('');
        expect(sent(screen)).toBe('');
        expect(screen.last()).toEqual({ value: null, reason: null, text: '' });
      });
    },
    'TimeInput',
  );

  inReact(
    'the arrow keys with an interval',
    (start) => {
      afterEach(() => void vi.useRealTimers());

      test('start an empty field on an allowed time with a step that does not divide the hour', async () => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date(2027, 0, 1, 13, 10));
        const screen = await start({ format: 'HH:mm', step: 120, addons: [arrowKeys()] });
        await screen.press('{ArrowUp}');
        expect(screen.field.value).toBe('12:00');
      });

      test('move the hour to another allowed time with a step that does not divide it', async () => {
        const screen = await start({
          format: 'HH:mm',
          step: 120,
          value: '10:00',
          addons: [arrowKeys()],
        });
        screen.select(0);
        await screen.press('{ArrowUp}');
        expect(screen.field.value).toBe('12:00');
      });

      test('a rule that fails is not thrown out of the key', async () => {
        const thrown: string[] = [];
        const hear = (event: ErrorEvent) => {
          event.preventDefault();
          thrown.push(event.message);
        };
        window.addEventListener('error', hear);
        const onError = vi.fn();
        const screen = await start({
          onError,
          format: 'HH:mm',
          value: '10:00',
          addons: [arrowKeys()],
          isUnavailable: () => {
            throw new Error('hours not loaded');
          },
        });
        screen.select(0);
        await screen.press('{ArrowUp}');
        window.removeEventListener('error', hear);
        expect(thrown).toEqual([]);
        expect(onError).toHaveBeenCalled();
      });
    },
    'TimeInput',
  );

  inReact(
    'rules and options',
    (start) => {
      test('a time with seconds is not one of the allowed ones of an interval', async () => {
        const screen = await start({ format: 'HH:mm:ss', step: 15 });
        await screen.press('141530');
        expect(screen.last()?.reason).toBe('off-interval');
      });

      test('what the form sends follows a new output format', async () => {
        const screen = await start({ format: 'HH:mm', value: '14:30', name: 'at' });
        await screen.set({ outputFormat: aspNetTimeOnly });
        expect(sent(screen)).toBe('14:30:00');
      });
    },
    'TimeInput',
  );

  inReact(
    'values written back late',
    (start) => {
      // Without a listener of its own, the application of the test writes nothing back by itself.
      const late = { format: 'HH:mm', onValueChange: undefined };

      test('an older value does not replace what was typed after it', async () => {
        const screen = await start(late);
        await screen.press('1030');
        screen.select(0, 5);
        await screen.press('1145');
        await screen.set({ value: '10:30' });
        expect(screen.field.value).toBe('11:45');
        await screen.set({ value: '11:45' });
        await screen.set({ value: '09:00' });
        expect(screen.field.value).toBe('09:00');
      });

      test('from outside the field every value is taken', async () => {
        const screen = await start(late);
        await screen.press('1030');
        screen.select(0, 5);
        await screen.press('1145');
        await screen.leave();
        await screen.set({ value: '10:30' });
        expect(screen.field.value).toBe('10:30');
      });
    },
    'TimeInput',
  );

  inReact(
    'the arrow keys around midnight',
    (start) => {
      test.each([
        ['22:00', 120, '{ArrowUp}', 0, '00:00'],
        ['00:00', 420, '{ArrowDown}', 3, '21:00'],
        ['21:00', 420, '{ArrowUp}', 3, '00:00'],
        ['14:07', 15, '{ArrowDown}', 3, '14:00'],
      ])('from %s with a step of %i, %s goes to an allowed time', async (...given) => {
        const [value, step, key, caret, expected] = given;
        const screen = await start({ format: 'HH:mm', value, step, addons: [arrowKeys()] });
        screen.select(caret);
        await screen.press(key);
        expect(screen.field.value).toBe(expected);
      });
    },
    'TimeInput',
  );
});

inReact(
  'gaps of the third round',
  (start) => {
    const open = (more: Record<string, unknown> = {}) => start({ format: 'HH:mm', ...more });

    test('what a failing rule refused is checked again when the rule answers', async () => {
      const onError = vi.fn();
      const fail = () => {
        throw new Error('hours not loaded');
      };
      const screen = await open({ onError, isUnavailable: fail });
      await screen.press('0900');
      await screen.set({ isUnavailable: () => fail() });
      expect(screen.last()?.reason).toBe('failed');
      expect(onError).toHaveBeenCalledTimes(1);
      await screen.set({ isUnavailable: () => false });
      expect(screen.last()).toEqual({ value: '09:00', reason: null, text: '09:00' });
      expect(screen.field.validity.valid).toBe(true);
    });

    test('the arrows pass over what is unavailable, and stop at a limit', async () => {
      const taken = (time: string) => time === '10:00:00' || time === '11:00:00';
      const screen = await open({ value: '09:00', addons: [arrowKeys()], isUnavailable: taken });
      screen.select(1);
      await screen.press('{ArrowUp}');
      expect(screen.field.value).toBe('12:00');
      await screen.set({ max: '12:00' });
      screen.select(1);
      await screen.press('{ArrowUp}');
      expect(screen.field.value).toBe('12:00');
      await screen.set({ max: undefined, isUnavailable: () => true });
      screen.select(4);
      await screen.press('{ArrowUp}');
      expect(screen.field.value).toBe('12:00');
    });

    test('a limit written with one digit of the hour is applied', async () => {
      const screen = await open({ value: '08:00', min: '9:00' });
      expect(screen.field.validationMessage).toBe('This time is too early.');
    });

    test('a whole time put in the field replaces seconds it does not show', async () => {
      const screen = await open({ value: '17:00:30' });
      screen.field.value = '17:00:00';
      screen.field.dispatchEvent(new Event('input', { bubbles: true }));
      await screen.settle();
      expect(screen.last()?.value).toBe('17:00');
    });

    test('the text of an input method is read once it is composed', async () => {
      const screen = await open({ format: 'hh:mm a' });
      screen.select(0);
      await screen.settle();
      screen.field.value = '1430';
      screen.field.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }));
      await screen.settle();
      expect(screen.field.value).toBe('1430');
      expect(screen.changes).toEqual([]);
      screen.field.dispatchEvent(new CompositionEvent('compositionend', { data: '1430' }));
      await screen.settle();
      expect(screen.field.value).toBe('14:30');
    });
  },
  'TimeInput',
);
