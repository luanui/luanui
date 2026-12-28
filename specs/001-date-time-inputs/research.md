# Research: Date and Time Inputs

**Date**: 2026-12-24 | **Plan**: [plan.md](./plan.md)

The decisions below come from a disposable prototype of a typing-only Date Input, built outside the repository
with Mitosis 0.14.4. The same source was compiled for the five targets and run in Microsoft Edge. Each test
showed an initial value, typed a date, erased a character, received the change and accepted a new value from
the application.

## Prototype Results

| Target | Version tested | Compressed code | As generated | After the fixes below |
|--------|----------------|-----------------|--------------|-----------------------|
| React | 19 | 1.3 KB | Passed | Not needed |
| Vue | 3.5 | 1.6 KB | Passed | Not needed |
| Svelte | 5 | 1.5 KB | Passed | Not needed |
| Angular | 22 | 2.0 KB | Did not compile | Passed |
| Web Components | n/a | 2.2 KB | Field disabled and empty | Passed |

Sizes are minified and gzipped, exclude the framework and have no styles. The date logic alone is 0.8 KB. The
sprint 1 component does more than the prototype, so these numbers show room within the 5 KB budget of that time (raised to 9 KB, see the spec), not the
final size.

**Not tested yet**: Firefox, Safari, phones, screen readers, server rendering, previous major versions of the
frameworks, and form integration.

## R1. Logic in plain TypeScript, view in Mitosis

- **Decision**: Put reading, writing, editing and validating dates in `src/core/` as plain functions. Keep each
  `.lite.tsx` file to state, events and markup.
- **Rationale**: Mitosis copies plain TypeScript unchanged to every target, so the logic is identical everywhere
  and can be tested once, directly. It also avoids most Mitosis limitations.
- **Alternatives considered**: Logic inside components, which is rewritten differently by each generator and is
  harder to test.

## R2. Fix the Angular output with generator options

- **Problem**: The default output declares the component in a module, which Angular 22 rejects. It also binds
  `disabled`, `readOnly`, `required` and `value` as attributes, so `disabled="false"` would still disable the field.
- **Decision**: Use `standalone: true` and, in each component, `useMetadata` with `nativeAttributes` and a `lu-`
  selector.
- **Rationale**: These are supported options, and the prototype passed with them.
- **Alternatives considered**: A handwritten Angular version, which breaks the single source rule.

## R3. Fix the Web Components output with a build plugin

- **Problem**: The generated element has several defects:
  - `undefined` is written as an attribute, so the field starts disabled, read-only and required.
  - A change from an undefined value is not detected, so the initial value is not shown.
  - A new value from the application is overwritten by the text already in the field.
  - Attribute names are matched partially, so `value` also sets `onValueChange`.
  - Options are not available as element properties, and the element name has no prefix.
  - The start of the element uses the window instead of the element, and the generated index imports a class that is not
    exported. Both were found during the implementation.
- **Decision**: Write a small Mitosis code plugin and a helper of our own that correct these points. Each
  replacement fails the build if its pattern is not found.
- **Rationale**: The prototype passed with it at a cost of about 0.1 KB. Failing loudly means a Mitosis update
  cannot silently bring a defect back.
- **Alternatives considered**: Using the Svelte, Lit or Stencil output as a custom element, which adds third-party
  code at run time. Editing generated files, which the constitution forbids.
- **Remaining risk**: This generator recreates repeated elements on every update, which may lose focus in the
  calendar and wheels. A calendar prototype must open sprint 3, before its design is fixed.

## R4. Separate packages for each framework

- **Problem**: Mitosis needs TypeScript 5, while Angular 22 needs TypeScript 6. They cannot share one installation.
- **Decision**: Use npm workspaces. The root generates code, and `packages/<framework>/` builds, tests and
  eventually publishes `@luanui/<framework>`, each with its own tools.
- **Alternatives considered**: One package for everything, which does not install.

## R5. Coverage

- **Decision**: Measure 100% coverage in a real browser over:
  1. `src/core/`, tested directly;
  2. the generated React component, which stands in for the `.lite.tsx` source;
  3. every handwritten adapter, plugin and script.

  The other four targets run only what connects a component to the framework, without a coverage percentage.
