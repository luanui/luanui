# LuanUI

UI component library written once in Mitosis and compiled to Angular, React, Vue, Svelte and Web Components. It will be published to npm as `@luanui/<framework>`.

## Rules

- Write everything in the repository in English: code, comments, docs, specs, branch names and commit messages. In chat, reply in the user's language.
- Do not build what the browser already provides, such as buttons, plain text inputs, checkboxes or dialogs. A component must add something the native element lacks.
- Write original code. Never copy or closely adapt source code, styles or tests from other projects. Use public standards and official platform documentation as references.
- Do not add third-party packages to what is delivered to applications. Use as few development tools as possible, prefer MIT licensed ones, and record the reason for any other license in the feature plan.
- Keep test coverage at 100%, without excluding code to reach it.
- Lint runs from the command line and on GitHub only. Do not add editor lint settings or extension recommendations.
- Build only the components the maintainer asks for.
- Commit, push or open pull requests only when the maintainer explicitly asks.
- Never publish to npm without the maintainer's explicit approval.
- Read `.specify/memory/constitution.md` before planning or implementing. It holds the project rules.

## Commands

- `npm run generate`: compiles `src/` to `output/<framework>/`
- `npm run build`: generates, then writes `packages/<framework>/dist/`
- `npm run typecheck`, `npm run lint`, `npm run format`
- `npm test`: every test in Chromium and the scenarios also in Firefox and WebKit. Generate first
- `npm run test:zones`: the date and time conversions on a device set to each of six time zones
- `npm run coverage`: requires 100%
- `npm run size`: checks the size budgets
- `npm run check`: everything above, as on GitHub
- `npm run playground`: React page for manual checks
- `npm run site`: builds the same page to `dist/site/`

On Windows, if PowerShell blocks `npm`, use `npm.cmd`. The tests need `npx playwright install` once.

## Structure

- `src/<name>/<name>.lite.tsx`: components, exported from `src/index.ts`. Their options are in `types.ts`
- `src/core/`: logic in plain TypeScript, tested directly
- `src/lookup/`, `src/tag-input/`: the Lookup and the Tag Input draw themselves in plain TypeScript
- `build/`: Mitosis plugins, packaging and size
- `packages/<framework>/`: what will be published. `dist/` is generated
- `tests/scenarios/`: behavior, run through `tests/hosts/`. A scenario runs once (`inReact`, or `inSource` for the
  Lookup and the Tag Input). Only values, events, templates and one test of each component use `inEveryTarget`. Keep
  the number of tests small
- `output/`: generated code, do not edit or version
- `overrides/<framework>/`: replaces a file from `src/` for a single framework (create only if needed)
- `specs/`: specs created by Spec Kit
- `.specify/` and `.claude/skills/speckit-*`: Spec Kit files

## Workflow

New component or public API change: `/speckit-specify` → `/speckit-plan` → `/speckit-tasks` → `/speckit-implement` → `/speckit-converge`. Wait for the maintainer's review between steps.

## Mitosis limitations

- Keep state in `useStore` and always access it as `state.x`; do not destructure `state`.
- Do not destructure `props`, including with default values or `...rest`. Use `props.x || DEFAULT`.
- Do not use `props` or function calls in the initial value of `useStore`. Use a getter or `onMount`.
- Do not define `async` methods in `useStore`. Use promises or an immediately invoked async function inside the method.
- Do not give a local variable the same name as a state property.
- Do not give a state property the same name as a prop.
- Do not pass `props` whole to a function. Pass the fields.
- Do not call imported functions in the markup. Use a getter.
- In `onUpdate`, a `ref` may still be empty.
- Import types with a separate `import type`.

After building, read the generated code in `output/`: some of these mistakes do not raise an error.
Reference: https://mitosis.builder.io/docs/gotchas/
