# luanui

UI component library written once in Mitosis and compiled to Angular, React, Vue, Svelte and Web Components. It will be published to npm as `@luanui/<framework>`.

Write everything in the repository in English: code, comments, docs, specs and commit messages. In chat, reply in the user's language.

The project rules are in `.specify/memory/constitution.md`. Read them before planning or implementing.

## Commands

- `npm run build`: compiles `src/` to `output/<framework>/`
- `npm run typecheck`: checks types

On Windows, if PowerShell blocks `npm`, use `npm.cmd`. There are no automated tests, linting or npm packaging yet.

## Structure

- `src/<name>/<name>.lite.tsx`: components, exported from `src/index.ts`
- `output/`: generated code, do not edit or version
- `overrides/<framework>/`: replaces a file from `src/` for a single framework (create only if needed)
- `specs/`: specs created by Spec Kit
- `.specify/` and `.claude/skills/speckit-*`: Spec Kit files

## Workflow

New component or public API change: `/speckit-specify` → `/speckit-plan` → `/speckit-tasks` → `/speckit-implement` → `/speckit-converge`. Wait for the maintainer's review between steps. Never publish to npm without explicit approval.

## Mitosis limitations

- Keep state in `useStore` and always access it as `state.x`; do not destructure `state`.
- Do not destructure `props`, including with default values or `...rest`. Use `props.x || DEFAULT`.
- Do not use `props` or function calls in the initial value of `useStore`. Use a getter or `onMount`.
- Do not define `async` methods in `useStore`. Use promises or an immediately invoked async function inside the method.
- Do not give a local variable the same name as a state property.

After building, read the generated code in `output/`: some of these mistakes do not raise an error.
Reference: https://mitosis.builder.io/docs/gotchas/