- **Rationale**: `.lite.tsx` files never run, so they cannot be measured. React output is the closest to the source
  and is the first to be used in a real product. Vitest with V8 coverage measured both the logic and the generated
  component in the prototype.
- **Alternatives considered**: Coverage of all five outputs, which would count generator code that nobody wrote.

## R6. Test tools

- **Decision**: Vitest in browser mode with Playwright for behavior, coverage and appearance, axe-core for
  accessibility, and our own script for size budgets. Run in Chromium, and the scenarios also in Firefox and WebKit.
- **Rationale**: One set of scenarios can run against every target in real browsers. These are development tools and
  are not delivered to applications.
- **Alternatives considered**: Simulated browsers, which do not reproduce cursor position, focus or styles.

### Licenses and lint

- **Decision**: Every direct development tool is MIT licensed, except the ones below. None of them is delivered to
  applications.

  | Tool | License | Reason |
  |------|---------|--------|
  | TypeScript | Apache-2.0 | Required by Mitosis and Angular |
  | Playwright | Apache-2.0 | Runs the tests in the three browser engines |
  | RxJS and tslib | Apache-2.0 and 0BSD | Required by Angular |
  | axe-core | MPL-2.0 | Accessibility rules that would not be reliable if rewritten. Used unchanged |

- **Decision**: Do not use `@builder.io/eslint-plugin-mitosis`. It fails to load in ESLint 10, and in ESLint 9, which is
  no longer supported, 5 of its 17 rules crash. The Mitosis limitations that matter are checked with ESLint's own
  `no-restricted-syntax`, without another package.

## R7. Light DOM and native form behavior

- **Decision**: Render a real text input in the page, without shadow DOM. Add a hidden input that carries the value
  for form submission, and report validity on the visible input through the browser's own validation.
- **Rationale**: Native labels, forms, validation and application styles work without extra code. The visible text can
  use any format while the form sends the output value.
- **Consequence**: The identifier of the input is set with `inputId`, because a custom element with the same `id`
  as its input would create a duplicate.
- **Alternatives considered**: Shadow DOM, which isolates styles but complicates labels, forms and customization.

## R8. Styles

- **Decision**: Ship plain CSS inside `@layer luanui`, with `--lu-*` custom properties and documented class names. The
  component does not import its CSS, so leaving it out gives the version without default appearance.
- **Rationale**: Styles outside a layer always win over styles in a layer, so applications never need to force theirs.
  Custom properties work for a page, an area or one instance.
- **Alternatives considered**: Styles generated by each framework, which differ in scope and precedence.

## R9. Integration with framework forms

- **Decision**: Keep `value` and `onValueChange` in every target. Add small handwritten adapters where a framework has
  its own convention: a control value accessor in Angular and `v-model` in Vue.
- **Rationale**: Mitosis does not generate them, and the spec requires the usual form behavior of each framework.
- **Status**: Not prototyped. It is the first Angular and Vue task after the basic component works.

## R10. Dates without the Date object

- **Decision**: In sprint 1, treat a calendar date as year, month and day, never as a JavaScript Date.
- **Rationale**: A Date is a moment, and turning a birth date into a moment is what makes it move to another day.
- **Later**: Sprint 2 needs time zone rules. Its plan must compare the browser's `Intl` with `Temporal`, according to
  the browser support at that time.

## R11. Optional parts are values that the application imports

- **Decision**: Formats and pickers are objects or functions passed to an option, such as
  `outputFormat={aspNetDateTime}` and `picker={calendar}`. A custom one has the same shape.
- **Rationale**: An application only receives the code it imports, which keeps typing-only use within its budget, and
  no framework needs a different way to pass custom content.
- **Consequence**: There is no picker until one is chosen.

## R12. Pickers are written in plain TypeScript

- **Decision**: The calendar and the wheels create their elements themselves, in `src/pickers/`, inside a native
  dialog. The `.lite.tsx` component only opens them.
- **Rationale**: The Web Components generator recreates repeated elements on every update, which loses focus (R3), and
  one implementation behaves the same in the five targets.