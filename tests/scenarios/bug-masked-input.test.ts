import { expect, test } from 'vitest';
import { userEvent } from 'vitest/browser';
import { inSource, settle } from './entry-run';

inSource('masked input bugs', 'MaskedInput', (open) => {
  test('takes a pasted number that starts with the digits of the country code', async () => {
    const screen = await open({ mask: '+55 (00) 00000-0000' });
    await screen.paste('55999998888'); // area code 55, without the country code
    expect(screen.field.value).toBe('+55 (55) 99999-8888');
  });

  test('Tab selects the whole text of a field with displayFormat, as of any other', async () => {
    const screen = await open({
      mask: '000',
      value: '123',
      displayFormat: (text: string) => text.replace(/\d/g, '*'),
    });
    const before = document.createElement('input');
    screen.form.prepend(before);
    before.focus();
    await userEvent.tab();
    await settle();
    expect(document.activeElement).toBe(screen.field);
    await userEvent.keyboard('456');
    await settle();
    expect(screen.field.value).toBe('456');
  });

  test('Tab selects the whole text of a field without displayFormat (control)', async () => {
    const screen = await open({ mask: '000', value: '123' });
    const before = document.createElement('input');
    screen.form.prepend(before);
    before.focus();
    await userEvent.tab();
    await userEvent.keyboard('456');
    await settle();
    expect(screen.field.value).toBe('456');
  });

  test('a click in the middle of a hidden text keeps the cursor where it was clicked', async () => {
    const screen = await open({
      mask: '000000000000',
      value: '123456789012',
      displayFormat: (text: string) => text.replace(/\d/g, '0'),
    });
    await userEvent.click(screen.field, { position: { x: 14, y: 10 } });
    await settle();
    expect([screen.field.value, screen.field.selectionStart! < 6]).toEqual(['123456789012', true]);
  });

  test('a click in the middle keeps the cursor there (control)', async () => {
    const screen = await open({ mask: '000000000000', value: '123456789012' });
    await userEvent.click(screen.field, { position: { x: 14, y: 10 } });
    await settle();
    expect(screen.field.selectionStart).toBeLessThan(6);
  });
});
