---

description: "Sprint 1 tasks: Date Input with typing"
---

# Tasks: Date and Time Inputs, Sprint 1

**Input**: Design documents from `/specs/001-date-time-inputs/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/date-input.md, quickstart.md

**Tests**: Required by FR-065 to FR-068. Write each test before the code it checks, and see it fail first.

**Scope**: Sprint 1 only, which covers User Story 1 and the start of User Story 4. The other stories get their tasks
when their sprint is planned.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: The user story the task belongs to

---

## Phase 1: Setup

**Purpose**: Every command in quickstart.md exists and runs

- [ ] T001 Turn the repository into npm workspaces in package.json, with private packages/react, packages/vue, packages/svelte, packages/angular and packages/webcomponent, each with its own package.json (research R4)
- [ ] T002 Install exact versions of the shared development tools in package.json and record any Mitosis alert that affects delivered code
- [ ] T003 [P] Configure Prettier in .prettierrc.json and add the `format` command to package.json
- [ ] T004 [P] Configure command-line lint in eslint.config.mjs, evaluate the Mitosis rules, and add the `lint` command to package.json without editor settings
- [ ] T005 [P] Configure line endings for the repository in .gitattributes
- [ ] T006 Configure Vitest in browser mode for Chromium, Firefox and WebKit in vitest.config.ts, and add the `test` command to package.json (research R6)
- [ ] T007 Configure 100% coverage thresholds in vitest.config.ts for src/core/, the generated React component, adapters and build/, and add the `coverage` command to package.json (research R5)

---

## Phase 2: Foundational

**Purpose**: One source reaches five working targets, and the checks are automatic

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [ ] T008 Configure the generator options of each target in mitosis.config.cjs, including standalone Angular components (research R2)
- [ ] T009 [P] Write tests in tests/build/web-component-plugin.test.ts for each defect listed in research R3 and for a missing pattern stopping the build
- [ ] T010 [P] Write tests in tests/core/element.test.ts for attributes, element properties and repeated registration
- [ ] T011 Implement the element helper in src/core/element.ts
- [ ] T012 Implement the Web Components plugin in build/web-component-plugin.cjs and use it in mitosis.config.cjs
- [ ] T013 Create the packaging scripts for the five targets in build/package.mjs, and make the `build` command in package.json generate and package
- [ ] T014 [P] Create the smallest host application for each target in tests/hosts/, with the same way to set options, set the value and read events
- [ ] T015 Create the shared scenario runner in tests/scenarios/run.ts, which runs one scenario against the five hosts
- [ ] T016 [P] Write tests in tests/build/size.test.ts, then implement the size check with the FR-063 budgets in build/size.mjs and add the `size` command to package.json
- [ ] T017 Add the `check` command to package.json and run it for each proposed change in .github/workflows/check.yml

**Checkpoint**: A temporary component passes one scenario in the five targets, and is then removed

---

## Phase 3: User Story 1 - Type a date quickly (Priority: P1) 🎯 MVP

**Goal**: A user types, corrects, pastes and clears a date, and always knows what is wrong

**Independent Test**: With no picker, enter, correct, paste and clear dates using only the keyboard

### Core logic

- [ ] T018 [P] [US1] Write tests in tests/core/calendar-date.test.ts for leap years, month lengths, years 1 and 9999, and text that is not a date
- [ ] T019 [P] [US1] Write tests in tests/core/format.test.ts for valid and invalid patterns, the regional format and the century rule
- [ ] T020 [P] [US1] Write tests in tests/core/edit.test.ts for the Entry Behavior table in contracts/date-input.md, including cursor position at every point of the text
- [ ] T021 [P] [US1] Write tests in tests/core/reading.test.ts for each reason and the order in which reasons apply
- [ ] T022 [P] [US1] Implement src/core/calendar-date.ts, enforcing `CalendarDate.year`, `CalendarDate.month` and `CalendarDate.day` as defined in data-model.md
- [ ] T023 [US1] Implement src/core/format.ts, enforcing the `Format` fields `dd`, `MM`, `yyyy` and `yy` as defined in data-model.md (depends on T022)
- [ ] T024 [US1] Implement src/core/edit.ts, producing `Edit.text` and `Edit.caret` as defined in data-model.md (depends on T023)
- [ ] T025 [US1] Implement src/core/reading.ts, producing `Reading.value` and `Reading.reason` as defined in data-model.md (depends on T022, T023)

### Component, starting with React

- [ ] T026 [P] [US1] Write the eight acceptance scenarios of User Story 1 in tests/scenarios/typing.ts
- [ ] T027 [P] [US1] Write scenarios in tests/scenarios/value.ts for the States section of data-model.md: values set by the application, no event for them, unreadable values, and incomplete text kept when the value returns
- [ ] T028 [P] [US1] Write scenarios in tests/scenarios/form.ts for submission, reset, required, disabled, read-only and validation messages in a native form
- [ ] T029 [P] [US1] Write scenarios in tests/scenarios/accessibility.ts for label, description, invalid state and required state, with axe-core checks
- [ ] T030 [US1] Implement typing, value and events in src/date-input/date-input.lite.tsx and export it from src/index.ts, until T026 and T027 pass in React
- [ ] T031 [US1] Add the hidden value, native validation, messages and reset to src/date-input/date-input.lite.tsx, until T028 passes in React (research R7)
- [ ] T032 [US1] Add accessibility attributes to src/date-input/date-input.lite.tsx, until T029 passes in React

**Checkpoint**: Date Input is usable in React, with 100% coverage

### Remaining frameworks

- [ ] T033 [US1] Make every scenario pass in Vue, fixing the source in src/date-input/date-input.lite.tsx
- [ ] T034 [US1] Make every scenario pass in Svelte, fixing the source in src/date-input/date-input.lite.tsx
- [ ] T035 [US1] Make every scenario pass in Angular, fixing the source in src/date-input/date-input.lite.tsx
- [ ] T036 [US1] Make every scenario pass in Web Components, fixing the source in src/date-input/date-input.lite.tsx or build/web-component-plugin.cjs
- [ ] T037 [P] [US1] Write tests in packages/vue/tests/model.test.ts, then implement `v-model` in packages/vue/src/model.ts (research R9)
- [ ] T038 [P] [US1] Write tests in packages/angular/tests/forms.test.ts for `ngModel` and reactive forms, then implement the adapter in packages/angular/src/forms.ts (research R9)
- [ ] T039 [US1] Run the scenarios with the device set to the six zones of FR-067 in vitest.config.ts, confirming that the day never changes

**Checkpoint**: User Story 1 passes in the five targets and three browsers

---

## Phase 4: User Story 4 - Make it look and work like the product (Priority: P1, sprint 1 part)

**Goal**: The input follows the product's identity without editing or fighting the library

**Independent Test**: Apply another brand, customize a single input, and use another without the default appearance

- [ ] T040 [P] [US4] Write scenarios in tests/scenarios/theme.ts for changing the theme in one place, one area and one instance, regular application styles taking precedence, and use without date-input.css
- [ ] T041 [P] [US4] Create the light and dark theme in src/styles/theme.css, with the logo blue as the primary color and contrast that meets WCAG 2.2 AA
- [ ] T042 [US4] Create src/styles/date-input.css with the parts, states and settings of contracts/date-input.md, the three sizes, visible focus and reduced motion
- [ ] T043 [US4] Add sizes and state attributes to src/date-input/date-input.lite.tsx, until T040 passes in the five targets
- [ ] T044 [US4] Deliver theme.css and date-input.css with each package in build/package.mjs, and include them in build/size.mjs
- [ ] T045 [US4] Add appearance checks for each state, size and theme in tests/scenarios/appearance.ts

**Checkpoint**: The styled and unstyled versions behave the same

---

## Phase 5: Polish

**Purpose**: Ready for review by the maintainer

- [ ] T046 [P] Create the React playground in playground/, and add the `playground` command to package.json
- [ ] T047 [P] Write the Date Input guide in docs/date-input.md, with options, events, styles, keyboard use, why not the native input, and one example per framework
- [ ] T048 [P] Start CHANGELOG.md with the sprint 1 changes
- [ ] T049 Test typing on a real Android phone with its default keyboard, and record the result in specs/001-date-time-inputs/reviews.md
- [ ] T050 Review Date Input with a screen reader, and record the result in specs/001-date-time-inputs/reviews.md
- [ ] T051 Check the previous major version of each framework, and record the supported versions in the package.json of each package in packages/
- [ ] T052 Run the complete suite 20 times in a row and fix any intermittent failure in tests/
- [ ] T053 Complete every step in specs/001-date-time-inputs/quickstart.md, and update README.md and AGENTS.md with the real status and commands

---

## Dependencies & Execution Order

```text
Setup ──▶ Foundational ──▶ US1 core ──▶ US1 in React ──▶ US1 in the other targets ──▶ Polish
                                              │                                         ▲
                                              └──────────────▶ US4 theme ───────────────┘
