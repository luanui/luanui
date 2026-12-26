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
