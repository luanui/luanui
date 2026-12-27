import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { bundle, entries, root } from './bundle.mjs';

/** What an application imports in each case of FR-063 of 001-date-time-inputs. */
export const cases = {
  'DateInput with typing only': {
    budget: 9 * 1024,
    names: ['DateInput'],
    styles: ['theme', 'date-input'],
  },
  'DateInput, complete': {
    budget: 15 * 1024,
    names: ['DateInput', 'calendar', 'wheels', 'byDevice'],
    styles: ['theme', 'date-input', 'picker', 'calendar', 'wheels'],
  },
  'TimeInput, complete': {
    budget: 10 * 1024,
    names: ['TimeInput', 'clearButton', 'arrowKeys'],
    styles: ['theme', 'date-input'],
  },
  'TimeSelect, complete': {
    budget: 14 * 1024,
    names: ['TimeSelect', 'clearButton', 'wheels', 'byDevice'],
    styles: ['theme', 'date-input', 'time-select', 'picker', 'wheels'],
  },
  'DateRangeInput, complete': {
    budget: 21 * 1024,
    names: ['DateRangeInput', 'calendar', 'wheels', 'byDevice'],
    styles: ['theme', 'date-input', 'date-range', 'picker', 'calendar', 'wheels'],
  },
  'All five components': {
    budget: 31 * 1024,
    names: [
      'DateInput',
      'DateTimeInput',
      'TimeInput',
      'TimeSelect',
      'DateRangeInput',
      'calendar',
      'wheels',
      'byDevice',
      'clearButton',
      'arrowKeys',
    ],
    styles: ['theme', 'date-input', 'time-select', 'date-range', 'picker', 'calendar', 'wheels'],
  },
  Lookup: {
    budget: 15 * 1024,
    names: ['Lookup'],
    styles: ['theme', 'lookup'],
  },
  TagInput: {
    budget: 17 * 1024,
    names: ['TagInput'],
    styles: ['theme', 'lookup', 'tag-input'],
  },
  'Lookup and TagInput': {
    budget: 19 * 1024,
    names: ['Lookup', 'TagInput'],
    styles: ['theme', 'lookup', 'tag-input'],
  },
  'Lookup and TagInput with sub-search': {
    budget: 23 * 1024,
    names: ['Lookup', 'TagInput', 'subSearch'],
    styles: ['theme', 'lookup', 'tag-input', 'sub-search'],
  },
  'DateTimeInput, complete': {
    budget: 18 * 1024,
    names: ['DateTimeInput', 'calendar', 'wheels', 'byDevice'],
    styles: ['theme', 'date-input', 'picker', 'calendar', 'wheels'],
  },
};

/** Stylesheets without comments and spare spaces. */
const read = (styles) =>
  styles
    .map((name) => readFileSync(`${root}src/styles/${name}.css`, 'utf8'))
    .join('')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ');

/** Compressed size, in bytes, of the code and styles an application adds to its own. */
export async function measure(target, { names, styles }) {
  // Only what is imported, so unused formats and extras are left out.
  const entry = `output/size/${target}-${names.join('-')}.js`;
  mkdirSync(`${root}output/size`, { recursive: true });
  writeFileSync(root + entry, `export { ${names} } from '../../${entries[target]}';\n`);
  // Angular keeps code for development that a production build of the application removes.
  const define = { ngDevMode: 'false' };
  // As in the application, a component that is not imported is left out. See the packages.
  const code = await bundle(entry, {
    minify: true,
    define,
    treeshake: { moduleSideEffects: false },
  });
  return gzipSync(code + read(styles)).length;
}
