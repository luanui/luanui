# Implementation Plan: Screen Components

**Spec**: [spec.md](spec.md) | **Date**: 2026-12-31

## Summary

Five components. Each follows the pattern of the Lookup and of [003](../003-data-entry-inputs/plan.md): a thin
`.lite.tsx` that hands its options to a controller in plain TypeScript, so every framework behaves the same and the
behavior is tested once, on `src/`. No runtime dependency is added.

## Technical Context

**Language**: TypeScript, compiled by Mitosis to Angular, React, Vue, Svelte and Web Components.
**Testing**: Vitest in the browser. Behavior in `inSource`, wiring of each component in the five frameworks.
**Constraints**: 100% coverage, size budgets of FR-032, no third-party code, WCAG 2 AA.

## Constitution Check

- Each component adds what the native element lacks: see "Why Not What the Browser Already Has" in the spec.
- Buttons, inputs, tables, dialogs and drawing surfaces are the native ones.
- Code, styles and tests are original.

## Design

### Common

- Folder `src/<name>/` with `types.ts`, the controller and, when there is text on screen, its texts in English,
  Portuguese and Spanish, chosen by `languageOf(locale)`. Built-in texts are replaced with `texts`.
- Styles in `src/styles/<name>.css`, in `@layer luanui`, with `--lu-<name>-*` variables that fall back to the theme.
- The controller exports `mount<Name>(link, root, ...)`, `update<Name>(link, config)`, `unmount<Name>(link)` and
  `<Name>Link`. The link holds only what survives a framework wrapping it in a proxy.
- A required option may be missing, because a Web Component is on the page before its properties are set.
- Content of the application is given as functions that return a `Node` or a text. The packages connect them to the
  templates of each framework.
- Text of the application is written as text, never as HTML.

### Toast

`toast(message | options)` and `toast.success|info|warning|error(text, options)` work from anywhere and return
`{ update, close }`. `<Toaster>` only sets position, limit, time and content: without one, a region is made on the page.
The region is a manual popover, and moves into the modal window that is open. On a server nothing is kept.

### Signature Input

A canvas, with a native file input that carries the PNG into the form. Lines are kept in a coordinate space of fixed
proportion, so a change of size redraws them without loss. Value: `{ image, method: 'drawn' | 'typed', name?, lines? }`
or `null`. A saved signature is given as the same object, or as the address of its image. Options: `allowTyping`,
`lines` (also deliver them), `minLength`.

### Time Range

Two native inputs, as the Date Range Input, with the typing, formats, limits and messages of the Time Input from
`src/core/`. Value: `{ start, end }` in `HH:mm` (or with seconds, as the Time Input). `overnight` allows a period across
midnight, `minDuration` and `maxDuration` are in minutes. The time lists are given by the application with an add-on, so
their code is received only when asked for.

### Data Table

A native `<table>`. `columns` describe key, title, alignment, width and `sortable`. Records come from `rows` or from
`load({ page, pageSize, sort }, { signal })`, which answers `{ rows, total }`. Only the answer to the last question is
used. `selectable` marks records by `rowKey`, so marks survive pages and changes. `narrow` is `'scroll'` or `'stack'`;
both keep the roles of a table. Templates: cell, title, empty and failure.

### Schedule

`view` is `'day'` or `'week'`, `date` is the day shown, `resources` are the columns of the day view. Appointments come
from `appointments` or from `load({ start, end }, { signal })`. Moments are read and shown with the zone rules of the
date inputs (`displayZone`). Free times and appointments are buttons; arrows move among them. `onSlot`, `onOpen` and
`onMove` only tell the application, which may refuse a move. `movable` is off by default: dragging, or choosing
"Move" and then the new time, which needs no dragging. On a narrow screen one column is shown at a time.
Templates: appointment and title of a column.

## Project Structure

```text
src/toaster/  src/signature-input/  src/time-range/  src/data-table/  src/schedule/
src/styles/<name>.css
tests/scenarios/<name>.test.ts
docs/<name>.md
```

## Complexity Tracking

No violation of the constitution.

## Sizes Measured

The largest of the five frameworks, compressed, after the reviews: Toast 5.4 KB, Signature Input 6.1 KB, Time Range
10.8 KB (12.7 KB with the time lists), Schedule 14.6 KB and Data Table 10.3 KB, whose budget became 11 KB with the clear button and the safer cells. The first targets of Toast and Signature Input did not leave room for the wrapper of each
framework, and their budgets of FR-032 were raised.
