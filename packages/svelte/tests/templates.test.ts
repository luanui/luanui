// Snippets of an application in the parts of the choosers.
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import App from './app.svelte';

interface Controls {
  mark(sign: string): void;
  plain(): void;
  drop(): void;
  rename(): void;
  say(text: string): { update(next: { text: string }): void; close(): void };
}

let destroy = () => {};
afterEach(() => {
  destroy();
  document.body.replaceChildren();
});

const all = (selector: string) =>
  Array.from(document.querySelectorAll<HTMLElement>(selector), (node) =>
    node.textContent!.replace(/\s+/g, ' ').trim(),
  );
const find = <Type extends HTMLElement>(selector: string) =>
  document.querySelector<Type>(selector)!;

function open(tagged: boolean) {
  const used: string[] = [];
  const target = document.body.appendChild(document.createElement('div'));
  const app = mount(App, { target, props: { tagged, used } }) as unknown as Controls;
  flushSync();
  destroy = () => void unmount(app as never);
  return { app, used };
}

test('draws the parts of the Lookup with the context and state of the application', async () => {
  const { app, used } = open(false);
  const field = find<HTMLInputElement>('.lu-lookup__field');
  await userEvent.click(field);
  await vi.waitFor(() => expect(all('.mine')).toEqual(['Ana dark * i', 'Bia dark * i']));
  expect(all('.lu-lookup__group-name i')).toEqual(['ADULTS']);
  await userEvent.click(find('.mine button'));
  expect(used).toEqual(['Ana']);
  expect(field.value).toBe('');
  app.mark('!');
  await vi.waitFor(() => expect(all('.mine')[0]).toBe('Ana dark ! i'));
  await userEvent.keyboard('zz');
  await vi.waitFor(() => expect(all('.lu-lookup__status u')).toEqual(['no zz']));
  await userEvent.keyboard('{Backspace}{Backspace}{ArrowDown}{ArrowDown}{Enter}');
  await vi.waitFor(() => expect(all('.lu-lookup__selected b')).toEqual(['Bia!']));
  expect(field.value).toBe('Bia');
  await vi.waitFor(() => expect(all('.mine')).toEqual([]));
  await userEvent.click(field);
  await vi.waitFor(() => expect(all('.mine')).toHaveLength(2));
  app.plain();
  await vi.waitFor(() => expect(all('.lu-lookup__label')).toEqual(['Ana', 'Bia']));
  expect(all('.mine')).toEqual([]);
});

test('draws the tags', async () => {
  const { app } = open(true);
  await vi.waitFor(() => expect(all('.lu-tag em')).toEqual(['Ana', 'pollen?']));
  app.drop();
  await vi.waitFor(() => expect(all('.lu-tag')).toEqual([]));
});

test('draws the files and the messages', async () => {
  const target = document.body.appendChild(document.createElement('div'));
  const app = mount(App, { target, props: { others: true } }) as unknown as Controls;
  flushSync();
  destroy = () => void unmount(app as never);
  await vi.waitFor(() => expect(all('.lu-attachment-input__item em')).toEqual(['exam.pdf ready']));
  await vi.waitFor(() => expect(all('tbody em')).toEqual(['Ana', 'Bia']));
  expect(all('thead i')).toEqual(['NAME']);
  // The cell stays when its record changes.
  const cell = find('tbody em');
  app.rename();
  await vi.waitFor(() => expect(all('tbody em')).toEqual(['Ann', 'Bia']));
  expect(find('tbody em')).toBe(cell);
  await vi.waitFor(() => expect(all('u')).toEqual(['nobody']));
  await vi.waitFor(() => expect(all('s')).toEqual(['down']));
  await vi.waitFor(() => expect(all('.booked')).toEqual(['x']));
  expect(all('.column')).toEqual(['ANA']);
  const shown = app.say('Saved');
  await vi.waitFor(() => expect(all('.lu-toaster__content em')).toEqual(['Saved']));
  shown.update({ text: 'Sent' });
  await vi.waitFor(() => expect(all('.lu-toaster__content em')).toEqual(['Sent']));
  shown.close();
  await vi.waitFor(() => expect(all('.lu-toaster__content')).toEqual([]));
});
