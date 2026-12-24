# luanui Constitution

## Core Principles

### I. Single Source in Mitosis

Every component MUST be written once, in `src/`, as a `.lite.tsx` file. Code in `output/` is
generated and MUST NOT be edited by hand or versioned. Framework-specific adjustments MUST live in
`overrides/<framework>/`, with the reason recorded in the feature plan.

**Rationale**: fixing a component in a single place is the reason this project exists.

### II. Framework Parity

Every component MUST compile to all targets in `mitosis.config.cjs` and offer the same props, events
and behavior in each one. Unavoidable differences MUST be documented in the component's spec.

**Rationale**: users of `@luanui/angular` and `@luanui/react` expect the same library.

### III. Accessibility Is Mandatory

Every interactive component MUST use the semantic HTML element when one exists, be fully operable
with a keyboard, have visible focus, and expose its name and state to screen readers. The reference
is WCAG 2.2 level AA.

**Rationale**: an accessibility bug in the library is repeated in every system that uses it.

### IV. Verified Before Done

A component is done only when `npm run build` and `npm run typecheck` pass and the behavior described
in its spec has been verified. Anything not tested in a given framework MUST be stated.

**Rationale**: compiling without errors does not prove the generated code works inside an app.

### V. Simplicity

Every component MUST address a need described in a spec. New runtime dependencies MUST be justified
in the plan. Props and options without a planned use MUST NOT be added.

**Rationale**: every published public API has to be maintained across all frameworks.

## Technical Constraints

- Targets are Angular, React, Vue, Svelte and Web Components.
- Components are written in TypeScript in `strict` mode, with typed and exported props.
- Packages are published to npm as `@luanui/<framework>` under the MIT license.
- Versions follow SemVer. Breaking the public API MUST bump the MAJOR version from 1.0.0 onwards.
- Secrets, tokens and personal data MUST NOT enter the repository, which is public.
- Code, documentation, specs and commit messages MUST be written in English.

## Development Workflow

1. Every new component or public API change starts with `/speckit-specify`.
2. The plan (`/speckit-plan`) MUST be checked against this constitution before implementation.
3. Small fixes that do not change the public API may be made without a spec.
4. Publishing to npm MUST have explicit approval from the project maintainer.

## Governance

This constitution supersedes all other project practices. Amendments are made through
`/speckit-constitution`, with the reason described in the commit, and approved by the project
maintainer. Its version follows SemVer: MAJOR for removing or redefining principles, MINOR for
additions, PATCH for clarifications. Every plan and review MUST verify compliance, and exceptions
MUST be justified in the plan. Day-to-day guidance lives in `CLAUDE.md`.

**Version**: 1.1.0 | **Ratified**: 2026-12-24 | **Last Amended**: 2026-12-24
