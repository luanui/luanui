# Implementation Plan: Date Range Input

**Spec**: [spec.md](./spec.md) (US7, FR-002, FR-012, FR-034) | **Date**: 2026-12-27 | **Status**: Approved by the
maintainer

## Summary

A period with a start and an end, as dates or as dates with time, such as a report period or a leave of absence. It
reuses the typing, formats, zones, calendar, wheels and theme of the Date Input and the Date Time Input.

## Scope

**Included**: two typed fields, dates or dates with time, length limits, unavailable days inside the period, calendar
with the period highlighted, wheels, value and output formats, zones, events, forms and the five frameworks.

**Left out until asked**: the time dropdown of FR-074 and ready-made periods such as "last 7 days".

## What it looks like to use

```jsx
<DateRangeInput
  value={report.period} // { start: "2026-01-01", end: "2026-01-31" }
  maxDays={31}
  picker={calendar({ months: 2 })}
  onChange={({ value }) => load(value)}
/>
```

## Public contract

The options of the Date Input apply, and with `withTime` those of the Date Time Input. The differences:

| Option | Default | Meaning |
|--------|---------|---------|
| `value` | `null` | `{ start, end }`, each as the single inputs receive it |
| `withTime` | `false` | Dates with time instead of dates |
| `minDays`, `maxDays` | None | Days of the period, counting the first and the last |
| `allowUnavailable` | `false` | Accepts a period that crosses unavailable days |
| `endMoment` | `'next-day'` | How an end date goes and comes as a moment: `'next-day'`, `'last-instant'` or `'start-of-day'` |
| `startName`, `endName` | None | Names of the two values sent by a form |
| `startLabel`, `endLabel` | Built in | Accessible names of the two fields |

- The value delivered is `{ start, end }` only when both are valid. Otherwise it is `null` with the reason.
- `onValueChange` and `onChange` receive `{ value, reason, field, text }`, where `field` is `start` or `end` for a
  problem of one side, and `text` has both texts.
- New reasons: `wrong-order`, `too-short` and `too-long`. Ends are never swapped.
- With time, an end that is not later than its start is `wrong-order`.

## Design

- **Core**: new `src/core/range.ts` with the order, the length, the unavailable days and the moment of an end.
- **Component**: `src/date-range-input/date-range-input.lite.tsx`, one group with two fields.
- **Calendar**: picking takes a start and then an end, and highlights the days in between before confirming. The range
  part is a separate picker, so the single inputs do not grow.
- **Wheels**: the start and then the end.

## Constitution check

| Principle | How it is met |
|-----------|---------------|
| Single source and parity | One `.lite.tsx` file, with every scenario run in the five targets |
| Accessibility | A named group with two named native inputs, keyboard scenarios and axe checks |
| Verified before done | Tests written first, 100% coverage |
| Light and dependency-free | No packages. See the size risk |
| Simplicity | The browser has no range input |
| Customizable | Same theme, sizes and style options, with a name for each new part |

## Order of work

1. Rules of a period in `src/core/`.
2. Component with typing and dates, in React, then in the other four.
3. Dates with time, moment formats and `endMoment`.
4. Calendar with the period, then wheels.
5. Forms of Vue and Angular, documentation, site page and size budget.

## Risks

- **Size**: the budget is 16 KB, and the Date Time Input, which has one field, already takes up to 16.73 KB. It will
  very likely be exceeded. It is measured at steps 2 and 4.
- **All five components** have a budget of 26 KB in FR-063 that no check measures yet. It is added at step 5.

## Progress

- [x] Steps 1 to 5. The maintainer raised the budgets to 21 KB for the complete Date Range Input and 31 KB for all five
  components.

Still to do by hand: a real phone and a screen reader.
