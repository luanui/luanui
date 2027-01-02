// What a form sends stays, also after the framework draws the component again without the controller
// being told, as React does when what is around the component changes.
import { afterEach, describe, expect, test } from 'vitest';
import { userEvent } from 'vitest/browser';
import { frameworks } from '../hosts/every';
import type { Component, Options } from '../hosts/host';
import { settle } from './entry-run';

const name = 'entry';
const options = [{ id: 1, name: 'Ana' }];
const period = { startName: 'from', endName: 'to' };
const cases: [Component, object][] = [
  ['DateInput', { name, value: '2026-12-24' }],
  ['DateTimeInput', { name, value: '2026-12-24T14:30:00Z' }],
  ['TimeInput', { name, value: '14:30' }],
  ['TimeSelect', { name, value: '14:30' }],
  ['DateRangeInput', { ...period, value: { start: '2026-12-24', end: '2026-12-30' } }],
  ['TimeRange', { ...period, value: { start: '08:00', end: '17:00' } }],
  ['MaskedInput', { name, mask: '000-000', value: '123456' }],
  ['NumberInput', { name, value: 42 }],
  ['Lookup', { name, options, value: 1 }],
  ['TagInput', { name, options, value: [1] }],
  ['SignatureInput', { name, value: 'signature.png' }],
  ['AttachmentInput', { name, multiple: true }],
  ['AttachmentInput', { name, multiple: true, upload: async () => ({ id: 'A1' }) }],
];

describe.each(frameworks)('what a form sends in %s', (_target, start) => {
  let remove: (() => void) | undefined;

  afterEach(() => {
    remove?.();
    document.body.innerHTML = '';
  });

  test.each(cases)('stays when a %s is drawn again', async (component, given) => {
    const form = document.body.appendChild(document.createElement('form'));
    const container = form.appendChild(document.createElement('div'));
    const app = await start(container, { ...given } as Options, component);
    remove = app.remove;
    await settle();
    if (component === 'AttachmentInput') {
      await userEvent.upload(form.querySelector('input')!, new File(['a'], 'note.txt'));
      await settle();
    }
    const sent = () =>
      [...new FormData(form)].map(([key, value]) => [key, (value as File).name ?? value]);
    const before = sent();
    // Also the empty file that a Signature Input with a saved image sends.
    expect(before.some(([, value]) => value)).toBe(true);
    // The size is drawn by the framework alone.
    await app.set({ size: 'large' });
    await settle();
    expect(sent()).toEqual(before);
    form.reset();
    await settle();
    await app.set({ size: 'small' });
    await settle();
    // A reset goes back to the first value, and takes the chosen files.
    if (component !== 'AttachmentInput') expect(sent()).toEqual(before);
    // Files already sent leave only what identifies them, which the reset takes too.
    else if ('upload' in given) expect(sent()).toEqual([]);
    else {
      expect(sent()).toEqual([['entry', '']]);
      await userEvent.upload(form.querySelector('input')!, new File(['b'], 'again.txt'));
      await settle();
      await app.set({ size: 'large' });
      expect(sent()).toEqual([['entry', 'again.txt']]);
    }
  });
});
