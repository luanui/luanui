import axe from 'axe-core';
import { expect, test } from 'vitest';
import type { Options } from '../hosts/host';
import { inEveryTarget, type Open } from './run';

async function openWithLabel(open: Open, options: Options = {}) {
  const screen = await open({ inputId: 'birth', describedBy: 'help', ...options });
  screen.form.insertAdjacentHTML(
    'afterbegin',
    '<label for="birth">Date of birth</label><p id="help">As in the document</p>',
  );
  return screen;
}

async function violations(form: HTMLElement) {
  const { violations } = await axe.run(form, {
    runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
  });
  return violations.map((violation) => violation.id);
}

inEveryTarget('accessibility', (open) => {
  test('a label and a description can be connected to the input', async () => {
    const screen = await openWithLabel(open);
    expect([...screen.field.labels!].map((label) => label.textContent)).toEqual(['Date of birth']);
    expect(screen.field.getAttribute('aria-describedby')).toBe('help');
    screen.form.querySelector('label')!.click();
    expect(document.activeElement).toBe(screen.field);
  });

  test('without options, no empty or false attribute is written', async () => {
    const screen = await open();
    for (const name of [
      'id',
      'aria-describedby',
      'aria-invalid',
      'disabled',
      'readonly',
      'required',
    ]) {
      expect(screen.field.hasAttribute(name), name).toBe(false);
    }
  });

  test('an error is announced, but not while the date is being typed', async () => {
    const screen = await openWithLabel(open);
    await screen.press('24');
    expect(screen.field.hasAttribute('aria-invalid')).toBe(false);
    await screen.leave();
    expect(screen.field.getAttribute('aria-invalid')).toBe('true');
  });

  test('the application can mark an error', async () => {
    const screen = await openWithLabel(open, { value: '1990-05-10', invalid: true });
    expect(screen.field.getAttribute('aria-invalid')).toBe('true');
    expect(screen.root.hasAttribute('data-invalid')).toBe(true);
    await screen.set({ invalid: false });
    expect(screen.field.hasAttribute('aria-invalid')).toBe(false);
  });

  test('there are no violations in any state', async () => {
    const screen = await openWithLabel(open, { required: true });
    expect(await violations(screen.form)).toEqual([]);
    await screen.press('30022026');
    expect(await violations(screen.form)).toEqual([]);
    await screen.set({ disabled: true });
    expect(await violations(screen.form)).toEqual([]);
    await screen.set({ disabled: false, readOnly: true });
    expect(await violations(screen.form)).toEqual([]);
  });
});
