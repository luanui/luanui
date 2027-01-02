// Writes packages/<framework>/dist from the generated code. Run after the generation.
import { execSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, resolve } from 'node:path';
import ts from 'typescript';
import { bundle, entries, root } from './bundle.mjs';
import swap from './swap.cjs';

const dist = (target) => `${root}packages/${target}/dist/`;

/** Folder of each component. Its name, tag and types follow from it. */
const folders = [
  'date-input',
  'date-time-input',
  'time-input',
  'time-select',
  'date-range-input',
  'lookup',
  'tag-input',
  'masked-input',
  'number-input',
  'attachment-input',
  'toaster',
  'time-range',
  'data-table',
  'signature-input',
  'schedule',
];
const components = folders.map((folder) => ({
  folder,
  name: folder.replace(/(^|-)(\w)/g, (...[, , letter]) => letter.toUpperCase()),
}));
/** The ones whose content an application may draw in its own way. */
const templated = {
  Schedule: 'ScheduleTemplates',
  DataTable: 'DataTableTemplates',
  Toaster: 'ToasterTemplates',
  Lookup: 'LookupTemplates',
  TagInput: 'TagInputTemplates',
  AttachmentInput: 'AttachmentTemplates',
};
const each = (write) => components.map(write).join('');
/** The ones without a value, so without v-model. */
const valueless = ['Toaster', 'DataTable', 'Schedule'];
/** What v-model receives, which is never `undefined`. The files delivered are not the ones taken. */
const delivered = (name) =>
  name === 'AttachmentInput'
    ? `AttachmentChange['value']`
    : `Exclude<${name}Props['value'], undefined>`;

/** What React also offers apart, without the mark of the main entry, for a Server Component. */
const server = ['formats', 'pickers', 'addons'];

/**
 * What the Web Components offer that is not an element, each with what it declares. The main entry
 * brings every element, so these are also imported alone. They are the files the elements use, so
 * what they share, such as the messages of `toast`, stays shared.
 */
const apart = {
  'pickers/index': `export * from '../types/pickers/index';
export type * from '../types/core/picker';
`,
  'addons/index': `export * from '../types/addons/index';
export type * from '../types/core/picker';
`,
  'formats/index': `export * from '../types/formats/index';
`,
  'toaster/toast': `export { toast } from '../types/toaster/toast';
export type * from '../types/toaster/types';
`,
  'attachment-input/photo': `export * from '../types/attachment-input/photo';
`,
  'lookup/sub-search': `export * from '../types/lookup/sub-search';
`,
};

