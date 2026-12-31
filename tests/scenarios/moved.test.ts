// A page may move a Web Component, as when it sorts a list or changes its layout. The browser then
// disconnects and connects it again, and nothing of what the person has done may be lost.
import { afterEach, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../output/webcomponent/src/index';
import { calendar, timeList } from '../../src/pickers/index';
import '../../src/styles/theme.css';
import '../../src/styles/signature-input.css';

type Made = HTMLElement & Record<string, unknown>;

afterEach(() => document.body.replaceChildren());

const settle = () => new Promise((resolve) => setTimeout(resolve, 60));
const place = () => document.body.appendChild(document.createElement('form'));

function make(parent: Node, tag: string, options: Record<string, unknown> = {}): Made {
  const element = Object.assign(document.createElement(tag), options);
  parent.appendChild(element);
  return element as Made;
}

const fieldOf = (element: Element) => element.querySelector('input')!;

test('a moved element keeps what the person has written, drawn and chosen', async () => {
  const from = place();
  const to = place();
  const released = vi.fn();
  const masked = make(from, 'lu-masked-input', {
    mask: '00-00',
    name: 'code',
    fieldRef: (field: unknown) => field || released(),
  });
  const signature = make(from, 'lu-signature-input', { name: 'sign', rootStyle: 'width: 300px' });
  const attachment = make(from, 'lu-attachment-input', { name: 'files', multiple: true });
  await settle();

  const field = fieldOf(masked);
  field.focus();
  await userEvent.keyboard('1234');
  const canvas = signature.querySelector('canvas')!;
  const box = canvas.getBoundingClientRect();
  const pointer = (type: string, x: number) =>
    canvas.dispatchEvent(
      new PointerEvent(type, {
        pointerId: 1,
        pointerType: 'mouse',
        button: 0,
        bubbles: true,
        clientX: box.left + x,
        clientY: box.top + 20,
      }),
    );
  // The browser only captures a pointer that exists.
  canvas.setPointerCapture = () => {};
  pointer('pointerdown', 20);
  pointer('pointermove', 200);
  pointer('pointerup', 200);
  await userEvent.upload(fieldOf(attachment), new File(['a'], 'a.txt', { type: 'text/plain' }));
  await settle();
  const before = new FormData(from);
  const drawn = (before.get('sign') as File).size;
  expect(drawn).toBeGreaterThan(0);

  to.append(masked, signature, attachment);
  await settle();

  expect(fieldOf(masked)).toBe(field);
  expect(field.value).toBe('12-34');
  expect(released).not.toHaveBeenCalled();
  expect(signature.querySelector('canvas')).toBe(canvas);
  const after = new FormData(to);
  expect(after.get('code')).toBe('1234');
  expect((after.get('sign') as File).size).toBe(drawn);
  expect((after.get('files') as File).name).toBe('a.txt');
  expect(to.querySelectorAll('.lu-attachment-input__item')).toHaveLength(1);

  // Taken out and put back at once, with an option given meanwhile.
  masked.remove();
  masked.value = '5678';
  to.append(masked);
  await settle();
  expect(field.value).toBe('56-78');
});

test('what was open closes when the element is moved, and opens again', async () => {
  const from = place();
  const to = place();
  const lookup = make(from, 'lu-lookup', { options: [{ id: 1, name: 'Ana' }] });
  const time = make(from, 'lu-time-select', { picker: timeList() });
  const date = make(from, 'lu-date-input', { picker: calendar() });
  const openers = [
    [lookup, () => userEvent.click(fieldOf(lookup))],
    [time, () => userEvent.click(fieldOf(time))],
    [date, () => userEvent.click(date.querySelector('button')!)],
  ] as const;
  const open = () => document.querySelectorAll('dialog[open], :popover-open').length;
  await settle();

  for (const [element, click] of openers) {
    await click();
    await vi.waitFor(() => expect(open()).toBe(1));
    to.append(element);
    await vi.waitFor(() => expect(open()).toBe(0));
    expect(element.querySelector('[aria-expanded="true"]:not(.lu-lookup__search)')).toBeNull();
    (document.activeElement as HTMLElement).blur();
    await click();
    await vi.waitFor(() => expect(open()).toBe(1));
    await userEvent.keyboard('{Escape}');
    await vi.waitFor(() => expect(open()).toBe(0));
  }

  const toaster = make(from, 'lu-toaster');
  await settle();
  const { toast } = await import('../../output/webcomponent/src/toaster/toast');
  const message = toast.info('Still here', { duration: 0 });
  await vi.waitFor(() => expect(open()).toBe(1));
  to.append(toaster);
  await vi.waitFor(() => expect(toaster.querySelector('section:popover-open')).not.toBeNull());
  message.close();
});

test('a form is reset after the element is moved into a shadow root', async () => {
  const host = document.body.appendChild(document.createElement('div'));
  const form = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('form'));
  const from = place();
  const elements = [
    make(from, 'lu-date-input', { value: '2026-12-24', format: 'dd/MM/yyyy' }),
    make(from, 'lu-masked-input', { value: '1234', mask: '00-00' }),
  ];
  await settle();
  form.append(...elements);
  await settle();
  const fields = elements.map(fieldOf);
  for (const field of fields) {
    field.value = '';
    field.dispatchEvent(new Event('input', { bubbles: true }));
  }
  form.reset();
  await settle();
  expect(fields.map((field) => field.value)).toEqual(['24/12/2026', '12-34']);
});

test('an element taken out of the page is released, and starts again when put back', async () => {
  const from = place();
  const fieldRef = vi.fn();
  const masked = make(from, 'lu-masked-input', { value: '1234', mask: '00-00', fieldRef });
  const date = make(from, 'lu-date-input', { value: '2026-12-24', format: 'dd/MM/yyyy' });
  await settle();

  masked.remove();
  date.remove();
  await settle();
  expect(fieldRef).toHaveBeenLastCalledWith(null);

  from.append(masked, date);
  await settle();
  expect(fieldRef).toHaveBeenLastCalledWith(fieldOf(masked));
  expect([fieldOf(masked).value, fieldOf(date).value]).toEqual(['12-34', '24/12/2026']);
});
