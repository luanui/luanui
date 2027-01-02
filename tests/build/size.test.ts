import { describe, expect, test } from 'vitest';
import { entries } from '../../build/bundle.mjs';
import { cases, measure } from '../../build/size.mjs';

describe.each(Object.entries(cases))('%s', (name, imported) => {
  test.each(Object.keys(entries))('fits its budget in %s', async (target) => {
    const size = await measure(target, imported);
    const budget = imported.budget / 1024;
    console.log(`${name}, ${target}: ${(size / 1024).toFixed(2)} KB of ${budget} KB`);
    expect(size).toBeGreaterThan(1024);
    expect(size).toBeLessThanOrEqual(imported.budget);
  });
});

// What connects a component to the forms of Angular must not bring the other components along.
test.each([
  'DateInput',
  'DateTimeInput',
  'TimeInput',
  'TimeSelect',
  'DateRangeInput',
  'Lookup',
  'TagInput',
  'MaskedInput',
  'NumberInput',
  'AttachmentInput',
  'TimeRange',
  'SignatureInput',
])('%sForms adds little to its component in Angular', async (name) => {
  const alone = await measure('angular', { names: [name], styles: [] });
  const inForms = await measure('angular', { names: [name, `${name}Forms`], styles: [] });
  console.log(`${name}Forms: ${((inForms - alone) / 1024).toFixed(2)} KB`);
  expect(inForms).toBeGreaterThan(alone);
  expect(inForms - alone).toBeLessThanOrEqual(1.5 * 1024);
});
