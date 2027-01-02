import { afterEach, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { createApp, h, nextTick, reactive, ref } from 'vue';
import {
  AttachmentInput,
  DateInput,
  DateRangeInput,
  DateTimeInput,
  Lookup,
  MaskedInput,
  NumberInput,
  TagInput,
  TimeInput,
  TimeSelect,
} from '../src/index';

let unmount = () => {};

afterEach(() => {
  unmount();
  document.body.replaceChildren();
});

function open(options: () => Record<string, unknown>) {
  const container = document.body.appendChild(document.createElement('div'));
  const app = createApp({ render: () => h(DateInput, { format: 'dd/MM/yyyy', ...options() }) });
  app.mount(container);
  unmount = () => app.unmount();
  return container.querySelector<HTMLInputElement>('.lu-date-input__field')!;
}

async function type(field: HTMLInputElement, keys: string) {
  field.focus();
  await userEvent.keyboard(keys);
  await nextTick();
}

test('v-model shows the value and follows the user', async () => {
  const value = ref<string | null>('2026-12-24');
  const onValueChange = vi.fn();
  const field = open(() => ({
    modelValue: value.value,
    'onUpdate:modelValue': (next: string | null) => (value.value = next),
    onValueChange,
  }));
  expect(field.value).toBe('24/12/2026');
  field.select();
  await type(field, '01022027');
  expect(value.value).toBe('2027-02-01');
  expect(onValueChange).toHaveBeenLastCalledWith(expect.objectContaining({ value: '2027-02-01' }));
});

test('v-model shows a new value of the application', async () => {
  const value = ref<string | null>(null);
  const field = open(() => ({
    modelValue: value.value,
    'onUpdate:modelValue': (next: string | null) => (value.value = next),
  }));
  value.value = '2026-03-05';
  await nextTick();
  expect(field.value).toBe('05/03/2026');
});

test('an unfinished date is no value, and stays on screen', async () => {
  const value = ref<string | null>('2026-12-24');
  const field = open(() => ({
    modelValue: value.value,
    'onUpdate:modelValue': (next: string | null) => (value.value = next),
  }));
  field.select();
  await type(field, '24');
  expect(value.value).toBeNull();
  expect(field.value).toBe('24');
});

test('works with the plain value option too', async () => {
  const onValueChange = vi.fn();
  const field = open(() => ({ value: '2026-12-24', onValueChange }));
  expect(field.value).toBe('24/12/2026');
  field.select();
  await type(field, '1');
  expect(onValueChange).toHaveBeenCalledTimes(1);
});

test('the Date Time Input has v-model too', async () => {
  const value = ref<string | null>('2026-12-24T17:30:00Z');
  const container = document.body.appendChild(document.createElement('div'));
  const app = createApp({
    render: () =>
      h(DateTimeInput, {
        format: 'dd/MM/yyyy HH:mm',
        displayZone: 'UTC',
        modelValue: value.value,
        'onUpdate:modelValue': (next: string | null) => (value.value = next),
      }),
  });
  app.mount(container);
  unmount = () => app.unmount();
  const field = container.querySelector<HTMLInputElement>('.lu-date-input__field')!;
  expect(field.value).toBe('24/12/2026 17:30');
  field.select();
  await type(field, '010220270800');
  expect(value.value).toBe('2027-02-01T08:00:00Z');
});

test('a side of a period changed in place is shown', async () => {
  const value = reactive({ start: '2026-12-10', end: '2026-12-12' });
  const container = document.body.appendChild(document.createElement('div'));
  const app = createApp({
    render: () => h(DateRangeInput, { format: 'dd/MM/yyyy', modelValue: value }),
  });
  app.mount(container);
  unmount = () => app.unmount();
  value.start = '2026-12-01';
  await nextTick();
  await nextTick();
  expect(container.querySelector('input')!.value).toBe('01/12/2026');
});

test('the Time Input has v-model too', async () => {
  const value = ref<string | null>('14:30');
  const container = document.body.appendChild(document.createElement('div'));
  const app = createApp({
    render: () =>
      h(TimeInput, {
        format: 'HH:mm',
        modelValue: value.value,
        'onUpdate:modelValue': (next: string | null) => (value.value = next),
      }),
  });
  app.mount(container);
  unmount = () => app.unmount();
  const field = container.querySelector<HTMLInputElement>('.lu-date-input__field')!;
  expect(field.value).toBe('14:30');
  field.select();
  await type(field, '0800');
  expect(value.value).toBe('08:00');
});

test('the Time Select has v-model too', async () => {
  const value = ref<string | null>('09:00');
  const container = document.body.appendChild(document.createElement('div'));
  const app = createApp({
    render: () =>
      h(TimeSelect, {
        format: 'HH:mm',
        modelValue: value.value,
        'onUpdate:modelValue': (next: string | null) => (value.value = next),
      }),
  });
  app.mount(container);
  unmount = () => app.unmount();
  const field = container.querySelector<HTMLInputElement>('.lu-date-input__field')!;
  expect(field.value).toBe('09:00');
  await type(field, '{ArrowDown}{ArrowDown}{Enter}');
  expect(value.value).toBe('09:30');
});

test.each([
  ['Lookup', Lookup, 1, '.lu-lookup__clear', null],
  ['TagInput', TagInput, [1, 2], '.lu-tag__remove', [2]],
] as const)('v-model binds the %s both ways', async (_name, component, start, button, after) => {
  const value = ref<unknown>(start);
  const options = [
    { id: 1, name: 'One' },
    { id: 2, name: 'Two' },
  ];
  const container = document.body.appendChild(document.createElement('div'));
  const app = createApp({
    render: () =>
      h(component, {
        options,
        modelValue: value.value,
        'onUpdate:modelValue': (next: unknown) => (value.value = next),
      }),
  });
  app.mount(container);
  unmount = () => app.unmount();
  await nextTick();
  expect(container.textContent + container.querySelector('input')!.value).toContain('One');
  container.querySelector<HTMLButtonElement>(button)!.click();
  await nextTick();
  expect(value.value).toEqual(after);
});

test.each([
  ['MaskedInput', MaskedInput, { mask: '000' }, '12', '123'],
  ['NumberInput', NumberInput, { locale: 'en-US' }, '12', '123'],
] as const)('v-model binds the %s both ways', async (_name, component, options, start, after) => {
  const value = ref<string | null>(start);
  const container = document.body.appendChild(document.createElement('div'));
  const app = createApp({
    render: () =>
      h(component as typeof DateInput, {
        ...(options as object),
        modelValue: value.value,
        'onUpdate:modelValue': (next: string | null) => (value.value = next),
      }),
  });
  app.mount(container);
  unmount = () => app.unmount();
  await nextTick();
  const field = container.querySelector<HTMLInputElement>('input')!;
  expect(field.value).toBe(start);
  field.setSelectionRange(2, 2);
  await type(field, '3');
  expect(value.value).toBe(after);
});

test('v-model binds the AttachmentInput both ways', async () => {
  const value = ref<unknown>([{ id: 1, name: 'exam.pdf' }]);
  const container = document.body.appendChild(document.createElement('div'));
  const app = createApp({
    render: () =>
      h(AttachmentInput, {
        modelValue: value.value as never,
        'onUpdate:modelValue': (next: unknown) => (value.value = next),
      }),
  });
  app.mount(container);
  unmount = () => app.unmount();
  await nextTick();
  container.querySelector<HTMLButtonElement>('[aria-label="Remove: exam.pdf"]')!.click();
  await vi.waitFor(() => expect(value.value).toEqual([]));
});
