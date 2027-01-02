// `element.value = null` empties a Web Component each time, as an application does after sending.
import { afterEach, expect, test } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../output/webcomponent/src/index';
import { timeList } from '../../output/webcomponent/src/pickers/index';
import { settle } from './entry-run';
import '../../src/styles/theme.css';
import '../../src/styles/signature-input.css';

type Element = HTMLElement & Record<string, unknown>;

afterEach(() => (document.body.innerHTML = ''));

async function mount(tag: string, options: object = {}) {
  const element = document.createElement(tag) as Element;
  Object.assign(element, { locale: 'en-US', ...options });
  document.body.append(element);
  await settle();
  const fields = () =>
    [...element.querySelectorAll<HTMLInputElement>('input.lu-date-input__field')].map(
      (field) => field.value,
    );
  return { element, fields };
}

const typed: [string, object, string][] = [
  ['lu-date-input', {}, '12242026'],
  ['lu-date-time-input', { format: 'dd/MM/yyyy HH:mm' }, '241220261430'],
  ['lu-time-input', { format: 'HH:mm' }, '1430'],
  ['lu-time-select', { format: 'HH:mm', picker: timeList() }, '1430{Enter}'],
  ['lu-date-range-input', {}, '12242026{Tab}12302026'],
  ['lu-masked-input', { mask: '000-000' }, '123456'],
  ['lu-number-input', {}, '42'],
  ['lu-time-range', { locale: 'en-GB' }, '08001700'],
];

test.each(typed)('%s is emptied by value = null every time', async (tag, options, keys) => {
  const { element, fields } = await mount(tag, options);
  for (let round = 0; round < 2; round++) {
    element.querySelector('input')!.focus();
    await userEvent.keyboard(keys);
    await settle();
    expect(fields().join('')).not.toBe('');
    (document.activeElement as HTMLElement).blur();
    element.value = null;
    await settle();
    expect(fields().join('')).toBe('');
  }
});

// Writing each change back is how plain pages follow an element.
// A Time Select has no unfinished text: what is typed only moves in its list.
test.each(typed.filter(([tag]) => tag !== 'lu-time-select'))(
  '%s keeps unfinished text when its changes are written back',
  async (...given) => {
    const [tag, options, keys] = given;
    const { element, fields } = await mount(tag, options);
    element.onValueChange = (change: { value: unknown }) => (element.value = change.value);
    element.querySelector('input')!.focus();
    await userEvent.keyboard(keys.slice(0, 1));
    await settle();
    expect(fields().join('')).not.toBe('');
    await userEvent.keyboard(keys.slice(1));
    await settle();
    const complete = fields();
    await userEvent.keyboard('{Backspace}');
    await settle();
    expect(fields()).not.toEqual(complete);
    expect(fields().join('')).not.toBe('');
  },
);

test('lu-signature-input is emptied by value = null every time', async () => {
  const { element } = await mount('lu-signature-input');
  const canvas = element.querySelector('canvas')!;
  for (let round = 0; round < 2; round++) {
    await userEvent.dragAndDrop(canvas, canvas, {
      sourcePosition: { x: 30, y: 30 },
      targetPosition: { x: 200, y: 60 },
    });
    await settle();
    expect(canvas.getAttribute('aria-label')).toBe('Signature: signed');
    element.value = null;
    await settle();
    expect(canvas.getAttribute('aria-label')).not.toBe('Signature: signed');
  }
});

test.each([
  ['lu-lookup', (element: Element) => element.querySelector('input')!.value],
  ['lu-tag-input', (element: Element) => element.querySelector('.lu-tags')!.textContent],
])('%s is emptied by value = null every time', async (tag, shown) => {
  const { element } = await mount(tag, { options: [{ id: 1, name: 'Ana' }] });
  for (let round = 0; round < 2; round++) {
    await userEvent.click(element.querySelector('input')!);
    await settle();
    await userEvent.keyboard('{ArrowDown}{Enter}{Escape}');
    await settle();
    expect(shown(element)).toContain('Ana');
    (document.activeElement as HTMLElement).blur();
    element.value = null;
    await settle();
    expect(shown(element)).not.toContain('Ana');
  }
});

test('lu-attachment-input is emptied by value = null every time', async () => {
  const { element } = await mount('lu-attachment-input', { multiple: true });
  const names = () => element.querySelectorAll('.lu-attachment-input__name').length;
  for (let round = 0; round < 2; round++) {
    await userEvent.upload(element.querySelector('input')!, new File(['a'], 'note.txt'));
    await settle();
    expect(names()).toBe(1);
    element.value = null;
    await settle();
    expect(names()).toBe(0);
  }
});

/** A page that keeps each change, to write it back when the test says, as after a slow server. */
function kept(element: Element) {
  const changes: unknown[] = [];
  element.onValueChange = (change: { value: unknown }) => changes.push(change.value);
  return {
    changes,
    async write(value: unknown) {
      element.value = value;
      await settle();
    },
  };
}