const declarations = {
  react: `import type { ReactElement, ReactNode } from 'react';
import type { LookupRecord } from './types/core/lookup';
import type { Attachment, AttachmentStatus } from './types/attachment-input/types';
import type { ToastMessage } from './types/toaster/types';
import type { TableCell, TableColumn, TableRow } from './types/data-table/types';
import type { Appointment, Resource } from './types/schedule/types';
/** Content of the choosers, as React content. */
export interface LookupTemplates {
  renderOption?: (record: LookupRecord, state: { text: string }) => ReactNode;
  renderSelected?: (record: LookupRecord) => ReactNode;
  renderGroup?: (name: string) => ReactNode;
  renderEmpty?: (state: { text: string }) => ReactNode;
}
export interface TagInputTemplates extends Omit<LookupTemplates, 'renderSelected'> {
  renderTag?: (record: LookupRecord, state: { isNew: boolean }) => ReactNode;
}
export interface DataTableTemplates {
  renderCell?: (row: TableRow, cell: TableCell) => ReactNode;
  renderTitle?: (column: TableColumn) => ReactNode;
  renderEmpty?: (state: { text: string }) => ReactNode;
  renderFailure?: (state: { retry(): void }) => ReactNode;
}
export interface ScheduleTemplates {
  renderAppointment?: (appointment: Appointment) => ReactNode;
  renderResource?: (resource: Resource) => ReactNode;
}
export interface ToasterTemplates {
  renderMessage?: (message: ToastMessage) => ReactNode;
}
export interface AttachmentTemplates {
  renderItem?: (file: Attachment, state: { status: AttachmentStatus }) => ReactNode;
}
${each(({ name }) => {
  const content = templated[name];
  const props = content ? `Omit<${name}Props, keyof ${content}> & ${content}` : `${name}Props`;
  return `export declare function ${name}(props: ${props}): ReactElement;\n`;
})}`,
  vue: `import type { DefineComponent } from 'vue';
import type { AttachmentChange } from './types/attachment-input/types';
${each(({ name }) =>
  valueless.includes(name)
    ? `export declare const ${name}: DefineComponent<${name}Props>;\n`
    : `export declare const ${name}: DefineComponent<
  ${name}Props & {
    /** Bound with v-model. */
    modelValue?: ${name}Props['value'];
    'onUpdate:modelValue'?: (value: ${delivered(name)}) => void;
  }
>;
`,
)}`,
  svelte: `import type { Component, Snippet } from 'svelte';
import type { LookupRecord } from './types/core/lookup';
import type { Attachment, AttachmentStatus } from './types/attachment-input/types';
import type { ToastMessage } from './types/toaster/types';
import type { TableCell, TableColumn, TableRow } from './types/data-table/types';
import type { Appointment, Resource } from './types/schedule/types';
/** Content of the choosers, as snippets. */
export interface LookupSnippets {
  option?: Snippet<[LookupRecord, { text: string }]>;
  selected?: Snippet<[LookupRecord]>;
  group?: Snippet<[string]>;
  empty?: Snippet<[{ text: string }]>;
}
export interface TagInputSnippets extends Omit<LookupSnippets, 'selected'> {
  tag?: Snippet<[LookupRecord, { isNew: boolean }]>;
}
export interface DataTableSnippets {
  cell?: Snippet<[TableRow, TableCell]>;
  title?: Snippet<[TableColumn]>;
  empty?: Snippet<[{ text: string }]>;
  failure?: Snippet<[{ retry(): void }]>;
}
export interface ScheduleSnippets {
  appointment?: Snippet<[Appointment]>;
  resource?: Snippet<[Resource]>;
}
export interface ToasterSnippets {
  message?: Snippet<[ToastMessage]>;
}
export interface AttachmentInputSnippets {
  item?: Snippet<[Attachment, { status: AttachmentStatus }]>;
}
${each(({ name }) => {
  const snippets = templated[name] ? ` & ${name}Snippets` : '';
  return `export declare const ${name}: Component<${name}Props${snippets}>;\n`;
})}`,
  // Declared beside each element, so that importing only one of them has its types.
  webcomponent: each(
    ({ folder, name }) => `export { default as ${name} } from './${folder}/${folder}';\n`,
  ),
};
for (const target of Object.keys(entries)) {
  rmSync(dist(target), { recursive: true, force: true });
  mkdirSync(dist(target), { recursive: true });
  cpSync(`src/styles`, dist(target), { recursive: true });
}

const sources = [
  ...folders.map((folder) => `src/${folder}/types.ts`),
  'src/lookup/sub-search.ts',
  'src/attachment-input/photo.ts',
  'src/toaster/toast.ts',
  'src/formats/index.ts',
  'src/pickers/index.ts',
  'src/addons/index.ts',
  'src/core/picker.ts',
].join(' ');

for (const [target, declaration] of Object.entries(declarations)) {
  execSync(
    `npx tsc ${sources} --declaration --emitDeclarationOnly --target es2022 --lib es2022,dom,dom.iterable --module esnext --moduleResolution bundler --rootDir src --outDir "${dist(target)}types"`,
    { cwd: root },
  );
  writeFileSync(
    dist(target) + 'index.d.ts',
    `${each(({ folder, name }) => `import type { ${name}Props } from './types/${folder}/types';\n`)}${each(({ folder }) => `export type * from './types/${folder}/types';\n`)}export * from './types/lookup/sub-search';
export * from './types/attachment-input/photo';
export { toast } from './types/toaster/toast';
export * from './types/formats/index';
export * from './types/pickers/index';
export * from './types/addons/index';
export type * from './types/core/picker';
${declaration}`,
  );
}
// npm takes the licence from the folder of the package, not from `dist`.
for (const target of Object.keys(entries)) {
  cpSync(`LICENSE`, `packages/${target}/LICENSE`);
}

const write = (target, files) => {
  for (const { fileName, code } of files) {
    const file = dist(target) + fileName;
    mkdirSync(file.replace(/[^\\/]+$/, ''), { recursive: true });
    writeFileSync(file, code);
  }
};

