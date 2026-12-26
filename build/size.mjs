import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { bundle, entries, root } from './bundle.mjs';

/** Largest size of each component, from FR-063 of 001-date-time-inputs. */
export const budgets = { DateInput: 7 * 1024 };

/** Compressed size, in bytes, of what an application adds to its own code. */
export async function measure(target) {
  // Measures an application that only imports the input, so unused formats are left out.
  const entry = entries[target].replace(/index(\.\w+)$/, 'size-entry$1');
  const index = './index' + (entry.endsWith('.js') ? '.js' : '');
  writeFileSync(root + entry, `export { DateInput } from '${index}';\n`);
  // Angular keeps code for development that a production build of the application removes.
  const define = { ngDevMode: 'false' };
  return gzipSync(await bundle(entry, { minify: true, define })).length;
}
