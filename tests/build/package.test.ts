import { existsSync, readdirSync, readFileSync } from 'node:fs';
import ts from 'typescript';
import { beforeAll, describe, expect, test } from 'vitest';
import { entries, root } from '../../build/bundle.mjs';

const targets = Object.keys(entries);
const read = (path: string) => readFileSync(root + 'packages/' + path, 'utf8');
const code = (target: string) =>
  readdirSync(`${root}packages/${target}/dist`, { recursive: true })
    .map(String)
    .filter((file) => /\.(js|svelte)$/.test(file))
    .map((file) => read(`${target}/dist/${file}`))
    .join('\n');

beforeAll(async () => {
  await import('../../build/package.mjs');
}, 120_000);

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

  test('has types that an application can use', () => {
    const file = `${root}packages/${target}/check.ts`;
    const text = `import { DateInput, DateTimeInput, type DateInputChange, type DateInputProps, type DateTimeInputProps } from './dist/index';
const moment: DateTimeInputProps = { value: '2026-12-24T17:30:00Z', step: 15 };
const change: DateInputChange = { value: null, reason: 'incomplete', text: '24' };
const props: DateInputProps = { value: '2026-12-24', size: 'small' };
// @ts-expect-error an unknown size
const wrong: DateInputProps = { size: 'huge' };
export { DateInput, DateTimeInput, change, moment, props, wrong };`;
    const options: ts.CompilerOptions = {
      strict: true,
      noEmit: true,
      skipLibCheck: false,
      types: [],
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
    };
    const host = ts.createCompilerHost(options);
    const { getSourceFile, fileExists } = host;
    const isCheck = (name: string) => name.endsWith('/check.ts');
    host.fileExists = (name) => isCheck(name) || fileExists.call(host, name);
    host.getSourceFile = (name, ...rest) =>
      isCheck(name)
        ? ts.createSourceFile(name, text, ts.ScriptTarget.ES2022)
        : getSourceFile.call(host, name, ...rest);
    const program = ts.createProgram([file], options, host);
    const own = ts
      .getPreEmitDiagnostics(program)
      .filter((problem) => !problem.file?.fileName.includes('node_modules'))
      .map((problem) => ts.flattenDiagnosticMessageText(problem.messageText, '\n'));
    expect(own).toEqual([]);
  }, 60_000);
});

test('the React package can be used in applications with server components', () => {
  expect(read('react/dist/index.js')).toMatch(/^["']use client["'];/);
});
