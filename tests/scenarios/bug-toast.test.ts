import { createElement as h, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { createApp, defineComponent, h as v, ref, withDirectives } from 'vue';
import * as reactPackage from '../../packages/react/src/index';
import * as vuePackage from '../../packages/vue/src/index';
import '../../src/styles/theme.css';
import '../../src/styles/toaster.css';
import { toast } from '../../src/toaster/toast';

const find = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
const wait = (ms = 300) => new Promise((resolve) => setTimeout(resolve, ms));
let destroy = () => {};

function empty() {
  let button: HTMLElement | null;
  while ((button = document.querySelector('.lu-toaster__close'))) button.click();
}

describe('bug hunt: toast', () => {
  afterEach(async () => {
    empty();
    destroy();
    destroy = () => {};
    await wait(50);
    document.body.replaceChildren();
  });

  test('React: a message with its own content keeps it when its modal window is removed', async () => {
    const { Toaster, toast } = reactPackage;
    function Window({ save }: { save(): void }) {
      const dialog = useRef<HTMLDialogElement>(null);
      useEffect(() => dialog.current!.showModal(), []);
      return h('dialog', { ref: dialog }, h('button', { id: 'save', onClick: save }, 'Save'));
    }
    function App() {
      const [open, setOpen] = useState(true);
      return h(
        'div',
        null,
        h(Toaster, {
          renderMessage: (m: { text: string }) => h('b', null, m.text),
        }),
        open &&
          h(Window, {
            save: () => {
              setOpen(false);
              toast.success('Saved');
            },
          }),
      );
    }
    const root = createRoot(document.body.appendChild(document.createElement('div')));
    destroy = () => root.unmount();
    root.render(h(App));
    await wait();
    await userEvent.click(find('#save'));
    await wait();
    expect(find('.lu-toaster__content').textContent).toBe('Saved');
  });

  test('Vue: a message with its own content keeps it when its modal window is removed', async () => {
    const { Toaster, toast } = vuePackage;
    const open = ref(true);
    const app = createApp(
      defineComponent({
        setup: () => () =>
          v('div', [
            v(Toaster, null, {
              message: ({ record }: { record: { text: string } }) => v('b', record.text),
            }),
            open.value
              ? withDirectives(
                  v('dialog', [
                    v(
                      'button',
                      {
                        id: 'save',
                        onClick: () => {
                          open.value = false;
                          toast.success('Saved');
                        },
                      },
                      'Save',
                    ),
                  ]),
                  [[{ mounted: (node: HTMLDialogElement) => node.showModal() }]],
                )
              : null,
          ]),
      }),
    );
    app.mount(document.body.appendChild(document.createElement('div')));
    destroy = () => app.unmount();
    await wait();
    await userEvent.click(find('#save'));
    await wait();
    expect(find('.lu-toaster__content').textContent).toBe('Saved');
  });

  test('messages go inside a modal window that is in a shadow root', async () => {
    const host = document.body.appendChild(document.createElement('div'));
    const shadow = host.attachShadow({ mode: 'open' });
    const dialog = shadow.appendChild(document.createElement('dialog'));
    dialog.style.cssText = 'width:100vw;height:100vh;max-width:none;max-height:none';
    dialog.append(document.createElement('input'));
    dialog.showModal();
    toast({ text: 'inside', duration: 0 });
    await wait();
    const close = find('.lu-toaster__close');
    const box = close.getBoundingClientRect();
    // What a person would click there.
    const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    expect(top).toBe(close);
    dialog.close();
    await vi.waitFor(() => expect(dialog.open).toBe(false));
  });
});
