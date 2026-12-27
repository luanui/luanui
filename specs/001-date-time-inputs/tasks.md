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

- [x] T001 Turn the repository into npm workspaces in package.json, with private packages/react, packages/vue, packages/svelte, packages/angular and packages/webcomponent, each with its own package.json (research R4)
- [x] T002 Install exact versions of the shared development tools in package.json and record any Mitosis alert that affects delivered code
- [x] T003 [P] Configure Prettier in .prettierrc.json and add the `format` command to package.json
- [x] T004 [P] Configure command-line lint in eslint.config.mjs, evaluate the Mitosis rules, and add the `lint` command to package.json without editor settings
- [x] T005 [P] Configure line endings for the repository in .gitattributes
- [x] T006 Configure Vitest in browser mode for Chromium, Firefox and WebKit in vitest.config.ts, and add the `test` command to package.json (research R6)
- [x] T007 Configure 100% coverage thresholds in vitest.config.ts for src/core/, the generated React component, adapters and build/, and add the `coverage` command to package.json (research R5)

---

## Phase 2: Foundational

**Purpose**: One source reaches five working targets, and the checks are automatic

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [x] T008 Configure the generator options of each target in mitosis.config.cjs, including standalone Angular components (research R2)
- [x] T009 [P] Write tests in tests/build/plugins.test.ts for each defect listed in research R3 and for a missing pattern stopping the build
- [x] T010 [P] Write tests in tests/core/element.test.ts for attributes, element properties and repeated registration
- [x] T011 Implement the element helper in src/core/element.ts
- [x] T012 Implement the Web Components plugin in build/web-component-plugin.cjs and use it in mitosis.config.cjs
- [x] T013 Create the packaging scripts for the five targets in build/package.mjs, and make the `build` command in package.json generate and package
- [x] T014 [P] Create the smallest host application for each target in tests/hosts/, with the same way to set options, set the value and read events
- [x] T015 Create the shared scenario runner in tests/scenarios/run.ts, which runs one scenario against the five hosts
- [x] T016 [P] Write tests in tests/build/size.test.ts, which check the FR-063 budgets with build/size.mjs and add the `size` command to package.json
- [x] T017 Add the `check` command to package.json and run it for each proposed change in .github/workflows/check.yml

**Checkpoint**: A temporary component passes one scenario in the five targets, and is then removed

---

## Phase 3: User Story 1 - Type a date quickly (Priority: P1) 🎯 MVP

**Goal**: A user types, corrects, pastes and clears a date, and always knows what is wrong

**Independent Test**: With no picker, enter, correct, paste and clear dates using only the keyboard

### Core logic

- [x] T018 [P] [US1] Write tests in tests/core/calendar-date.test.ts for leap years, month lengths, years 1 and 9999, and text that is not a date
- [x] T019 [P] [US1] Write tests in tests/core/format.test.ts for valid and invalid patterns, the regional format and the century rule
- [x] T020 [P] [US1] Write tests in tests/core/edit.test.ts for the Entry Behavior table in contracts/date-input.md, including cursor position at every point of the text
- [x] T021 [P] [US1] Write tests in tests/core/reading.test.ts for each reason and the order in which reasons apply
- [x] T022 [P] [US1] Implement src/core/calendar-date.ts, enforcing `CalendarDate.year`, `CalendarDate.month` and `CalendarDate.day` as defined in data-model.md
- [x] T023 [US1] Implement src/core/format.ts, enforcing the `Format` fields `dd`, `MM`, `yyyy` and `yy` as defined in data-model.md (depends on T022)
- [x] T024 [US1] Implement src/core/edit.ts, producing `Edit.text` and `Edit.caret` as defined in data-model.md (depends on T023)
- [x] T025 [US1] Implement src/core/reading.ts, producing `Reading.value` and `Reading.reason` as defined in data-model.md (depends on T022, T023)

### Component, starting with React

