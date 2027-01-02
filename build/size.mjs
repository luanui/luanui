import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { bundle, entries, root } from './bundle.mjs';

/** What an application imports in each case of FR-063 of 001-date-time-inputs. */
export const cases = {
  'DateInput with typing only': {
    budget: 9.5 * 1024,
    names: ['DateInput'],
    styles: ['theme', 'date-input'],
  },
  'DateInput, complete': {
    budget: 16 * 1024,
    names: ['DateInput', 'calendar', 'wheels', 'byDevice'],
    styles: ['theme', 'date-input', 'picker', 'calendar', 'wheels'],
  },
  'TimeInput, complete': {
    budget: 11 * 1024,
    names: ['TimeInput', 'clearButton', 'arrowKeys'],
    styles: ['theme', 'date-input'],
  },
  'TimeSelect, complete': {
    budget: 15 * 1024,
    names: ['TimeSelect', 'clearButton', 'wheels', 'byDevice'],
    styles: ['theme', 'date-input', 'time-select', 'picker', 'wheels'],
  },
  'DateRangeInput, complete': {
    budget: 23.5 * 1024,
    names: ['DateRangeInput', 'calendar', 'wheels', 'byDevice'],
    styles: ['theme', 'date-input', 'date-range', 'picker', 'calendar', 'wheels'],
  },
  'All five components': {
    budget: 35 * 1024,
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
    budget: 15.5 * 1024,
    names: ['Lookup'],
    styles: ['theme', 'lookup'],
  },
  TagInput: {
    budget: 17.5 * 1024,
    names: ['TagInput'],
    styles: ['theme', 'lookup', 'tag-input'],
  },
  'Lookup and TagInput': {
    budget: 20 * 1024,
    names: ['Lookup', 'TagInput'],
    styles: ['theme', 'lookup', 'tag-input'],
  },
  'Lookup and TagInput with sub-search': {
    budget: 23 * 1024,
    names: ['Lookup', 'TagInput', 'subSearch'],
    styles: ['theme', 'lookup', 'tag-input', 'sub-search'],
  },
  'DateTimeInput, complete': {
    budget: 20 * 1024,
    names: ['DateTimeInput', 'calendar', 'wheels', 'byDevice'],
    styles: ['theme', 'date-input', 'picker', 'calendar', 'wheels'],
  },
  MaskedInput: {
    budget: 8.5 * 1024,
    names: ['MaskedInput'],
    styles: ['theme', 'date-input'],
  },
  NumberInput: {
    budget: 10.5 * 1024,
    names: ['NumberInput'],
    styles: ['theme', 'date-input', 'number-input'],
  },
  AttachmentInput: {
    budget: 10.5 * 1024,
    names: ['AttachmentInput'],
    styles: ['theme', 'attachment-input'],
  },
  'AttachmentInput with camera options': {
    budget: 13 * 1024,
    names: ['AttachmentInput', 'photo'],
    styles: ['theme', 'attachment-input'],
  },
  'Masked, Number and Attachment Input': {
    budget: 20.5 * 1024,
    names: ['MaskedInput', 'NumberInput', 'AttachmentInput'],
    styles: ['theme', 'date-input', 'number-input', 'attachment-input'],
  },
  'TimeRange, typed': {
    budget: 12 * 1024,
    names: ['TimeRange'],
    styles: ['theme', 'date-input', 'time-range'],
  },
  'TimeRange with time lists': {
    budget: 17 * 1024,
    names: ['TimeRange', 'timeList'],
    styles: ['theme', 'date-input', 'time-range', 'time-select'],
  },
  SignatureInput: {
    budget: 7.5 * 1024,
    names: ['SignatureInput'],
    styles: ['theme', 'signature-input'],
  },
  Schedule: {
    budget: 16 * 1024,
    names: ['Schedule'],
    styles: ['theme', 'schedule'],
  },
  DataTable: {
    budget: 11.5 * 1024,
    names: ['DataTable'],
    styles: ['theme', 'data-table'],
  },
  Toast: {
    budget: 6.5 * 1024,
    names: ['Toaster', 'toast'],
    styles: ['theme', 'toaster'],
  },
};

/** Stylesheets without comments and spare spaces. */
const read = (styles) =>
  styles
    .map((name) => readFileSync(`${root}src/styles/${name}.css`, 'utf8'))
    .join('')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ');

// A production build of Angular leaves out the classes that are not used, even from a file that is. It
// does so by removing what only serves development and writing the rest as free of effects.
const unusedClasses = {
  name: 'unused-angular-classes',
  transform: (code, id) =>
    id.endsWith('/forms.js')
      ? code
          .replace(/^\(\(\) => \{ \(typeof ngDevMode [^]*?\}\)\(\);\n/gm, '')
          .replace(
            /^(export )?(class (\w+) [^]*?\n\}\n)/gm,
            '$1const $3 = /* @__PURE__ */ (() => {\n$2return $3;\n})();\n',
          )
      : null,
};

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
    plugins: [unusedClasses],
  });
  return gzipSync(code + read(styles)).length;
}
