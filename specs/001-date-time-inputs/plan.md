# Implementation Plan: Date and Time Inputs

**Branch**: `001-date-time-inputs` | **Date**: 2026-12-24 | **Spec**: [spec.md](./spec.md)

## Summary

Build five date and time components from a single Mitosis source, without third-party code at run time. This plan
details **sprint 1**: a Date Input for typing, working in the five targets, with the theme basis, tests, coverage and
size checks that every later sprint will reuse. Later sprints are outlined and get their own detailed plan when they
start.

A prototype confirmed the approach. The same source passed the same basic browser test in React, Vue, Svelte, Angular
and Web Components, at 1.3 to 2.2 KB. Angular needed generator options and Web Components needed a build plugin. See
[research.md](./research.md).

## Technical Context

**Language/Version**: TypeScript 5 for the source, TypeScript 6 in the Angular package

**Primary Dependencies**: Mitosis 0.14.4 for development only. None at run time besides each framework

**Storage**: N/A

**Testing**: Vitest in browser mode with Playwright and V8 coverage, axe-core, and an original size script

**Target Platform**: Current and previous major versions of Chrome, Edge, Firefox and Safari, and the system web views
of Windows and Android

**Project Type**: Component library, published as one package per framework

**Performance Goals**: Visible response to typing within 100 milliseconds on a mid-range phone

**Constraints**: At most 7 KB for Date Input with typing only, including styles. Works offline

**Scale/Scope**: One component and five targets in sprint 1, five components at the end of the feature

## Constitution Check

| Principle | Status | How it is met |
|-----------|--------|---------------|
| I. Single Source in Mitosis | Pass | One `.lite.tsx` per component. Generated files are not edited; the Web Components fixes are applied by a build plugin |
| II. Framework Parity | Pass | The same scenarios run against every target. Differences in names are documented in the contract |
| III. Accessibility | Pass | Native input, labels and validation, with axe-core and screen reader reviews |
| IV. Verified Before Done | Pass | Browser tests in every target and 100% coverage as defined in R5 |
| V. Simplicity | Pass | Only sprint 1 options are in the contract. Native date inputs do not meet the need, as explained in the spec |
| VI. Light, Original and Dependency-Free | Pass | No runtime packages, original code and automated size checks |
| VII. Customizable by Design | Pass | Layered styles, custom properties, documented parts and optional CSS |

Checked again after the design: no violations.

## Project Structure

### Documentation (this feature)

```text
specs/001-date-time-inputs/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── date-input.md
├── checklists/
│   └── requirements.md
└── tasks.md              # Created by /speckit-tasks
```

### Source Code (repository root)

```text
src/
├── core/                 # Plain TypeScript, shared by every target
│   ├── calendar-date.ts  # Valid dates, reading and writing yyyy-MM-dd
│   ├── format.ts         # Patterns and the format of the region
│   ├── edit.ts           # Separators, erasing, pasting and cursor position
│   ├── reading.ts        # Text to value or reason
│   └── element.ts        # Helper used only by Web Components
├── date-input/
│   └── date-input.lite.tsx
├── styles/
│   ├── theme.css
│   └── date-input.css
└── index.ts

build/
├── web-component-plugin.cjs
└── size.mjs

output/                   # Generated, not versioned

packages/
├── react/
├── vue/                  # Includes the v-model adapter
├── svelte/
├── angular/              # Includes the forms adapter
└── webcomponent/

tests/
├── core/                 # Logic, tested directly
├── scenarios/            # Acceptance scenarios, shared by every target
└── hosts/                # Smallest application for each target

playground/               # React page for manual checks
```

**Structure Decision**: npm workspaces, with code generation at the root and one package per framework. Mitosis and
Angular need different TypeScript versions and cannot share one installation.

## Sprint 1 Scope

**Requirements covered for Date Input**: FR-004 to FR-010, FR-013 to FR-015, FR-046, FR-049 to FR-051, FR-053, FR-054
and FR-056 to FR-070, plus these parts:

| Requirement | Sprint 1 part |
|-------------|---------------|
| FR-001 | Date Input |
| FR-003 | Typing only |
| FR-016 | Numeric patterns |
| FR-020 | Standard text, `yyyy-MM-dd` |
| FR-027 | No conversion between zones |
| FR-045 | Input and theme |
| FR-052 | Everything except the zone name, which applies to moments |
| FR-055 | Minimum target size of the input |

**Order of work**:

1. Workspaces, generation, Web Components plugin, lint, test runner, coverage, size check and automated checks on
   GitHub. Lint runs from the command line and on GitHub, not in the editor. Evaluate the Mitosis lint rules here.
2. Core logic, with tests written before the code.
3. Date Input in React until every scenario passes.
4. The same scenarios in Vue, Svelte, Angular and Web Components.
5. Form adapters for Angular and Vue.
6. Theme, sizes, dark mode and the version without appearance.
7. Accessibility review, documentation and playground.

**Finished when**: all steps in [quickstart.md](./quickstart.md) pass in the five targets. Publishing to npm is not part
of the sprint and requires the maintainer's approval.

## Later Sprints

| Sprint | Delivers | To settle first |
|--------|----------|-----------------|
| 2 | Formats, time zones and custom functions | `Intl` or `Temporal`, and leaving unused formats out of the application |
| 3 | Calendar and its replacement | Prototype of the calendar in Web Components, where updates may lose focus. Passing custom content in five targets |
| 4 | Time Input, Time Select and Date Time Input | Sharing the list behavior with the future dropdown |
| 5 | Mobile wheels | Movement on real iPhone and Android devices, and use with a screen reader |
| 6 | Date Range Input | Two inputs with one calendar |

## Risks

| Risk | Response |
|------|----------|
| A Mitosis update changes the generated code | Fixed version, a plugin that fails when a pattern is missing, and tests in every target |
| Web Components output is not suitable for the calendar | Prototype before sprint 3. If it fails, bring options to the maintainer |
| Text typed on Android keyboards behaves differently | Test on a real device during sprint 1 |
| Framework adapters were not prototyped | Build them as soon as the basic component works in each framework |
| Svelte output uses the syntax of an earlier version | It works in Svelte 5 today. Check it with each new version |

## Complexity Tracking

No violations to justify.