// A Time Select and a Number Input deliver no `null` while typing.
const unfinished = typed.filter(([tag]) => !['lu-time-select', 'lu-number-input'].includes(tag));

test.each(unfinished)('%s is not emptied by a late null of its own', async (tag, options, keys) => {
  const { element, fields } = await mount(tag, options);
  const app = kept(element);
  element.querySelector('input')!.focus();
  await userEvent.keyboard(keys);
  await settle();
  const complete = fields();
  expect(app.changes[0]).toBeNull();
  for (const value of [...app.changes]) {
    await app.write(value);
    expect(fields()).toEqual(complete);
  }
  // With nothing on the way, a `null` is meant.
  await app.write(null);
  expect(fields().join('')).toBe('');
});

test.each(typed)('%s is emptied after sending with Enter', async (tag, options, keys) => {
  const { element, fields } = await mount(tag, options);
  const app = kept(element);
  element.querySelector('input')!.focus();
  await userEvent.keyboard(`${keys}{Enter}`);
  await settle();
  expect(fields().join('')).not.toBe('');
  await app.write(null);
  expect(fields().join('')).toBe('');
});

test.each(unfinished)('%s is emptied from outside what never wrote back', async (...given) => {
  const [tag, options, keys] = given;
  const { element, fields } = await mount(tag, options);
  const app = kept(element);
  element.querySelector('input')!.focus();
  await userEvent.keyboard(keys);
  await settle();
  (document.activeElement as HTMLElement).blur();
  await app.write(null);
  expect(fields().join('')).toBe('');
});

test('lu-date-input keeps what is newer than a late value', async () => {
  const { element, fields } = await mount('lu-date-input');
  const app = kept(element);
  element.querySelector('input')!.focus();
  await userEvent.keyboard('12242026{Backspace}7');
  await settle();
  for (const value of [...app.changes]) await app.write(value);
  expect(fields()).toEqual(['12/24/2027']);
});

test('lu-lookup keeps the record chosen after a late null of what was typed', async () => {
  const { element } = await mount('lu-lookup', {
    mode: 'lookup',
    options: [{ id: 1, name: 'Ana' }],
  });
  const app = kept(element);
  const field = element.querySelector('input')!;
  field.focus();
  await userEvent.keyboard('An');
  await settle();
  await userEvent.keyboard('{ArrowDown}{Enter}');
  await settle();
  expect([app.changes[0], app.changes.at(-1), field.value]).toEqual([null, 1, 'Ana']);
  await app.write(null);
  expect(field.value).toBe('Ana');
});

test('lu-attachment-input keeps the file after a late null of its upload', async () => {
  let done = () => {};
  const upload = () =>
    new Promise((resolve) => (done = () => resolve({ id: 1, name: 'note.txt', size: 1 })));
  const { element } = await mount('lu-attachment-input', { upload });
  const app = kept(element);
  const field = element.querySelector('input')!;
  await userEvent.upload(field, new File(['a'], 'note.txt'));
  await settle();
  done();
  await settle();
  expect(app.changes[0]).toBeNull();
  field.focus();
  await app.write(null);
  expect(element.querySelectorAll('.lu-attachment-input__name')).toHaveLength(1);
});

test('lu-signature-input keeps the new drawing after a late null of the one cleared', async () => {
  const { element } = await mount('lu-signature-input');
  const app = kept(element);
  const canvas = element.querySelector('canvas')!;
  const draw = async () => {
    await userEvent.dragAndDrop(canvas, canvas, {
      sourcePosition: { x: 30, y: 30 },
      targetPosition: { x: 200, y: 60 },
    });
    await settle();
  };
  await draw();
  await userEvent.click(element.querySelector('.lu-signature-input__clear')!);
  await draw();
  canvas.tabIndex = 0;
  canvas.focus();
  expect(app.changes).toContain(null);
  await app.write(null);
  expect(canvas.getAttribute('aria-label')).toBe('Signature: signed');
});

test('the value given last replaces what was typed and never written back', async () => {
  const { element, fields } = await mount('lu-time-input', { format: 'HH:mm', value: '09:00' });
  kept(element);
  element.querySelector('input')!.select();
  await userEvent.keyboard('1000');
  (document.activeElement as HTMLElement).blur();
  element.value = '09:00';
  await settle();
  expect(fields()).toEqual(['09:00']);
});

test('a value written from onChange while the options are applied is shown', async () => {
  const { element, fields } = await mount('lu-time-input', { format: 'HH:mm', max: '12:00' });
  element.onChange = () => (element.value = '08:00');
  element.querySelector('input')!.focus();
  await userEvent.keyboard('1500');
  element.max = '18:00';
  await settle();
  expect(fields()).toEqual(['08:00']);
});
