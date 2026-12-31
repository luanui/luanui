// Writes packages/<framework>/dist from the generated code. Run after the generation.
import { execSync } from 'node:child_process';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import ts from 'typescript';
import { bundle, entries, root } from './bundle.mjs';

const dist = (target) => `${root}packages/${target}/dist/`;

const declarations = {
  react: `import type { JSX, ReactNode } from 'react';
import type { LookupRecord } from './types/core/lookup';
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
export declare function DateInput(props: DateInputProps): JSX.Element;
export declare function DateTimeInput(props: DateTimeInputProps): JSX.Element;
export declare function TimeInput(props: TimeInputProps): JSX.Element;
export declare function TimeSelect(props: TimeSelectProps): JSX.Element;
export declare function DateRangeInput(props: DateRangeInputProps): JSX.Element;
export declare function Lookup(
  props: Omit<LookupProps, keyof LookupTemplates> & LookupTemplates,
): JSX.Element;
export declare function TagInput(
  props: Omit<TagInputProps, keyof TagInputTemplates> & TagInputTemplates,
): JSX.Element;
`,
  vue: `import type { DefineComponent } from 'vue';
export declare const DateInput: DefineComponent<
  DateInputProps & {
    /** Bound with v-model. */
    modelValue?: DateInputProps['value'];
    'onUpdate:modelValue'?: (value: DateInputProps['value']) => void;
  }
>;
export declare const DateTimeInput: DefineComponent<
  DateTimeInputProps & {
    /** Bound with v-model. */
    modelValue?: DateTimeInputProps['value'];
    'onUpdate:modelValue'?: (value: DateTimeInputProps['value']) => void;
  }
>;
export declare const TimeInput: DefineComponent<
  TimeInputProps & {
    /** Bound with v-model. */
    modelValue?: TimeInputProps['value'];
    'onUpdate:modelValue'?: (value: TimeInputProps['value']) => void;
  }
>;
export declare const TimeSelect: DefineComponent<
  TimeSelectProps & {
    /** Bound with v-model. */
    modelValue?: TimeSelectProps['value'];
    'onUpdate:modelValue'?: (value: TimeSelectProps['value']) => void;
  }
>;
export declare const DateRangeInput: DefineComponent<
  DateRangeInputProps & {
    /** Bound with v-model. */
    modelValue?: DateRangeInputProps['value'];
    'onUpdate:modelValue'?: (value: DateRangeInputProps['value']) => void;
  }
>;
export declare const Lookup: DefineComponent<
  LookupProps & {
    /** Bound with v-model. */
    modelValue?: LookupProps['value'];
    'onUpdate:modelValue'?: (value: LookupProps['value']) => void;
  }
>;
export declare const TagInput: DefineComponent<
  TagInputProps & {
    /** Bound with v-model. */
    modelValue?: TagInputProps['value'];
    'onUpdate:modelValue'?: (value: TagInputProps['value']) => void;
  }
>;
`,
  svelte: `import type { Component, Snippet } from 'svelte';
import type { LookupRecord } from './types/core/lookup';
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
export declare const DateInput: Component<DateInputProps>;
export declare const DateTimeInput: Component<DateTimeInputProps>;
export declare const TimeInput: Component<TimeInputProps>;
export declare const TimeSelect: Component<TimeSelectProps>;
export declare const DateRangeInput: Component<DateRangeInputProps>;
export declare const Lookup: Component<LookupProps & LookupSnippets>;
export declare const TagInput: Component<TagInputProps & TagInputSnippets>;
`,
  webcomponent: `export declare class DateInput extends HTMLElement {}
export interface DateInput extends DateInputProps {}
export declare class DateTimeInput extends HTMLElement {}
export interface DateTimeInput extends DateTimeInputProps {}
export declare class TimeInput extends HTMLElement {}
export interface TimeInput extends TimeInputProps {}
export declare class TimeSelect extends HTMLElement {}
export interface TimeSelect extends TimeSelectProps {}
export declare class DateRangeInput extends HTMLElement {}
export interface DateRangeInput extends DateRangeInputProps {}
export declare class Lookup extends HTMLElement {}
export interface Lookup extends LookupProps {}
export declare class TagInput extends HTMLElement {}
export interface TagInput extends TagInputProps {}
declare global {
  interface HTMLElementTagNameMap {
    'lu-date-input': DateInput;
    'lu-date-time-input': DateTimeInput;
    'lu-time-input': TimeInput;
    'lu-time-select': TimeSelect;
    'lu-date-range-input': DateRangeInput;
    'lu-lookup': Lookup;
    'lu-tag-input': TagInput;
  }
}
`,
};

for (const target of Object.keys(entries)) {
  rmSync(dist(target), { recursive: true, force: true });
  mkdirSync(dist(target), { recursive: true });
  cpSync(`src/styles`, dist(target), { recursive: true });
}

for (const [target, declaration] of Object.entries(declarations)) {
  execSync(
    `npx tsc src/date-input/types.ts src/date-time-input/types.ts src/time-input/types.ts src/time-select/types.ts src/date-range-input/types.ts src/lookup/types.ts src/tag-input/types.ts src/lookup/sub-search.ts src/formats/index.ts src/pickers/index.ts src/addons/index.ts src/core/picker.ts --declaration --emitDeclarationOnly --target es2022 --lib es2022,dom,dom.iterable --module esnext --moduleResolution bundler --rootDir src --outDir "${dist(target)}types"`,
    { cwd: root },
  );
  writeFileSync(
    dist(target) + 'index.d.ts',
    `import type { DateInputProps } from './types/date-input/types';
import type { DateTimeInputProps } from './types/date-time-input/types';
import type { TimeInputProps } from './types/time-input/types';
import type { TimeSelectProps } from './types/time-select/types';
import type { DateRangeInputProps } from './types/date-range-input/types';
import type { LookupProps } from './types/lookup/types';
import type { TagInputProps } from './types/tag-input/types';
export type * from './types/date-input/types';
export type * from './types/date-time-input/types';
export type * from './types/time-input/types';
export type * from './types/time-select/types';
export type * from './types/date-range-input/types';
export type * from './types/lookup/types';
export type * from './types/tag-input/types';
export * from './types/lookup/sub-search';
export * from './types/formats/index';
export * from './types/pickers/index';
export * from './types/addons/index';
export type * from './types/core/picker';
${declaration}`,
  );
}

// Next.js needs the mark to accept components with state.
writeFileSync(dist('react') + 'index.js', await bundle(entries.react, { banner: "'use client';" }));
writeFileSync(dist('vue') + 'index.js', await bundle(entries.vue));
// Each element registers itself when its file runs, so an application can import only one of them.
for (const { fileName, code } of await bundle(entries.webcomponent, {
  separate: `output/webcomponent/src`,
})) {
  const file = dist('webcomponent') + fileName;
  mkdirSync(file.replace(/[^\\/]+$/, ''), { recursive: true });
  writeFileSync(file, code);
}

// Svelte components are compiled by the application, with its own version of Svelte.
const source = `${root}output/svelte/src/`;
for (const file of readdirSync(source, { recursive: true }).map(String)) {
  if (file.endsWith('.svelte')) cpSync(source + file, dist('svelte') + file);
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