- [x] T026 [P] [US1] Write the eight acceptance scenarios of User Story 1 in tests/scenarios/typing.test.ts
- [x] T027 [P] [US1] Write scenarios in tests/scenarios/value.test.ts for the States section of data-model.md: values set by the application, no event for them, unreadable values, and incomplete text kept when the value returns
- [x] T028 [P] [US1] Write scenarios in tests/scenarios/form.test.ts for submission, reset, required, disabled, read-only and validation messages in a native form
- [x] T029 [P] [US1] Write scenarios in tests/scenarios/accessibility.test.ts for label, description, invalid state and required state, with axe-core checks
- [x] T030 [US1] Implement typing, value and events in src/date-input/date-input.lite.tsx and export it from src/index.ts, until T026 and T027 pass in React
- [x] T031 [US1] Add the hidden value, native validation, messages and reset to src/date-input/date-input.lite.tsx, until T028 passes in React (research R7)
- [x] T032 [US1] Add accessibility attributes to src/date-input/date-input.lite.tsx, until T029 passes in React

**Checkpoint**: Date Input is usable in React, with 100% coverage

### Remaining frameworks

- [x] T033 [US1] Make every scenario pass in Vue, fixing the source in src/date-input/date-input.lite.tsx
- [x] T034 [US1] Make every scenario pass in Svelte, fixing the source in src/date-input/date-input.lite.tsx
- [x] T035 [US1] Make every scenario pass in Angular, fixing the source in src/date-input/date-input.lite.tsx
- [x] T036 [US1] Make every scenario pass in Web Components, fixing the source in src/date-input/date-input.lite.tsx or build/web-component-plugin.cjs
- [x] T037 [P] [US1] Write tests in packages/vue/tests/model.test.ts, then implement `v-model` in packages/vue/src/model.ts (research R9)
- [x] T038 [P] [US1] Write tests in packages/angular/tests/forms.test.ts for `ngModel` and reactive forms, then implement the adapter in packages/angular/src/forms.ts (research R9)
- [x] T039 [US1] Run the scenarios with the device set to the six zones of FR-067 in vitest.config.ts, confirming that the day never changes

**Checkpoint**: User Story 1 passes in the five targets and three browsers

---

## Phase 4: User Story 4 - Make it look and work like the product (Priority: P1, sprint 1 part)

**Goal**: The input follows the product's identity without editing or fighting the library

**Independent Test**: Apply another brand, customize a single input, and use another without the default appearance

- [x] T040 [P] [US4] Write scenarios in tests/scenarios/theme.test.ts for changing the theme in one place, one area and one instance, regular application styles taking precedence, and use without date-input.css
- [x] T041 [P] [US4] Create the light and dark theme in src/styles/theme.css, with the logo blue as the primary color and contrast that meets WCAG 2.2 AA
- [x] T042 [US4] Create src/styles/date-input.css with the parts, states and settings of contracts/date-input.md, the three sizes, visible focus and reduced motion
- [x] T043 [US4] Add sizes and state attributes to src/date-input/date-input.lite.tsx, until T040 passes in the five targets
- [x] T044 [US4] Deliver theme.css and date-input.css with each package in build/package.mjs, and include them in build/size.mjs
- [x] T045 [US4] Add appearance checks for each state, size and theme in tests/scenarios/appearance.test.ts
- [x] T054 [US4] Write scenarios in tests/scenarios/theme.test.ts for FR-076, then add `rootClass`, `rootStyle`, `fieldClass` and `fieldStyle` to src/date-input/date-input.lite.tsx and src/date-input/types.ts

**Checkpoint**: The styled and unstyled versions behave the same

---

## Phase 5: Polish

**Purpose**: Ready for review by the maintainer

