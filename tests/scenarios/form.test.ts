import { expect, test, vi } from 'vitest';
import { calendar } from '../../src/pickers/index';
import { inReact } from './run';

inReact('form', (open) => {
  const sent = (form: HTMLFormElement) => new FormData(form).get('birth');

  test('the form sends the date and not the text', async () => {
    const screen = await open({ name: 'birth' });
    await screen.press('10051990');
    expect(sent(screen.form)).toBe('1990-05-10');
    await screen.press('{Backspace}');
    expect(sent(screen.form)).toBe('');
  });

  test('without a name nothing is sent', async () => {
    const screen = await open({ value: '1990-05-10' });
    expect([...new FormData(screen.form)]).toEqual([]);
  });

  test('a required input must be filled in', async () => {
    const screen = await open({ required: true });
    expect(screen.field.validity.valueMissing).toBe(true);
    await screen.press('10051990');
    expect(screen.form.checkValidity()).toBe(true);
  });

  test('a date that cannot be used blocks the form and says why', async () => {
    const screen = await open();
    await screen.press('3002');
    expect(screen.field.validationMessage).toBe('Complete the date.');
    await screen.press('2026');
    expect(screen.field.validationMessage).toBe('This date does not exist.');
    expect(screen.form.checkValidity()).toBe(false);
    screen.select(0, 10);
    await screen.press('{Delete}');
    expect(screen.form.checkValidity()).toBe(true);
  });

  test('a rule of the application that fails is reported, and nothing is delivered', async () => {
    const onError = vi.fn();
    const fail = () => {
      throw new Error('holidays not loaded');
    };
    const screen = await open({ name: 'birth', onError, isUnavailable: fail });
    await screen.press('24122026');
    expect(screen.field.value).toBe('24/12/2026');
    expect(screen.last()).toMatchObject({ value: null, reason: 'failed' });
    expect(sent(screen.form)).toBe('');
    expect(onError).toHaveBeenCalled();
    // Also when the date was refused before the function started to fail.
    await screen.set({ isUnavailable: () => true });
    screen.select(0, 10);
    await screen.press('25122026');
    await screen.set({ isUnavailable: fail });
    expect(screen.last()?.reason).toBe('failed');
    onError.mockClear();
    await screen.set({ value: '2026-12-31', onError: undefined });
    expect(sent(screen.form)).toBe('');
    await screen.set({ value: '2026-12-30', onError });
    expect(onError).toHaveBeenCalled();
    screen.select(0, 10);
    await screen.set({ onError: undefined });
    await screen.press('01012027');
    expect(screen.last()?.reason).toBe('failed');
    // The calendar is drawn all the same, with every day refused.
    await screen.set({ picker: calendar() });
    screen.root.querySelector<HTMLElement>('.lu-date-input__button')!.click();
    await screen.settle();
    const days = [...screen.root.querySelectorAll('.lu-calendar__day')];
    expect(days.every((day) => day.getAttribute('aria-disabled') === 'true')).toBe(true);
    expect(days.length).toBeGreaterThan(0);
  });

  test('messages can be replaced', async () => {
    const screen = await open({ messages: { incomplete: 'Falta o ano' } });
    await screen.press('2412');
    expect(screen.field.validationMessage).toBe('Falta o ano');
    await screen.set({ messages: { incomplete: 'Data incompleta' } });
    expect(screen.field.validationMessage).toBe('Data incompleta');
    expect(screen.field.value).toBe('24/12');
    await screen.press('0000');
    expect(screen.field.validationMessage).toBe('This date does not exist.');
  });

  test('resetting the form restores the initial value and tells the application', async () => {
    const screen = await open({ value: '1990-05-10', name: 'birth' });
    screen.select(10);
    await screen.press('{Backspace}');
    screen.form.reset();
    await screen.settle();
    expect(screen.field.value).toBe('10/05/1990');
    expect(sent(screen.form)).toBe('1990-05-10');
    expect(screen.last()?.value).toBe('1990-05-10');
  });

  test('resetting an input that started empty clears it', async () => {
    const screen = await open();
    await screen.press('24/1');
    screen.form.reset();
    await screen.settle();
    expect(screen.field.value).toBe('');
    expect(screen.last()).toEqual({ value: null, reason: null, text: '' });
  });

  test('a prevented reset and the reset of another form change nothing', async () => {
    const screen = await open();
    await screen.press('24/1');
    const other = document.createElement('form');
    document.body.append(other);
    other.reset();
    screen.form.addEventListener('reset', (event) => event.preventDefault());
    screen.form.reset();
    await screen.settle();
    expect(screen.field.value).toBe('24/1');
  });

  test('nothing is left behind after the input is removed', async () => {
    const screen = await open({ value: '1990-05-10' });
    screen.form.reset();
    screen.remove();
    screen.form.reset();
    await screen.settle();
    expect(screen.changes).toEqual([]);
  });

  test('a disabled input is not used or sent', async () => {
    const screen = await open({ value: '1990-05-10', name: 'birth', disabled: true });
    expect(screen.field.disabled).toBe(true);
    expect(sent(screen.form)).toBeNull();
    expect(screen.root.hasAttribute('data-disabled')).toBe(true);
    await screen.set({ disabled: false });
    expect(screen.field.disabled).toBe(false);
    expect(sent(screen.form)).toBe('1990-05-10');
  });

  test('a read-only input is sent and cannot be changed', async () => {
    const screen = await open({ value: '1990-05-10', name: 'birth', readOnly: true });
    screen.select(9);
    // Not Backspace: WebKit on Windows goes back one page in any read-only input.
    await screen.press('8{Delete}');
    expect(screen.field.value).toBe('10/05/1990');
    expect(screen.root.hasAttribute('data-readonly')).toBe(true);
    expect(sent(screen.form)).toBe('1990-05-10');
  });
});
