// Writes packages/<framework>/dist from the generated code. Run after the generation.
import { execSync } from 'node:child_process';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import ts from 'typescript';
import { bundle, entries, root } from './bundle.mjs';

const dist = (target) => `${root}packages/${target}/dist/`;

const declarations = {
  react: `import type { JSX } from 'react';
export declare function DateInput(props: DateInputProps): JSX.Element;
`,
  vue: `import type { DefineComponent } from 'vue';
export declare const DateInput: DefineComponent<
  DateInputProps & {
    /** Bound with v-model. */
    modelValue?: DateInputProps['value'];
    'onUpdate:modelValue'?: (value: DateInputProps['value']) => void;
  }
>;
`,
  svelte: `import type { Component } from 'svelte';
export declare const DateInput: Component<DateInputProps>;
`,
  webcomponent: `export declare class DateInput extends HTMLElement {}
export interface DateInput extends DateInputProps {}
declare global {
  interface HTMLElementTagNameMap {
    'lu-date-input': DateInput;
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
    `npx tsc src/date-input/types.ts src/formats/index.ts src/pickers/index.ts src/addons/index.ts src/core/picker.ts --declaration --emitDeclarationOnly --target es2022 --lib es2022,dom,dom.iterable --module esnext --moduleResolution bundler --rootDir src --outDir "${dist(target)}types"`,
    { cwd: root },
  );
  writeFileSync(
    dist(target) + 'index.d.ts',
    `import type { DateInputProps } from './types/date-input/types';
export type * from './types/date-input/types';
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
writeFileSync(dist('webcomponent') + 'index.js', await bundle(entries.webcomponent));

// Svelte components are compiled by the application, with its own version of Svelte.
const source = `${root}output/svelte/src/`;
for (const file of readdirSync(source, { recursive: true }).map(String)) {
  if (file.endsWith('.svelte')) cpSync(source + file, dist('svelte') + file);
  if (!/(?<!types)\.ts$/.test(file)) continue;
  const { outputText } = ts.transpileModule(readFileSync(source + file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  });
  mkdirSync((dist('svelte') + file).replace(/[^\\/]+$/, ''), { recursive: true });
  writeFileSync((dist('svelte') + file).replace(/\.ts$/, '.js'), outputText);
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
