# Implementation Plan: Time Select

**Spec**: [spec.md](./spec.md) (US5, FR-071 to FR-073) | **Date**: 2026-12-27 | **Status**: Approved by the maintainer

## Summary

A time of day chosen from a list, such as an appointment slot. The component generates, formats, limits and converts
the times, which an application has to do by hand with a native select.

## Scope

**Included**: generated or given times, unavailable times shown or hidden, finding a time by typing its digits,
content of each time, clearing, the single wheel, value and output formats, forms and the five frameworks.

**Left out until asked**: the time dropdown of FR-074 and Date Range Input.

## What it looks like to use

```jsx
<TimeSelect
  value={appointment.time} // "09:30"
  start="08:00"
  end="12:00"
  step={30}
  isUnavailable={(time) => taken.includes(time)}
  onChange={({ value }) => save(value)}
/>
```

## Public contract

The value, formats, `format`, `displayFormat`, `locale`, states, style options and events are those of the Time Input.
`onOpen` and `onClose` also apply. The differences:

| Option | Default | Meaning |
|--------|---------|---------|
| `start`, `end` | `00:00`, `23:59` | Limits of the list. A `start` after `end` crosses midnight |
| `step` | `30` | Minutes between the times, counted from `start` |
| `times` | None | A list of the application, instead of `start`, `end` and `step` |
| `isUnavailable` | None | Receives the time as `HH:mm:ss` |
| `hideUnavailable` | `false` | Leaves unavailable times out of the list |
| `renderTime` | None | Content of each time, such as "10:30, 2 places left" |
| `picker` | List | `wheels()` shows one wheel, also with `byDevice` |
| `emptyText` | Built in | Shown when there is no time to choose |

- A value that is not in the list is shown as it is, with the reason `off-interval`, and no nearby time is chosen.
- Choosing a time is finishing: `onValueChange` and `onChange` are sent together.
- `clearButton()` serves this field too.

## Design

- **Not a native select**: it cannot hold custom content, style its list or show a wheel, which FR-040, FR-046 and
  FR-073 ask for. The field is a button with a list that follows the WAI-ARIA select-only combobox pattern.
- **List**: in the top layer through the popover support of the browser, so it works inside modal windows.
- **Core**: `src/core/time-of-day.ts` gains the list of times. It is shared with the Time Input.
- **Component**: `src/time-select/time-select.lite.tsx`. The list is built in plain TypeScript, as the calendar is.
- **Styles**: the field looks like the other inputs. The list has its own `src/styles/time-select.css`.

## Constitution check

| Principle | How it is met |
|-----------|---------------|
| Single source and parity | One `.lite.tsx` file, with every scenario run in the five targets |
| Accessibility | Standard combobox pattern, keyboard scenarios and axe checks |
| Verified before done | Tests written first, 100% coverage |
| Light and dependency-free | No packages. See the size risk |
| Simplicity | Adds to a native select what the spec lists and it cannot do |
| Customizable | Same theme, sizes and style options, and named parts in the list |

## Order of work

1. List of times in `src/core/`.
2. Field and list with mouse and keyboard, in React, then in the other four.
3. Typing digits to find a time, unavailable times and content of each time.
4. Wheel.
5. Forms of Vue and Angular, documentation, site page and size budget.

## Risks

- **Size**: the budget is 8 KB, and the Time Input, which is simpler, takes up to 9.74 KB. It is measured at step 2.
  A larger budget needs the maintainer's approval.
- **Screen readers** differ in how they read a custom list. It joins the manual checks still to do.

## Progress

- [x] Steps 1 to 5, in the five targets, with full coverage.
- [x] Size: the maintainer raised the budget from 8 KB to 14 KB. It takes from 11.85 KB (React) to 13.1 KB (Web
  Component), with the clear button and the wheel.
