import { expect, test } from 'vitest';
import { inSource, settle } from './entry-run';
import '../../src/styles/date-input.css';
import '../../src/styles/number-input.css';

const price = { locale: 'pt-BR', currency: 'BRL' };

inSource('number input bugs', 'NumberInput', (open) => {
  /** A saved "12,34" in the entry from the smallest place, with a part of it selected. */
  async function selected(from: number, to = from) {
    const screen = await open({ ...price, fromSmallest: true, value: '12.34' });
    screen.field.focus();
    await settle();
    screen.field.setSelectionRange(from, to);
    return screen;
  }

  test('pasting over part of a fromSmallest number does not keep the replaced digits', async () => {
    const screen = await selected(3, 5);
    // "34" is replaced by "5,00", which reads "12,5,00". Delivered today: 12345.00.
    await screen.paste('5,00');
    expect(screen.last().value, screen.field.value).toBe(null);
  });

  test('typing over part of a fromSmallest number does not keep the replaced digits', async () => {
    const screen = await selected(3, 5);
    // Delivered today: 1234.00.
    await screen.press(',00');
    expect(screen.last().value, screen.field.value).not.toBe('1234.00');
  });

  test('pasting at the start of a fromSmallest number does not move the paste to the end', async () => {
    const screen = await selected(0);
    // The field would read "50,0012,34". Delivered today: 123450.00.
    await screen.paste('50,00');
    expect(screen.last()?.value ?? null, screen.field.value).not.toBe('123450.00');
  });

  test('decimals given as null is not zero places', async () => {
    // The same happens in the Web Component when the "decimals" attribute is removed.
    const screen = await open({ locale: 'pt-BR', decimals: null });
    await screen.press('72,5');
    expect(screen.last().value, screen.field.value).toBe('72.5');
  });

  test('accepts a saved value whose extra decimal places are zeros', async () => {
    const screen = await open({ locale: 'en-US', decimals: 1, value: '72.50' });
    expect(screen.field.validationMessage).toBe('');
    expect(screen.sent()).not.toEqual(['']);
  });
});