- [x] T046 [P] Create the React playground in playground/, and add the `playground` command to package.json
- [x] T047 [P] Write the Date Input guide in docs/date-input.md, with options, events, styles, keyboard use, why not the native input, and one example per framework
- [x] T048 [P] Start CHANGELOG.md with the sprint 1 changes
- [ ] T049 Test typing on a real Android phone with its default keyboard, and record the result in specs/001-date-time-inputs/reviews.md
- [ ] T050 Review Date Input with a screen reader, and record the result in specs/001-date-time-inputs/reviews.md
- [x] T051 Check the previous major version of each framework, and record the supported versions in the package.json of each package in packages/
- [x] T052 Run the complete suite 20 times in a row and fix any intermittent failure in tests/
- [x] T053 Complete every step in specs/001-date-time-inputs/quickstart.md, and update README.md and AGENTS.md with the real status and commands (manual step 10, the screen reader, stays in T050)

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

---

## Phase 6: Date Input complete

The maintainer asked to finish Date Input before any other component. These tasks bring forward its part of sprints 2,
3 and 5, and take priority over the order above.

- [x] T055 [US2] Value and output formats with zones in src/core/zone.ts and src/core/codecs.ts, with `valueFormat`, `outputFormat`, custom functions and `onError` (FR-018, FR-020 to FR-031)
- [x] T056 [US2] Display format shown while the input is not focused, with regional styles and names (FR-016, FR-017, FR-019)
- [x] T057 [US4] Theme, sizes and dark mode (T041, T042, T044, T045)
- [x] T058 [US3] Calendar, picker modes, unavailable weekdays and replacement (FR-003, FR-010, FR-015, FR-035 to FR-039, FR-047, FR-048)
- [x] T059 [US6] Wheels on phones (FR-040 to FR-044)
- [x] T060 Framework adapters and documentation (T037, T038, T047, T048)

---

## Phase 7: Convergence

- [x] T061 Offer a pattern text format for a date with a time, such as `24/12/2026 14:30`, for input and output in src/formats/index.ts, per FR-020 (missing)
- [x] T062 Let the developer replace the label and the "No times available." text of the list and the wheel in src/pickers/time-slots.ts, per FR-057 and FR-074 (partial)
- [x] T063 Add class and style options for the visible parts other than the root and the field, such as buttons, zone name, range sides and picker parts, per FR-076 (partial)
- [x] T064 Let the developer replace the month and weekday names of the calendar and the wheels, per FR-019 (partial)
- [x] T065 Give custom formats the parts, the moment when there is one and the settings in use, in src/core/codec.ts, or have the maintainer amend the requirement, per FR-022 (partial)
- [ ] T066 Check the wheels on a real iPhone and Android phone, review the five components and their lists with a screen reader, measure the response time of the pickers, and record the results in specs/001-date-time-inputs/reviews.md, beyond T049 and T050, per FR-066, US6 and SC-010 (missing)
- [x] T067 Add the keyboard use to docs/date-time-input.md and docs/date-range-input.md, per FR-069 (partial)
- [x] T068 Let the developer replace the built-in header of the calendar, which `renderHeader` only adds to, in src/pickers/calendar.ts, per FR-047 (partial)
- [x] T069 Keep the calendar open after a time is chosen from the list when `closeOnSelect` is `false`, in src/pickers/calendar.ts, per FR-039 (partial)
- [x] T070 Record the time chosen from a list in CHANGELOG.md, per plan-time-list.md step 4 (partial)
- [x] T071 Add `arrowKeys()` to specs/001-date-time-inputs/spec.md or remove it, as no requirement asks for it, per FR-047 (unrequested)

---

## Phase 8: Convergence

- [x] T072 Let the developer replace the name of the list of the Time Select, with `listLabel` in src/time-select/time-select.lite.tsx, per FR-057 (partial)
- [x] T073 Name the sides in the title of the wheels with `startLabel` and `endLabel` in src/date-range-input/date-range-input.lite.tsx, per FR-057 (partial)
- [x] T074 Type the texts of the time, `time`, `hour`, `minute` and `half`, so they can be replaced, in src/pickers/texts.ts, per FR-057 (partial)