// Next.js needs the mark to accept components with state. Only the main entry has it: what the others
// give is in files they share with it, so each function is the same by either path.
write(
  'react',
  await bundle(entries.react, {
    banner: ({ name }) => (name === 'index' ? "'use client';" : ''),
    also: Object.fromEntries(
      server.map((name) => [`${name}/index`, `output/react/src/${name}/index.ts`]),
    ),
  }),
);
for (const name of server) {
  writeFileSync(`${dist('react')}${name}/index.d.ts`, apart[`${name}/index`]);
}
// A component nobody imports must be dropped by the application, which keeps any unmarked call.
writeFileSync(
  dist('vue') + 'index.js',
  swap(await bundle(entries.vue), /\bdefineComponent\(\{/g, '/*#__PURE__*/ $&'),
);
// Each element registers itself when its file runs, so an application can import only one of them.
write(
  'webcomponent',
  await bundle(entries.webcomponent, {
    separate: `output/webcomponent/src`,
    // Otherwise these two would only keep what the main entry takes from them.
    also: ['output/webcomponent/src/pickers/index.ts', 'output/webcomponent/src/formats/index.ts'],
  }),
);
for (const { folder, name } of components) {
  writeFileSync(
    `${dist('webcomponent')}${folder}/${folder}.d.ts`,
    `import type { ${name}Props } from '../types/${folder}/types';
export type * from '../types/${folder}/types';
declare class ${name} extends HTMLElement {}
interface ${name} extends ${name}Props {}
declare global {
  interface HTMLElementTagNameMap {
    'lu-${folder}': ${name};
  }
}
export default ${name};
`,
  );
}

for (const [file, declaration] of Object.entries(apart)) {
  writeFileSync(`${dist('webcomponent')}${file}.d.ts`, declaration);
}

// Svelte components are compiled by the application, with its own version of Svelte.
const source = `${root}output/svelte/src/`;
for (const file of readdirSync(source, { recursive: true }).map(String)) {
  if (file.endsWith('.svelte')) {
    mkdirSync((dist('svelte') + file).replace(/[^\\/]+$/, ''), { recursive: true });
    // They use `export let`, which an application that asks for runes in every file would refuse.
    const option = '<svelte:options runes={false} />\n';
    writeFileSync(dist('svelte') + file, option + readFileSync(source + file, 'utf8'));
  }
  if (!/(?<!types)\.ts$/.test(file)) continue;
  const { outputText } = ts.transpileModule(readFileSync(source + file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  });
  mkdirSync((dist('svelte') + file).replace(/[^\\/]+$/, ''), { recursive: true });
  // The `index.js` of the package is the one of the adapters, written below.
  const name = file === 'index.ts' ? 'components.ts' : file;
  writeFileSync((dist('svelte') + name).replace(/\.ts$/, '.js'), outputText);
}

// The snippets of the package, beside the generated code.
const adapters = `${root}packages/svelte/src/`;
mkdirSync(dist('svelte') + 'templates', { recursive: true });
for (const file of readdirSync(adapters).map(String)) {
  const entry = file === 'index.ts';
  let text = readFileSync(adapters + file, 'utf8');
  if (entry) text = text.replaceAll("'./", "'./templates/");
  text = text
    .replaceAll('../../../output/svelte/src/index', './components')
    .replaceAll('../../../output/svelte/src/', entry ? './' : '../');
  const name = dist('svelte') + (entry ? '' : 'templates/') + file;
  if (file.endsWith('.svelte')) writeFileSync(name, text);
  else {
    const { outputText } = ts.transpileModule(text, {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
    });
    writeFileSync(name.replace(/\.ts$/, '.js'), outputText);
  }
}

// Angular packages are finished by the Angular version of the application.
// The compiler leaves there what earlier builds wrote, which would be published.
rmSync(`${root}output/angular-package`, { recursive: true, force: true });
execSync('npm exec -w @luanui/angular -- ngc -p tsconfig.package.json', { cwd: root });
writeFileSync(
  dist('angular') + 'index.js',
  await bundle('output/angular-package/packages/angular/src/index.js'),
);
cpSync(`${root}output/angular-package`, dist('angular') + 'types', {
  recursive: true,
  filter: (file) => !file.endsWith('.js'),
});
writeFileSync(
  dist('angular') + 'index.d.ts',
  "export * from './types/packages/angular/src/index';\n",
);

// An ES module names the whole file of what it imports. Node asks for it, and so do the types under
// `moduleResolution` node16 and nodenext.
const relative = /(\bfrom\s+|\bimport\(\s*|\bimport\s+)(['"])(\.\.?(?:\/[^'"]*)?)\2/g;
for (const target of Object.keys(entries)) {
  for (const name of readdirSync(dist(target), { recursive: true }).map(String)) {
    // The code of the other packages is joined by the bundler, which already writes whole names.
    if (!/\.(d\.ts|svelte)$/.test(name) && !(target === 'svelte' && name.endsWith('.js'))) continue;
    const file = dist(target) + name;
    const kind = name.endsWith('.d.ts') ? '.d.ts' : '.js';
    const complete = (found, before, quote, path) => {
      const whole = [path, `${path}/index`].find((to) =>
        existsSync(resolve(dirname(file), to + kind)),
      );
      // Left as written: a whole name, or the types of a `.svelte` file, which its compiler removes.
      return whole ? `${before}${quote}${whole}.js${quote}` : found;
    };
    writeFileSync(file, readFileSync(file, 'utf8').replace(relative, complete));
  }
}
