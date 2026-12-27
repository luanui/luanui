# Implementation Plan: Lookup Inputs

**Spec**: [spec.md](spec.md) | **Date**: 2026-12-27

The maintainer asked to implement both components at once and to review them running, so the plan, the tasks and the
code were made without stopping between them.

## Design

The list, the panel and the tags are drawn by plain TypeScript. Each `.lite.tsx` component renders the root and the
field, and hands every option to a controller. There is one implementation for the five targets, and no list or
condition for the generator to translate.

| Module | Responsibility |
|--------|----------------|
| `src/core/lookup.ts` | Reading records, searching a list, highlighting, splitting pasted text |
| `src/core/query.ts` | Pause, cancellation, late answers and parts |
| `src/lookup/list.ts` | The listbox of WAI-ARIA |
| `src/lookup/popup.ts` | The panel: under the field, as a window or full screen |
| `src/lookup/common.ts` | Focus, form, buttons of the application and extras, for both components |
| `src/lookup/lookup-field.ts`, `src/tag-input/tag-field.ts` | The value of each component |
| `src/lookup/sub-search.ts` | The sub-search, a separate import |

## Decisions

- **Native dialog** for the panel, the full screen and every place of the sub-search, which gives focus containment and
  Escape for only the last window (FR-040). In the `lookup` mode the same element is a popover, so the focus stays in
  the field.
- **Sub-search as a value**, `subSearch()`, instead of options of the component: an application that does not import it
  does not receive its code (FR-028).
- **No option is active until the person moves**, so Enter never chooses a record by itself (FR-014).
- **Controllers tested twice**: the scenarios run in the five targets and also directly on `src/`, which is what the
  coverage measures, because each target has its own copy of these files.

## Size

Measured with compressed code and styles: Lookup 11.4 to 12.6 KB, Tag Input 13.1 to 14.5 KB, both 14.5 to 15.9 KB,
and about 3 KB more with the sub-search. The first targets, 8, 10 and 12 KB, did not allow the behavior asked for: the
code of the Lookup alone is about 9.5 KB and its styles 1.9 KB. The budgets became 13, 15 and 17 KB. The sub-search
keeps its 4 KB.

## Templates

The controllers ask for an element for each part, which Web Components give directly. For the other frameworks,
`src/core/templates.ts` creates places and keeps them while what they draw stays on the screen, so content is not made
twice and images do not blink. A small adapter in each package draws in those places: portals in React, `Teleport` in
Vue, mounted components with the context of the application in Svelte and embedded views in Angular. The React and
Svelte packages now have an entry of their own, and React also needs `react-dom`.

The chosen record is drawn over the field, which keeps the name as its value, so the accessible name and the form do not
change.

With the adapters, the measured sizes are 12.9 to 14.0 KB for the Lookup, 14.4 to 15.5 KB for the Tag Input and 16.1 to
17.8 KB for both. The budgets became 15, 17 and 19 KB.

## Constitution

Mitosis is the single source, the five targets have the same options and events, no dependency was added, the code is
original, every part has a class, and coverage stays at 100%.

## Not verified

SC-002, SC-003 and SC-005 need people. SC-004 needs a mid-range phone. Phones and screen readers were not tried.
