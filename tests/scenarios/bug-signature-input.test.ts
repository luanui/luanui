// Bugs found in the Signature Input. Each test asserts the right behavior.
import { afterEach, describe, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { frameworks } from '../hosts/every';
import type { Options } from '../hosts/host';
import '../../src/styles/theme.css';
import '../../src/styles/signature-input.css';

afterEach(() => {
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

async function settle() {
  for (let round = 0; round < 3; round++) {
    await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
  }
}

async function mount(start: (typeof frameworks)[number][1], options: object, parent = 'div') {
  const form = document.body.appendChild(document.createElement('form'));
  const outer = form.appendChild(document.createElement(parent));
  const container = outer.appendChild(document.createElement('div'));
  const app = await start(
    container,
    { locale: 'en-US', name: 'sign', ...options } as unknown as Options,
    'SignatureInput',
  );
  await settle();
  const canvas = container.querySelector('canvas')!;
  const draw = async () => {
    await userEvent.dragAndDrop(canvas, canvas, {
      sourcePosition: { x: 30, y: 30 },
      targetPosition: { x: 200, y: 60 },
    });
    await settle();
  };
  const signed = () => canvas.getAttribute('aria-label') === 'Signature: signed';
  return { app, outer, container, draw, signed };
}

describe.each(frameworks)('signature input bugs in %s', (_name, start) => {
  test('is not drawn on inside a disabled fieldset', async () => {
    const onValueChange = vi.fn();
    const screen = await mount(start, { onValueChange }, 'fieldset');
    (screen.outer as HTMLFieldSetElement).disabled = true;
    await screen.draw();
    expect(onValueChange).not.toHaveBeenCalled();
    screen.app.remove();
  });
});

describe('signature input bugs in webcomponent', () => {
  test('is emptied by value = null every time, not only the first', async () => {
    const start = frameworks.find(([name]) => name === 'webcomponent')![1];
    const screen = await mount(start, {});
    // Without the listener of the host, as a plain page that only empties after sending.
    const element = screen.container.querySelector('lu-signature-input') as HTMLElement & {
      value: unknown;
    };
    await screen.draw();
    element.value = null;
    await settle();
    expect(screen.signed()).toBe(false);
    await screen.draw();
    element.value = null;
    await settle();
    expect(screen.signed()).toBe(false);
    screen.app.remove();
  });
});
