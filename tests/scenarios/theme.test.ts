import { expect, test } from 'vitest';
import { inEveryTarget } from './run';

inEveryTarget('style options', (open) => {
  test('classes are added to each part without replacing the library ones', async () => {
    const screen = await open({ rootClass: 'patient wide', fieldClass: 'large' });
    expect([...screen.root.classList]).toEqual(
      expect.arrayContaining(['lu-date-input', 'patient', 'wide']),
    );
    expect([...screen.field.classList]).toEqual(
      expect.arrayContaining(['lu-date-input__field', 'large']),
    );
    await screen.set({ rootClass: undefined, fieldClass: 'small' });
    expect(screen.root.classList.contains('patient')).toBe(false);
    expect(screen.field.classList.contains('large')).toBe(false);
    expect(screen.field.classList.contains('lu-date-input__field')).toBe(true);
    expect(screen.field.classList.contains('small')).toBe(true);
  });

  test('styles are applied to each part from the start', async () => {
    const screen = await open({ rootStyle: { width: '300px' }, fieldStyle: 'color: red' });
    expect(screen.root.style.width).toBe('300px');
    expect(screen.field.style.color).toBe('red');
  });

  test('styles can change and be removed without losing the text', async () => {
    const screen = await open({ fieldStyle: { borderRadius: 8 } });
    expect(screen.field.style.borderRadius).toBe('8px');
    await screen.press('24');
    await screen.set({ fieldStyle: { color: 'blue' } });
    expect(screen.field.style.borderRadius).toBe('');
    expect(screen.field.style.color).toBe('blue');
    await screen.set({ fieldStyle: undefined });
    expect(screen.field.style.color).toBe('');
    expect(screen.field.value).toBe('24');
  });

  test('the input works without any stylesheet of the library', async () => {
    const screen = await open({ size: 'large' });
    expect(getComputedStyle(screen.root).display).not.toBe('inline-flex');
    await screen.press('24122026');
    expect(screen.last()?.value).toBe('2026-12-24');
  });
});
