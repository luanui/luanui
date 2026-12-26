import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { bundle, entries, root } from './bundle.mjs';

/** Largest size of each component, from FR-063 of 001-date-time-inputs. */
export const budgets = { DateInput: 9 * 1024 };

/** Stylesheets of what is measured, without comments and spare spaces. */
const styles = ['theme', 'date-input']
  .map((name) => readFileSync(`${root}src/styles/${name}.css`, 'utf8'))
  .join('')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/\s+/g, ' ');

/** Compressed size, in bytes, of the code and styles an application adds to its own. */
export async function measure(target) {
  // Measures an application that only imports the input, so unused formats are left out.
  const entry = `output/size/${target}.js`;
  mkdirSync(`${root}output/size`, { recursive: true });
  writeFileSync(root + entry, `export { DateInput } from '../../${entries[target]}';\n`);
  // Angular keeps code for development that a production build of the application removes.
  const define = { ngDevMode: 'false' };
  const code = await bundle(entry, { minify: true, define });
  return gzipSync(code + styles).length;
}
