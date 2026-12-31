import { createElement, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, test } from 'vitest';
import { userEvent } from 'vitest/browser';
import { MaskedInput } from '../../output/react/src/index';
import { inSource, settle } from './entry-run';

const phone = ['(00) 0000-0000', '(00) 00000-0000'];

// A controlled React value that goes through something slow, such as a server. The test holds each
// answer and gives them back one at a time, in order, so nothing depends on timing.
async function slowApp() {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const answers: { value: string | null; give(): void }[] = [];
  function App() {
    const [value, setValue] = useState<string | null>(null);
    return createElement(MaskedInput as (props: object) => never, {
      mask: phone,
      value,
      onValueChange: (change: { value: string | null }) =>
        answers.push({ value: change.value, give: () => setValue(change.value) }),
    });
  }
  root.render(createElement(App));
  await settle();
  const field = host.querySelector('input')!;
  field.focus();
  return {
    field,
    /** Gives the answers back in order, up to the one with this value, or all of them. */
    async answer(until?: string) {
      while (answers.length) {
        const next = answers.shift()!;
        next.give();
        await settle();
        if (next.value === until) return;
      }
    },
    remove() {
      root.unmount();
      host.remove();
    },
  };
}

test('a late echo of the value does not overwrite newer typing', async () => {
  const app = await slowApp();
  await userEvent.keyboard('1198765432'); // complete as a landline: delivered
  await userEvent.keyboard('1'); // and now a mobile phone
  await settle();
  await app.answer('1198765432'); // the landline comes back
  const shown = app.field.value;
  app.remove();
  expect(shown).toBe('(11) 98765-4321');
});

test('late echoes never end up clearing what the person is editing', async () => {
  const app = await slowApp();
  await userEvent.keyboard('1198765432');
  await userEvent.keyboard('1');
  await app.answer('1198765432'); // the landline comes back, and replaces the mobile phone
  await userEvent.keyboard('{Backspace}');
  await settle();
  await app.answer();
  const shown = app.field.value;
  app.remove();
  expect(shown).not.toBe('');
});

inSource('masked input bugs', 'MaskedInput', (open) => {
  test('typing before letters of a plate does not drop the others', async () => {
    const screen = await open({ mask: 'AAA-0000' });
    await screen.press('abc12');
    screen.select(0);
    await screen.press('x');
    expect(screen.field.value.replace('-', '')).toContain('c');
  });

  test('typing over two selected letters of a plate keeps the digits', async () => {
    const screen = await open({ mask: 'AAA-0000', value: 'ABC1234' });
    screen.select(1, 3);
    await screen.press('X');
    expect(screen.field.value).toContain('1234');
  });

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
