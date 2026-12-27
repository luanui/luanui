# Implementation Plan: Time Input

**Spec**: [spec.md](./spec.md) (US5) | **Date**: 2026-12-27 | **Status**: Approved by the maintainer

## Summary

A field for a time of day, typed, such as when a medication was given. It has no date and no zone. It reuses the
typing, theme, extras and tests of the date inputs.

## Scope

**Included**: typing in 24-hour and 12-hour formats, optional seconds, value and output formats, limits, interval,
unavailable times, events, forms, the clear button, the arrow keys and the five frameworks.

**Left out until asked**: Time Select, the time dropdown of FR-074 and Date Range Input. There is no picker (FR-003).

## What it looks like to use

```jsx
<TimeInput
  value={dose.givenAt} // "14:30"
  step={5}
  onChange={({ value }) => save(value)}
/>
```

## Public contract

The options of the Date Input apply, except `picker`, `unavailableWeekdays`, `resolveYear`, `valueZone`,
`outputZone` and `onOpen`/`onClose`. The differences:

| Option | Default | Meaning |
|--------|---------|---------|
| `value` | `null` | `HH:mm` or `HH:mm:ss`, unless `valueFormat` says otherwise |
| `format` | Of the region | `HH:mm` or `hh:mm a`, each with optional `:ss` |
| `step` | `1` | Minutes between allowed times, counted from midnight |
| `min`, `max` | None | Times, both included. A `min` after `max` crosses midnight, as in 22:00 to 06:00 |
| `isUnavailable` | None | Receives the time as `HH:mm:ss` |

- The delivered text is `HH:mm`, or `HH:mm:ss` when the format has seconds. Editing sets seconds that are not shown
  to zero. A value that is only shown is never rewritten.
- Reasons: `incomplete`, `impossible`, `before-min`, `after-max`, `off-interval`, `unavailable`, `unreadable` and
  `failed`. The built-in messages speak of a time, not of a date.
- Formats: standard text by default, `aspNetTimeOnly`, parts (`hour`, `minute`, `second`), pattern text and custom.
- JavaScript Date and timestamp need a reference date (FR-020, FR-029). The formats receive it, as in
  `jsDateOn('2026-12-24', 'America/Sao_Paulo')`, so the component knows nothing about dates or zones.
- Arrow keys change the part under the cursor and go around midnight. In an empty field they start at the current
  time of the device. The clear button says "Clear time".

## Design

- **Core**: new `src/core/time-of-day.ts` reads, writes and checks a time. It does not import the zone code.
- **Typing**: `src/core/edit.ts` accepts the time fields already. It gains only the pasting of a whole time.
- **Extras**: `arrowKeys` and `clearButton` serve this field too. The picker contract must then accept a time
  mover without the wheels and the calendar row, so that their code is not delivered.
- **Component**: `src/time-input/time-input.lite.tsx`, with the `lu-date-input` part names and styles, plus
  `lu-time-input` on the root.
- **Adapters**: `v-model`, Angular forms, Web Component `lu-time-input`, package types, documentation and site page.

## Constitution check

| Principle | How it is met |
|-----------|---------------|
| Single source and parity | One `.lite.tsx` file, with every scenario run in the five targets |
| Accessibility | Native text input, axe checks and keyboard scenarios |
| Verified before done | Tests written first, 100% coverage |
| Light and dependency-free | No packages. Budget of 10 KB, complete |
| Simplicity | The native time input cannot choose its format, keep refused text or apply an interval |
| Customizable | Same theme, sizes and style options |

## Order of work

1. Time formats, reading, limits and pasting in `src/core/`.
2. Component with typing, in React, then in the other four.
3. Value and output formats, including those with a reference date.
4. Arrow keys and clear button.
5. Forms of Vue and Angular, documentation, site page and size budget.

## Risks

- **Size**: the budget is 8 KB, and the Date Input with typing already uses 8.02 KB as a Web Component. The size is
  measured at step 2. A larger budget needs the maintainer's approval.
- **Ranges that cross midnight**: a time between the two limits of such a range is refused as `before-min`. It has
  its own tests.

## Progress

- [x] Steps 1 to 5, in the five targets, with full coverage.
- [x] Size: the maintainer raised the budget from 8 KB to 10 KB. It takes from 8.52 KB (React) to 9.74 KB (Web
  Component), with the clear button and the arrow keys.
