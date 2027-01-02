import axe from 'axe-core';
import { createElement, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { clearButton } from '../../src/addons/index';
import {
  type MaskedLink,
  mountMaskedInput,
  unmountMaskedInput,
  updateMaskedInput,
  createMaskedInput,
} from '../../src/masked-input/masked-field';
import { MaskedInput } from '../../output/react/src/index';
import { inEveryTarget, inSource, settle } from './entry-run';
import '@angular/compiler';

const cpf = '000.000.000-00';
const phone = ['(00) 0000-0000', '(00) 00000-0000'];
// The last digit is the sum of the others, which is enough to stand for a rule of a document.
const checked = (value: string) => [...value.slice(0, -1)].reduce((a, b) => a + +b, 0) % 10 === 9;

inEveryTarget('a masked input', 'MaskedInput', (open) => {
  test('shows, takes and sends a text', async () => {
    const screen = await open({ mask: cpf, value: '52998224725' });
    expect(screen.field.value).toBe('529.982.247-25');
    await screen.set({ value: '11122233344' });
    expect(screen.field.value).toBe('111.222.333-44');
    screen.select(0, 14);
    await screen.press('52998224725');
    await screen.leave();
    expect(screen.field.value).toBe('529.982.247-25');
    expect(screen.last().value).toBe('52998224725');
    expect(screen.sent()).toEqual(['52998224725']);
    expect(screen.events.onChange).toHaveLength(1);
    expect(screen.events.onFocus).toHaveLength(1);
    expect(screen.events.onBlur).toHaveLength(1);
  });
});

// The forms of Angular write through the controller, which may not have a shape yet.
test('takes the value of a form, even before the shape', () => {
  const root = document.createElement('div');
  const field = document.createElement('input');
  root.append(field);
  document.body.append(root);
  const link: MaskedLink = {};
  mountMaskedInput(link, root, field);
  link.controller!.write(null);
  link.controller!.write('123');
  expect(field.value).toBe('123');
  updateMaskedInput(link, { mask: '00-0' });
  expect(field.value).toBe('12-3');
  link.controller!.write(undefined);
  expect(field.value).toBe('');
  unmountMaskedInput(link);
  root.remove();
});

inSource('typing in a shape', 'MaskedInput', (open) => {
  test('waits for the shape, which a Web Component receives later', async () => {
    const screen = await open({ value: '123' });
    await screen.press('1');
    await screen.set({ mask: '00-0' });
    expect(screen.field.value).toBe('12-3');
  });

  test('keeps the cursor, ignores what does not fit and reports what is missing', async () => {
    const screen = await open({ mask: cpf });
    expect(screen.field.placeholder).toBe(cpf);
    expect(screen.field.inputMode).toBe('numeric');
    await screen.press('5a29');
    expect(screen.field.value).toBe('529');
    expect(screen.field.hasAttribute('aria-invalid')).toBe(false);
    expect(screen.last()).toEqual({ value: null, reason: 'incomplete', text: '529' });
    expect(screen.form.checkValidity()).toBe(false);
    await screen.leave();
    expect(screen.field.getAttribute('aria-invalid')).toBe('true');
    expect(screen.field.validationMessage).toBe('Complete the field.');
    screen.select(1);
    await screen.press('1');
    expect(screen.field.value).toBe('512.9');
    expect(screen.field.selectionStart).toBe(2);
    await screen.press('{Backspace}');
    expect(screen.field.value).toBe('529');
    await screen.press('{End}{Backspace}{Backspace}{Backspace}');
    expect(screen.field.value).toBe('');
    expect(screen.last()).toEqual({ value: null, reason: null, text: '' });
    expect(screen.form.checkValidity()).toBe(true);
  });

  test('takes a paste with or without separators, and finishes with Enter', async () => {
    const screen = await open({ mask: cpf, deliver: 'masked' });
    await screen.paste(' 529.982.247-25 ');
    expect(screen.field.value).toBe('529.982.247-25');
    expect(screen.last().value).toBe('529.982.247-25');
    expect(screen.events.onChange).toHaveLength(0);
    await screen.press('{Enter}');
    expect(screen.events.onChange).toHaveLength(1);
    await screen.press('1');
    expect(screen.field.value).toBe('529.982.247-25');
    expect(screen.events.onValueChange).toHaveLength(1);

    // A number may start like the fixed digits, which are only left out when they are there.
    const phone = '+55 (00) 00000-0000';
    for (const [mask, pasted, shown] of [
      [phone, '55999998888', '+55 (55) 99999-8888'],
      [phone, '5511999998888', '+55 (11) 99999-8888'],
      [phone, '+55 11 9999', '+55 (11) 9999'],
      // Fixed digits after typed ones are still left out.
      ['00-9-00', '12-9-3', '12-9-3'],
    ]) {
      await screen.set({ mask, value: null });
      screen.select(0, screen.field.value.length);
      await screen.paste(pasted);
      expect(screen.field.value).toBe(shown);
      await screen.set({ value: undefined });
    }
  });

  test('changes between shapes, by length or by a rule', async () => {
    const screen = await open({ mask: phone });
    await screen.press('1198765432');
    expect(screen.field.value).toBe('(11) 9876-5432');
    await screen.press('1');
    expect(screen.field.value).toBe('(11) 98765-4321');
    expect(screen.field.selectionStart).toBe(15);
    await screen.press('{Backspace}');
    expect(screen.field.value).toBe('(11) 9876-5432');
    expect(screen.last().value).toBe('1198765432');
    await screen.set({ shape: () => 1 });
    expect(screen.field.value).toBe('(11) 98765-432');
    expect(screen.field.validationMessage).toBe('Complete the field.');
  });

  test('applies the rule of the application to a complete text', async () => {
    const onError = vi.fn();
    const screen = await open({
      mask: '000',
      onError,
      validate: (value: string) => {
        if (value === '000') throw new Error('broken');
        if (value === '111') return false;
        return checked(value) || 'Wrong check digit.';
      },
    });
    await screen.press('121');
    expect(screen.last()).toEqual({ value: null, reason: 'refused', text: '121' });
    expect(screen.field.validationMessage).toBe('Wrong check digit.');
    expect(screen.field.getAttribute('aria-invalid')).toBe('true');
    screen.select(0, 3);
    await screen.press('452');
    expect(screen.last().value).toBe('452');
    screen.select(0, 3);
    await screen.press('111');
    expect(screen.field.validationMessage).toBe('This value is not valid.');
    await screen.set({ messages: { refused: 'No.' } });
    expect(screen.field.validationMessage).toBe('No.');
    screen.select(0, 3);
    await screen.press('000');
    expect(screen.last().reason).toBe('failed');
    expect(onError).toHaveBeenCalled();
  });

  test('accepts letters and writes them in uppercase when asked', async () => {
    const screen = await open({ mask: '**-00', uppercase: true });
    expect(screen.field.inputMode).toBe('text');
    await screen.press('a1');
    expect(screen.field.value).toBe('A1');
    // A new shape that does not take what is there keeps it, and says so.
    await screen.set({ uppercase: false, mask: 'AA-00' });
    expect(screen.field.value).toBe('A1');
    expect(screen.field.validationMessage).toBe('The saved value could not be read.');
  });

  test('changes nothing when a letter of a plate would be lost', async () => {
    const screen = await open({ mask: 'AAA-0000' });
    await screen.press('abc12');
    screen.select(0);
    await screen.press('x');
    expect(screen.field.value).toBe('abc-12');
    await screen.set({ value: 'ABC1234' });
    screen.select(1, 3);
    await screen.press('X');
    expect(screen.field.value).toBe('ABC-1234');
    expect([screen.field.selectionStart, screen.field.selectionEnd]).toEqual([1, 3]);
  });

  test('shows a saved text that does not fit, without cutting it', async () => {
    const screen = await open({ mask: cpf, value: '529982247251999' });
    expect(screen.field.value).toBe('529982247251999');
    expect(screen.field.validationMessage).toBe('The saved value could not be read.');
    expect(screen.sent()).toEqual(['']);
    await screen.set({ mask: '000' });
    expect(screen.field.value).toBe('529982247251999');
    await screen.set({ value: null, mask: cpf });
    expect(screen.field.value).toBe('');
    expect(screen.events.onValueChange).toHaveLength(0);
  });

  test('keeps what is there when a key, a rule or a new shape cannot change it', async () => {
    const screen = await open({ mask: cpf, value: '529982247251999' });
    await screen.press('{End}a');
    expect(screen.field.value).toBe('529982247251999');
    expect(screen.field.validationMessage).toBe('The saved value could not be read.');
    expect(screen.events.onValueChange).toHaveLength(0);
    await screen.press('{Backspace}');
    expect(screen.last().value).toBe('52998224725');
    screen.select(4, 7);
    await screen.press('a');
    expect(screen.field.value).toBe('529.982.247-25');
    expect([screen.field.selectionStart, screen.field.selectionEnd]).toEqual([4, 7]);
    // A new rule that chooses a shape too short for the content does not cut it.
    await screen.set({ mask: phone });
    await screen.set({ shape: () => 0 });
    expect(screen.field.value).toBe('52998224725');
    expect(screen.field.validationMessage).toBe('The saved value could not be read.');
    await screen.set({ shape: () => 1 });
    expect(screen.field.value).toBe('(52) 99822-4725');
  });

  test('still says that the user has finished after the shape changes', async () => {
    const screen = await open({ mask: '000' });
    await screen.press('12');
    await screen.set({ mask: '00' });
    await screen.leave();
    expect(screen.events.onChange).toEqual([{ value: '12', reason: null, text: '12' }]);
    screen.form.reset();
    await screen.settle();
    expect(screen.field.value).toBe('');
  });

  test('does not write over what a keyboard of a phone is composing', async () => {
    const screen = await open({ mask: 'AAA', uppercase: true });
    screen.select(0);
    await screen.press('a');
    // As such a keyboard does: the letters stay in the field until it lets them go.
    screen.field.dispatchEvent(new CompositionEvent('compositionstart'));
    screen.field.value = 'Abc';
    screen.field.dispatchEvent(new InputEvent('input', { isComposing: true }));
    await screen.set({ describedBy: 'help' });
    expect(screen.field.value).toBe('Abc');
    screen.field.dispatchEvent(new CompositionEvent('compositionend'));
    expect(screen.field.value).toBe('ABC');
    expect(screen.last().value).toBe('ABC');
  });

  test('tells once of a function that fails, so an application that draws again does not loop', async () => {
    const onError = vi.fn();
    const broken = () => {
      throw new Error('broken');
    };
    const screen = await open({ mask: '000', value: '123', onError, validate: broken });
    await screen.set({ describedBy: 'one' });
    expect(onError).toHaveBeenCalledTimes(1);
    await screen.set({ validate: undefined, displayFormat: broken });
    await screen.set({ describedBy: 'two' });
    expect(onError).toHaveBeenCalledTimes(2);
  });

  test('hides part of the text while it is not focused', async () => {
    const onError = vi.fn();
    const screen = await open({
      mask: cpf,
      value: '52998224725',
      onError,
      displayFormat: (text: string) => `***.${text.slice(4, 11)}-**`,
    });
    expect(screen.field.value).toBe('***.982.247-**');
    expect(screen.sent()).toEqual(['52998224725']);
    screen.field.focus();
    await settle();
    expect(screen.field.value).toBe('529.982.247-25');
    await screen.leave();
    expect(screen.field.value).toBe('***.982.247-**');
    // The whole text stays selected when the focus arrives with Tab.
    const before = document.body.insertBefore(document.createElement('input'), screen.form);
    before.focus();
    await userEvent.tab();
    await settle();
    expect([screen.field.selectionStart, screen.field.selectionEnd]).toEqual([0, 14]);
    await screen.leave();
    // And the cursor stays where a click puts it.
    await userEvent.click(screen.field, { position: { x: 14, y: 10 } });
    await settle();
    expect(screen.field.selectionStart).toBeLessThan(6);
    await screen.leave();
    await screen.set({
      displayFormat: () => {
        throw new Error('no');
      },
    });
    expect(screen.field.value).toBe('529.982.247-25');
    expect(onError).toHaveBeenCalled();
  });

  test('hides an incomplete or a wrong value too, since it is as private', async () => {
    const screen = await open({
      mask: cpf,
      validate: (value: string) => value !== '52998224700',
      displayFormat: (text: string) => text.replace(/\d/g, '*'),
    });
    await screen.press('52998');
    await screen.leave();
    expect(screen.field.value).toBe('***.**');
    screen.field.focus();
    await settle();
    expect(screen.field.value).toBe('529.98');
    await screen.set({ value: '52998224700' });
    await screen.leave();
    expect(screen.field.value).toBe('***.***.***-**');
    // What the shape cannot hold is shown as saved, so the person can tell what is wrong.
    await screen.set({ value: 'see the paper' });
    expect(screen.field.value).toBe('see the paper');
  });
  test('works with a form, the clear button and the states of the field', async () => {
    const screen = await open({
      mask: '000',
      value: '123',
      addons: [clearButton()],
      fieldClass: 'mine other',
      fieldStyle: 'color: red',
      describedBy: 'help',
      locale: 'pt-BR',
    });
    expect(screen.field.classList.contains('mine')).toBe(true);
    expect(screen.field.getAttribute('aria-describedby')).toBe('help');
    const clear = screen.find<HTMLButtonElement>('button');
    expect(clear.getAttribute('aria-label')).toBe('Limpar');
    await screen.click(clear);
    expect(screen.field.value).toBe('');
    expect(screen.last().value).toBeNull();
    screen.form.reset();
    await new Promise((resolve) => setTimeout(resolve));
    await settle();
    expect(screen.field.value).toBe('123');
    expect(screen.last().value).toBe('123');
    screen.form.addEventListener('reset', (event) => event.preventDefault());
    await screen.set({ fieldClass: undefined, readOnly: true, required: true });
    expect(screen.field.classList.contains('mine')).toBe(false);
    expect(screen.field.readOnly).toBe(true);
    expect(clear.hidden).toBe(true);
    screen.form.reset();
    await settle();
    await screen.set({ disabled: true });
    expect(screen.sent()).toEqual([]);
  });

  test('has no accessibility violation', async () => {
    const screen = await open({ mask: cpf, inputId: 'cpf', required: true });
    const label = document.createElement('label');
    label.htmlFor = 'cpf';
    label.textContent = 'CPF';
    screen.form.prepend(label);
    screen.field.focus();
    await userEvent.keyboard('5');
    await screen.leave();
    const rules = { rules: { region: { enabled: false } } };
    expect((await axe.run(screen.form, rules)).violations).toEqual([]);
  });
});

// A controlled React value that goes through something slow, such as a server: the test holds each
// answer and gives them back in order.
test('values written back late do not overwrite what was typed since', async () => {
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const answers: (() => void)[] = [];
  function App() {
    const [value, setValue] = useState<string | null>(null);
    return createElement(MaskedInput as (props: object) => never, {
      mask: phone,
      value,
      onValueChange: (change: { value: string | null }) =>
        answers.push(() => setValue(change.value)),
    });
  }
  root.render(createElement(App));
  await settle();
  const field = host.querySelector('input')!;
  const answer = async (count = answers.length) => {
    for (const give of answers.splice(0, count)) {
      give();
      await settle();
    }
  };
  await userEvent.click(field);
  await settle();
  await userEvent.keyboard('11987654321'); // complete as a landline one digit before the end
  await vi.waitFor(() => expect(answers).toHaveLength(11));
  await answer(10); // the landline comes back
  expect(field.value).toBe('(11) 98765-4321');
  await userEvent.keyboard('{Backspace}');
  await answer();
  expect(field.value).toBe('(11) 9876-5432');
  root.unmount();
  host.remove();
});

inSource('shapes and saved values', 'MaskedInput', (open) => {
  test('a digit typed over itself and the separator after it is not erased', async () => {
    const screen = await open({ mask: '000.000.000-00', value: '52998224725' });
    // The "9." of "529.982.247-25" is selected and "9" is typed.
    screen.select(2, 4);
    await screen.press('9');
    expect(screen.field.value).toBe('529.982.247-25');
  });

  test('a saved value with other fixed digits is not read as this shape', async () => {
    const screen = await open({ mask: '+55 00', value: '+44 12' });
    expect(screen.field.validationMessage).toBe('The saved value could not be read.');
  });

  test('an empty list of shapes, such as one still loading, is waited for', async () => {
    const screen = await open({});
    let failure: unknown;
    try {
      await screen.set({ mask: [] });
    } catch (error) {
      failure = error;
    }
    expect(failure).toBeUndefined();
  });

  test('a masked value with fixed lowercase letters is read back in uppercase', async () => {
    const options = { mask: '00x00', uppercase: true, deliver: 'masked' };
    const screen = await open(options);
    await screen.press('1234');
    const saved = screen.last().value;
    expect(saved).toBe('12x34');
    await screen.leave();
    await screen.set({ value: null });
    await screen.set({ value: saved });
    expect(screen.field.validationMessage).toBe('');
  });
});

// An application that only listens, without writing the value back.
test('a reset tells of the change after the form already holds it', async () => {
  const form = document.body.appendChild(document.createElement('form'));
  const root = form.appendChild(document.createElement('div'));
  const field = root.appendChild(document.createElement('input'));
  const controller = createMaskedInput(root, field);
  const seen: unknown[] = [];
  controller.update({
    mask: '000',
    value: '123',
    name: 'code',
    onValueChange: () => seen.push([new FormData(form).get('code'), field.value]),
  });
  field.select();
  await userEvent.keyboard('456');
  seen.length = 0;
  form.reset();
  await new Promise((resolve) => setTimeout(resolve));
  await settle();
  controller.destroy();
  form.remove();
  expect(seen).toEqual([['123', '123']]);
});

inSource('what is around the shape', 'MaskedInput', (open) => {
  test('is written from left to right, and stays on the side of the page', async () => {
    await import('../../src/styles/date-input.css');
    const screen = await open({ mask: '(00) 0000-0000' });
    screen.form.dir = 'rtl';
    const style = getComputedStyle(screen.field);
    // Left to right by itself, and with the sides of the page under the stylesheet.
    expect([screen.field.dir, style.unicodeBidi, style.direction, style.textAlign]).toEqual([
      'ltr',
      'plaintext',
      'rtl',
      'right',
    ]);
  });

  test('keeps the cursor when only the window is switched', async () => {
    const screen = await open({
      mask: '000000',
      value: '123456',
      displayFormat: () => '***456',
    });
    screen.field.focus();
    await screen.settle();
    screen.field.setSelectionRange(2, 2);
    // What a browser does when the window is left and comes back: the field stays the active one.
    screen.field.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    expect(screen.field.value).toBe('***456');
    screen.field.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    expect([screen.field.value, screen.field.selectionStart]).toEqual(['123456', 2]);
  });

  test('reports a rule of shapes that fails, and uses the first one', async () => {
    const onError = vi.fn();
    const shape = () => {
      throw new Error('broken');
    };
    const screen = await open({ mask: ['00-00', '000000'], shape, onError });
    await screen.press('1234');
    expect(screen.field.value).toBe('12-34');
    expect(onError).toHaveBeenCalled();
  });

  test('types over a full text of the shorter shape of a rule', async () => {
    const shape = (raw: string) => (raw.startsWith('9') ? 1 : 0);
    const screen = await open({ mask: ['000-000', '00000000'], shape, value: '123456' });
    screen.select(1);
    await screen.press('7');
    expect(screen.field.value).toBe('173-456');
  });

  test('is disabled and required, and sends nothing, while the shape is loading', async () => {
    const screen = await open({ mask: '', required: true });
    const sent = () => [...new FormData(screen.form)];
    expect([screen.field.required, sent()]).toEqual([true, []]);
    // A value that is not shown yet is neither saved as empty nor reported as missing.
    await screen.set({ value: '12' });
    expect([screen.form.checkValidity(), sent()]).toEqual([true, []]);
    await screen.set({ disabled: true });
    expect(screen.field.disabled).toBe(true);
    await screen.set({ disabled: false, mask: '00' });
    expect([screen.field.required, screen.sent()]).toEqual([true, ['12']]);
    await screen.set({ mask: '', readOnly: true });
    expect([screen.field.readOnly, screen.field.value, sent()]).toEqual([true, '12', []]);
  });
});

// What was delivered stops being waited for some time after the last delivery.
test('after a while, takes a value it had delivered as new, but not the empty one', async () => {
  const root = document.body.appendChild(document.createElement('div'));
  const field = root.appendChild(document.createElement('input'));
  const controller = createMaskedInput(root, field);
  controller.update({ mask: '00-0' });
  field.focus();
  await userEvent.keyboard('123{Backspace}4');
  expect(field.value).toBe('12-4');
  const now = Date.now();
  vi.spyOn(Date, 'now').mockReturnValue(now + 11_000);
  controller.update({ mask: '00-0', value: '123' });
  expect(field.value).toBe('12-3');
  await userEvent.keyboard('{Backspace}');
  vi.mocked(Date.now).mockReturnValue(now + 22_000);
  await userEvent.keyboard('5');
  vi.mocked(Date.now).mockReturnValue(now + 33_000);
  // A `null` may be the answer to what was unfinished, and would erase what was typed since.
  controller.update({ mask: '00-0', value: null });
  expect(field.value).toBe('12-5');
  controller.destroy();
  root.remove();
  vi.restoreAllMocks();
});
