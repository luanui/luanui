import { expect, test } from 'vitest';
import { entries } from '../../build/bundle.mjs';
import { budgets, measure } from '../../build/size.mjs';

test.each(Object.keys(entries))('DateInput fits its budget in %s', async (target) => {
  const size = await measure(target);
  console.log(`${target}: ${(size / 1024).toFixed(2)} KB of ${budgets.DateInput / 1024} KB`);
  expect(size).toBeGreaterThan(1024);
  expect(size).toBeLessThanOrEqual(budgets.DateInput);
});