```

- **Setup** has no dependencies.
- **Foundational** depends on Setup and blocks both stories.
- **User Story 1** depends on Foundational. T030 to T032 change the same file and run in order. T033 to T036 also run
  in order, because a fix for one target must keep the others passing.
- **User Story 4** needs T032. T043 passes in every target only after T036.
- **Polish** depends on both stories. T053 is the last task.

## Parallel Opportunities

- Setup: T003, T004 and T005
- Foundational: T009, T010, T014 and T016
- User Story 1 tests: T018 to T021, and then T026 to T029
- User Story 1 adapters: T037 and T038, after T033 and T035
- User Story 4: T040 and T041
- Polish: T046, T047 and T048

## Parallel Example: User Story 1

```text
T018 Tests of calendar dates in tests/core/calendar-date.test.ts
T019 Tests of formats in tests/core/format.test.ts
T020 Tests of editing in tests/core/edit.test.ts
T021 Tests of reading in tests/core/reading.test.ts
```

## Implementation Strategy

1. **Foundation first**: finish Phases 1 and 2, so every later task is checked in the five targets.
2. **React first**: finish T018 to T032 and stop. The maintainer tries the component before it spreads.
3. **Other targets**: finish T033 to T039.
4. **Theme**: finish Phase 4.
5. **Review**: finish Phase 5 and show the result to the maintainer.

## Notes

- Commit and push only when the maintainer asks.
- Nothing in this sprint publishes to npm.
- Mark a task as done only after its check passes.
- T049 needs a real device from the maintainer.
