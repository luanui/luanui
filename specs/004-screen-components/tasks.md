# Tasks: Screen Components

**Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)

## Toast (US1)

- [x] T001 Messages, queue, announcements and controller in `src/toaster/`, with `tests/scenarios/toast.test.ts`
- [x] T002 Component, exports and templates in the five frameworks

## Schedule

- [x] T003 Layout, moving and controller in `src/schedule/`, with `tests/core/schedule-layout.test.ts` and
  `tests/scenarios/schedule.test.ts`
- [x] T004 Component, exports and templates of appointments and columns in the five frameworks

## Signature Input

- [x] T005 Controller and types in `src/signature-input/`, with `tests/scenarios/signature-input.test.ts`
- [x] T006 Component, exports, `v-model` in Vue and `SignatureInputForms` in Angular

## Time Range

- [x] T007 Controller and types in `src/time-range/`, with `tests/scenarios/time-range.test.ts`
- [x] T008 Component, exports, `v-model` in Vue and `TimeRangeForms` in Angular

## Data Table

- [x] T009 Controller and types in `src/data-table/`, with `tests/scenarios/data-table.test.ts`
- [x] T010 Component, exports and templates in the five frameworks

## All five

- [x] T011 Size budgets in `build/size.mjs`
- [x] T012 Pages of the site, documents in `docs/`, README, roadmap and changelog
- [x] T013 `npm run check`
- [x] T014 Install the packages in applications and try the new components. Not tried: phones, devices, a real upload
  server and the camera
- [ ] T015 Manual checks on phones, with a finger and a pen, and with a screen reader

## After the reviews

- [x] T016 Say in the spec that these components take classes and styles for the field and the whole component (FR-076)
- [x] T017 Name of the display zone in `onSlot` and `onMove` of the Schedule (FR-052), and the resource on the cards of
  the week view (FR-016a)
- [x] T018 Limit the templates of column titles to resources (FR-013)
- [x] T019 Announce that a sort was removed from the Data Table (US6, scenario 2), clear the marks, and never show the
  value of a cell whose template fails
