# Tasks: Data Entry Inputs

**Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)

## Masked Input (US1, US2)

- [x] T001 Shapes and editing in `src/masked-input/mask.ts`, with `tests/core/mask.test.ts`
- [x] T002 Controller, component and types in `src/masked-input/`
- [x] T003 Scenarios in `tests/scenarios/masked-input.test.ts`
- [x] T004 Exports, `v-model` in Vue and `MaskedInputForms` in Angular

## Number Input (US3, US4)

- [x] T005 Exact decimals and reading of pasted numbers in `src/number-input/decimal.ts`, with the table of SC-001
- [x] T006 Controller, component, types and styles
- [x] T007 Scenarios in `tests/scenarios/number-input.test.ts`
- [x] T008 Exports, `v-model` in Vue and `NumberInputForms` in Angular

## Attachment Input (US5, US6, US7)

- [x] T009 List, rules, refusals, previews and removal in `src/attachment-input/attachment-field.ts`
- [x] T010 Uploads with progress, cancel and retry
- [x] T011 `photo()` in `src/attachment-input/photo.ts`: camera, location and reduction
- [x] T012 Scenarios in `tests/scenarios/attachment-input.test.ts`
- [x] T013 Exports, templates of each file in the five frameworks, `v-model` and `AttachmentInputForms`

## All three

- [x] T014 Size budgets in `build/size.mjs`
- [x] T015 Pages of the site, documents in `docs/`, README, roadmap and changelog
- [x] T016 `npm run check`
- [x] T017 Install the packages in applications and try the new components. Not tried: phones, devices, a real upload
  server and the camera
- [ ] T018 Manual checks on phones, with a camera and with a screen reader (SC-002, SC-003, SC-004)
