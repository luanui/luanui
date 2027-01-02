import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { compile } from 'svelte/compiler';
import ts from 'typescript';
import { beforeAll, describe, expect, test } from 'vitest';
import { bundle, entries, root } from '../../build/bundle.mjs';
import * as addons from '../../src/addons/index';
import * as formats from '../../src/formats/index';
import * as pickers from '../../src/pickers/index';

const targets = Object.keys(entries);
// What `src/index.ts` gives to every framework.
const given = [
  'DateInput',
  'DateTimeInput',
  'TimeInput',
  'TimeSelect',
  'DateRangeInput',
  'Lookup',
  'TagInput',
  'MaskedInput',
  'NumberInput',
  'AttachmentInput',
  'Toaster',
  'TimeRange',
  'DataTable',
  'SignatureInput',
  'Schedule',
  'subSearch',
  'photo',
  'toast',
  ...Object.keys({ ...addons, ...formats, ...pickers }),
];
const read = (path: string) => readFileSync(root + 'packages/' + path, 'utf8');
const code = (target: string) =>
  readdirSync(`${root}packages/${target}/dist`, { recursive: true })
    .map(String)
    .filter((file) => /\.(js|svelte)$/.test(file))
    .map((file) => read(`${target}/dist/${file}`))
    .join('\n');

// What an earlier build of the Angular compiler left, such as the types of a file that is gone.
const stale = root + 'output/angular-package/stale.d.ts';

beforeAll(async () => {
  mkdirSync(dirname(stale), { recursive: true });
  writeFileSync(stale, '');
  await import('../../build/package.mjs');
}, 120_000);

/** What TypeScript says of a file of an application, which is beside the package and only here. */
function problemsOf(target: string, text: string, resolution: 'Bundler' | 'NodeNext'): string[] {
  const file = `${root}packages/${target}/check.ts`;
  const options: ts.CompilerOptions = {
    strict: true,
    noEmit: true,
    skipLibCheck: false,
    types: [],
    target: ts.ScriptTarget.ES2022,
    module: resolution === 'Bundler' ? ts.ModuleKind.ESNext : ts.ModuleKind.NodeNext,
    moduleResolution: ts.ModuleResolutionKind[resolution],
  };
  const host = ts.createCompilerHost(options);
  const { getSourceFile, fileExists } = host;
  const isCheck = (name: string) => name.endsWith('/check.ts');
  host.fileExists = (name) => isCheck(name) || fileExists.call(host, name);
  host.getSourceFile = (name, version, ...rest) =>
    isCheck(name)
      ? // The format of the file, which the package of the folder gives, decides how it imports.
        ts.createSourceFile(name, text, version)
      : getSourceFile.call(host, name, version, ...rest);
  const program = ts.createProgram([file], options, host);
  return ts
    .getPreEmitDiagnostics(program)
    .filter((problem) => !problem.file?.fileName.includes('node_modules'))
    .map((problem) => ts.flattenDiagnosticMessageText(problem.messageText, '\n'));
}

