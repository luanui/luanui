import { gzipSync } from 'node:zlib';
import { bundle, entries } from './bundle.mjs';

/** Largest size of each component, from FR-063 of 001-date-time-inputs. */
export const budgets = { DateInput: 5 * 1024 };

/** Compressed size, in bytes, of what an application adds to its own code. */
export async function measure(target) {
  return gzipSync(await bundle(entries[target], { minify: true })).length;
}