describe.each(targets)('the %s package', (target) => {
  test('points to files that exist', () => {
    const { exports } = JSON.parse(read(`${target}/package.json`));
    const files = Object.values(exports as Record<string, string | Record<string, string>>);
    for (const file of files.flatMap((entry) =>
      Object.values(Object(entry) === entry ? entry : [entry]),
    )) {
      expect(existsSync(`${root}packages/${target}/${file}`), file).toBe(true);
    }
  });

  // The types of a package are written apart from its code, so they do not tell what it really gives.
  test('gives every component and option', async () => {
    const output = await bundle(`packages/${target}/dist/index.js`, {
      separate: `packages/${target}/dist`,
    });
    const entry = output.find((chunk) => 'isEntry' in chunk && chunk.isEntry);
    expect((entry as { exports: string[] }).exports).toEqual(expect.arrayContaining(given));
  }, 60_000);

  // The test runner is not a production build, and what it leaves in `dist` may be what gets published.
  test('is built for production, with no path of this computer', () => {
    expect(code(target)).not.toMatch(/jsxDEV|jsx-dev-runtime/);
    expect(code(target)).not.toContain(root.replaceAll('\\', '/'));
  });

  test('requires only its framework', () => {
    const { peerDependencies = {}, dependencies = {} } = JSON.parse(read(`${target}/package.json`));
    expect(dependencies).toEqual({});
    const imported = [...code(target).matchAll(/(?:from|import)\s*['"]([^'"./][^'"]*)['"]/g)];
    for (const [, name] of imported) {
      const owner = name
        .split('/')
        .slice(0, name.startsWith('@') ? 2 : 1)
        .join('/');
      expect(Object.keys(peerDependencies)).toContain(owner);
    }
  });

  // The last two ask every import of the declarations to name a whole file.
  test.each(['Bundler', 'NodeNext'] as const)(
    'has types that an application can use with %s resolution',
    (resolution) => {
      const text = `import { calendar, DateInput, DateTimeInput, type DateInputChange, type DateInputProps, type DateTimeInputProps } from './dist/index.js';
const moment: DateTimeInputProps = { value: '2026-12-24T17:30:00Z', step: 15 };
const change: DateInputChange = { value: null, reason: 'incomplete', text: '24' };
const props: DateInputProps = { value: '2026-12-24', size: 'small', picker: calendar() };
// @ts-expect-error an unknown size
const wrong: DateInputProps = { size: 'huge' };
export { DateInput, DateTimeInput, change, moment, props, wrong };`;
      expect(problemsOf(target, text, resolution)).toEqual([]);
    },
    60_000,
  );

  // A module names the whole file it imports, or Node does not find it.
  test('names whole files in what it imports', () => {
    const folder = `${root}packages/${target}/dist/`;
    const missing = readdirSync(folder, { recursive: true })
      .map(String)
      .filter((file) => /\.(js|svelte|d\.ts)$/.test(file))
      .flatMap((file) => {
        // The compiler of Svelte removes what a component imports only as a type.
        const text = read(`${target}/dist/${file}`);
        const run = file.endsWith('.svelte') ? text.replace(/\bimport type [^;]*;/g, '') : text;
        const imports = run.matchAll(
          /(?:\bfrom\s+|\bimport\(\s*|^\s*import\s+)['"](\.[^'"]*)['"]/gm,
        );
        return [...imports]
          .map(([, path]) => resolve(dirname(folder + file), path))
          .filter((path) => {
            const declared = file.endsWith('.d.ts') ? path.replace(/\.js$/, '.d.ts') : path;
            return !/\.\w+$/.test(path) || !existsSync(declared);
          })
          .map((path) => `${file}: ${path}`);
      });
    expect(missing).toEqual([]);
  });
});

const webExports = () => {
  const { exports } = JSON.parse(read('webcomponent/package.json'));
  return Object.entries(exports as Record<string, { default: string }>)
    .filter(([path]) => !/^\.$|\.css$/.test(path))
    .map(([path, entry]) => ({ path: path.slice(2), file: entry.default.slice(2) }));
};
/** A sub-path of an element has the file of the element. The others offer functions. */
const isElement = ({ path, file }: { path: string; file: string }) =>
  file === `dist/${path}/${path}.js`;
const made = (file: string) =>
  import(/* @vite-ignore */ `${root}packages/webcomponent/${file}`) as Promise<
    Record<string, unknown>
  >;

// The main entry brings every element, so what is not one is also offered apart. It must be the very
// same function, or a message asked by one path would not reach the Toaster of another.
test('every function of the Web Components is also imported alone, and is the same one', async () => {
  const main = await made('dist/index.js');
  const functions = Object.keys(main).filter((name) => /^[a-z]/.test(name));
  const offered: string[] = [];
  for (const { file } of webExports().filter((entry) => !isElement(entry))) {
    const apart = await made(file);
    // `toast` is where the Toaster looks for its messages too, which is not for applications.
    for (const name of Object.keys(apart).filter((name) => functions.includes(name))) {
      expect(apart[name], name).toBe(main[name]);
      offered.push(name);
    }
  }
  expect(offered.sort()).toEqual(functions.sort());
});

test('a function imported alone brings no element', async () => {
  const functions = webExports().filter((entry) => !isElement(entry));
  expect(functions).not.toEqual([]);
  for (const { path, file } of functions) {
    const code = await bundle(`packages/webcomponent/${file}`);
    expect(code, path).not.toContain('customElements');
  }
}, 60_000);

test.each(['Bundler', 'NodeNext'] as const)(
  'a function is imported alone with its types, with %s resolution',
  async (resolution) => {
    const main = Object.keys(await made('dist/index.js'));
    const lines = ["import type * as main from '@luanui/webcomponent';"];
    for (const { path, file } of webExports().filter((entry) => !isElement(entry))) {
      const names = Object.keys(await made(file)).filter((name) => main.includes(name));
      lines.push(`import { ${names} } from '@luanui/webcomponent/${path}';`);
      lines.push(...names.map((name) => `export const is_${name}: typeof main.${name} = ${name};`));
    }
    lines.push(
      "import type { ToastOptions } from '@luanui/webcomponent/toast';",
      "import type { Picker } from '@luanui/webcomponent/pickers';",
      "import type { PhotoOptions } from '@luanui/webcomponent/photo';",
      "import type { SubSearchOptions } from '@luanui/webcomponent/sub-search';",
      "export const given: [ToastOptions, Picker, PhotoOptions, SubSearchOptions] = [{ text: 'a' }, calendar(), {}, {}];",
      '// @ts-expect-error used by the Toaster, and not offered to applications',
      "export { mountToaster } from '@luanui/webcomponent/toast';",
    );
    expect(problemsOf('webcomponent', lines.join('\n'), resolution)).toEqual([]);
  },
  60_000,
);

test('what is imported alone can be imported on a server', async () => {
  for (const { file } of webExports()) await expect(made(file), file).resolves.toBeDefined();
  expect(globalThis.document).toBeUndefined();
});

// Each element alone is much smaller than all of them, so it needs types of its own.
test.each(['Bundler', 'NodeNext'] as const)(
  'one Web Component is imported with its types, with %s resolution',
  (resolution) => {
    const elements = webExports()
      .filter(isElement)
      .map(({ path }) => path);
    expect(elements).toHaveLength(15);
    const names = elements.map((path) => path.replaceAll('-', '_'));
    const text = `${elements
      .map(
        (path, at) => `import ${names[at]} from '@luanui/webcomponent/${path}';
const made_${names[at]}: ${names[at]} | null = document.querySelector('lu-${path}');
`,
      )
      .join('')}
import type { MaskedInputChange } from '@luanui/webcomponent/masked-input';
made_masked_input!.mask = '00-00';
made_masked_input!.onValueChange = (change: MaskedInputChange) => change.value;
// @ts-expect-error an option of another element
made_masked_input!.pageSize = 1;
// Together with everything, where the same elements are declared.
import { MaskedInput } from '@luanui/webcomponent';
const same: MaskedInput = made_masked_input!;
export { same, ${names.map((name) => `made_${name}`)} };`;
    expect(problemsOf('webcomponent', text, resolution)).toEqual([]);
  },
  60_000,
);

// The templates of Vue assign what the event gives to what `v-model` binds.
test('the Vue package never gives undefined to v-model', () => {
  const names = ['MaskedInput', 'NumberInput', 'AttachmentInput', 'TimeRange', 'SignatureInput'];
  const text = `import { ${names}, type Attachment, type SignatureValue, type TimePeriod } from './dist/index.js';
type Update<Component> = Component extends new () => { $props: { 'onUpdate:modelValue'?: infer Listener } } ? NonNullable<Listener> : never;
let masked: string | null = null;
let weight: string | number | null = null;
let files: Attachment[] | null = null;
let hours: TimePeriod | null = null;
let signature: SignatureValue | string | null = null;
export const listeners: [Update<typeof MaskedInput>, Update<typeof NumberInput>, Update<typeof AttachmentInput>, Update<typeof TimeRange>, Update<typeof SignatureInput>] = [
  (value) => (masked = value),
  (value) => (weight = value),
  (value) => (files = value),
  (value) => (hours = value),
  (value) => (signature = value),
];
export { masked, weight, files, hours, signature };`;
  expect(problemsOf('vue', text, 'NodeNext')).toEqual([]);
}, 60_000);

test('the Angular package carries nothing of earlier builds', () => {
  expect(existsSync(root + 'packages/angular/dist/types/stale.d.ts')).toBe(false);
});

test('the React package can be used in applications with server components', () => {
  expect(read('react/dist/index.js')).toMatch(/^["']use client["'];/);
});

// A bundler of server components takes a file with the mark for a reference that the server cannot
// call. Node does not, so the files are read, and then run as a server resolves them.
test('a Server Component can call what the React package offers apart', async () => {
  const folder = `${root}packages/react/`;
  const apart = ['formats', 'pickers', 'addons'];
  const files = apart.map((name) => resolve(folder, `dist/${name}/index.js`));
  // Grows while it is read, with what each file imports.
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    expect(text, file).not.toMatch(/["']use client["']|from\s*["']react/);
    for (const [, path] of text.matchAll(/(?:from|import)\s*["'](\.[^"']*)["']/g)) {
      const next = resolve(dirname(file), path);
      if (!files.includes(next)) files.push(next);
    }
  }
  const script = `import { aspNetDateTimeOffset, displayPattern, isoDate } from '@luanui/react/formats';
import { byDevice, calendar, wheels } from '@luanui/react/pickers';
import { clearButton } from '@luanui/react/addons';
const day = isoDate.read('2026-12-24', 'UTC');
console.log(JSON.stringify([
  aspNetDateTimeOffset.write(day, 'UTC'),
  displayPattern('dd/MM/yyyy')(day),
  byDevice(wheels(), calendar()).type,
  clearButton().type,
]));`;
  const printed = execFileSync(
    process.execPath,
    ['--conditions=react-server', '--input-type=module', '--eval', script],
    { cwd: folder, encoding: 'utf8' },
  );
  expect(JSON.parse(printed)).toEqual([
    '2026-12-24T00:00:00+00:00',
    '24/12/2026',
    'calendar',
    'clear',
  ]);

  const made = (file: string) => import(/* @vite-ignore */ `${folder}dist/${file}`);
  const main = await made('index.js');
  for (const name of apart) {
    const entry = await made(`${name}/index.js`);
    for (const [given, value] of Object.entries(entry)) expect(value, given).toBe(main[given]);
  }
  const types = `import { isoDate, type DateCodec } from '@luanui/react/formats';
import { calendar, type Picker } from '@luanui/react/pickers';
import { clearButton } from '@luanui/react/addons';
export const given: [DateCodec<string>, Picker, Picker] = [isoDate, calendar(), clearButton()];`;
  expect(problemsOf('react', types, 'Bundler')).toEqual([]);
  expect(problemsOf('react', types, 'NodeNext')).toEqual([]);
}, 60_000);

test('the example of Server Components of the React package has no type error', () => {
  const example = read('react/README.md')
    .split('```')
    .find((block) => block.includes("from '@luanui/react/formats'"))!;
  const text = `declare const row: { birthDate: string };\n${example.replace(/^js/, '')}`;
  expect(problemsOf('react', text, 'Bundler')).toEqual([]);
}, 60_000);

// `compilerOptions: { runes: true }` of an application reaches the components of its packages.
test('the Svelte package compiles in an application that asks for runes everywhere', () => {
  const folder = `${root}packages/svelte/dist/`;
  const components = readdirSync(folder, { recursive: true })
    .map(String)
    .filter((file) => file.endsWith('.svelte'));
  expect(components.length).toBeGreaterThan(15);
  for (const file of components) {
    const text = read(`svelte/dist/${file}`);
    expect(() => compile(text, { filename: file, runes: true }), file).not.toThrow();
  }
});

// What npm shows and what a licence asks for, which are not in `dist`.
test.each(['angular', 'react', 'svelte', 'vue', 'webcomponent'])(
  'the %s package carries its licence and how to start',
  (target) => {
    expect(read(`${target}/LICENSE`)).toBe(readFileSync(root + 'LICENSE', 'utf8'));
    expect(read(`${target}/README.md`)).toContain(`npm install @luanui/${target}`);
  },
);

// An application that makes its pages on a server imports the package where there is no document.
test.each(['react', 'vue', 'webcomponent'])(
  'the %s package can be imported on a server',
  async (target) => {
    const made = await import(/* @vite-ignore */ `${root}packages/${target}/dist/index.js`);
    expect(made.Lookup).toBeDefined();
  },
);

// Types that declare a function the package does not have let an application compile and then fail.
test.each(['react', 'vue', 'webcomponent'])(
  'the types of the %s package declare no value that it does not have',
  async (target) => {
    const declared = `${root}packages/${target}/dist/index.d.ts`;
    const program = ts.createProgram([declared], { noEmit: true, types: [] });
    const checker = program.getTypeChecker();
    const given = await import(/* @vite-ignore */ `${root}packages/${target}/dist/index.js`);
    const missing = checker
      .getExportsOfModule(checker.getSymbolAtLocation(program.getSourceFile(declared)!)!)
      .filter((symbol) => {
        if (symbol.declarations?.some((node) => ts.isExportSpecifier(node) && node.isTypeOnly)) {
          return false;
        }
        const real =
          symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
        return !!(real.flags & ts.SymbolFlags.Value);
      })
      .map((symbol) => symbol.name)
      .filter((name) => !(name in given));
    // What is exported as a type only, the compiler already refuses to use.
    const text = `import { ${missing} } from '@luanui/${target}';
export const used = [${missing}];`;
    const refused = problemsOf(target, text, 'Bundler');
    const usable = missing.filter(
      (name) =>
        !refused.some((problem) => problem.startsWith(`'${name}' cannot be used as a value`)),
    );
    expect(usable).toEqual([]);
  },
  60_000,
);

// The built file is one module, so what an application does not use must be dropped from inside it.
// Angular is finished by its own CLI before that, and the Web Components register every element.
test.each(['react', 'vue', 'svelte'])(
  'an application that imports one component of the %s package ships only that one',
  async (target) => {
    const entry = `output/size/one-${target}.js`;
    mkdirSync(`${root}output/size`, { recursive: true });
    writeFileSync(
      root + entry,
      `export { DateInput } from '../../packages/${target}/dist/index.js';`,
    );
    const code = await bundle(entry, { minify: true });
    expect(code).toContain('lu-date-input');
    for (const other of ['lu-lookup', 'lu-schedule', 'lu-data-table', 'lu-attachment-input']) {
      expect(code).not.toContain(other);
    }
    expect(gzipSync(code).length).toBeLessThan(10 * 1024);
  },
  60_000,
);

test('the types of the React package use what its first version of 18 has', () => {
  // `@types/react` 18.0 has no `JSX` to import.
  expect(read('react/dist/index.d.ts')).not.toMatch(/\bJSX\b/);
});

test('the events of the Angular package say what they give', () => {
  const text = `import type { EventEmitter } from '@angular/core';
import { DataTable, DateInput, type DateInputChange, type TableRow } from './dist/index.js';
type Given<Event> = Event extends EventEmitter<infer Value> ? Value : never;
type Is<Value, Expected> = 0 extends 1 & Value ? false : [Value, Expected] extends [Expected, Value] ? true : false;
export const right: [
  Is<Given<DateInput['onValueChange']>, DateInputChange>,
  Is<Given<DateInput['onOpen']>, void>,
  Is<Given<DateInput['onFocus']>, FocusEvent>,
  Is<Given<DateInput['fieldRef']>, HTMLInputElement | null>,
  Is<Given<DataTable['onRowActivate']>, TableRow>,
] = [true, true, true, true, true];`;
  expect(problemsOf('angular', text, 'Bundler')).toEqual([]);
  expect(code('angular')).not.toContain('EventEmitter<any>');
  const types = `${root}packages/angular/dist/types`;
  const declared = readdirSync(types, { recursive: true })
    .map(String)
    .filter((file) => file.endsWith('.d.ts'))
    .map((file) => read(`angular/dist/types/${file}`));
  expect(declared.join()).not.toContain('EventEmitter<any>');
}, 60_000);

test.each(['angular', 'react', 'svelte', 'vue', 'webcomponent'])(
  'the %s package says where to find the project and report a problem',
  (target) => {
    const made = JSON.parse(read(`${target}/package.json`));
    expect(made).toMatchObject({
      author: 'LuanUI',
      homepage: 'https://luanui.github.io/',
      bugs: { url: 'https://github.com/luanui/luanui/issues' },
    });
    expect(made.keywords).toContain('luanui');
  },
);

// A call made when the package is loaded keeps what it refers to, so an application that imports one
// Angular component would ship all of them.
test('the Angular package marks as free of effects what it calls of Angular when loaded', () => {
  const text = read('angular/dist/index.js');
  const imported = [...text.matchAll(/import \{([^}]*)\} from ['"]@angular\//g)].flatMap(
    ([, names]) => names.split(',').map((name) => name.trim().split(' as ').at(-1)!),
  );
  expect(imported).toContain('forwardRef');
  const calls = new RegExp(`^(?:var|const|let) \\w+ = (?:${imported.join('|')})\\(.*$`, 'gm');
  expect(text.match(calls) ?? []).toEqual([]);
});
