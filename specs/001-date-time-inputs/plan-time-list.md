# Implementation Plan: Time Chosen from a List

**Spec**: [spec.md](./spec.md) (US5, US7, FR-071 to FR-074) | **Date**: 2026-12-27 | **Status**: Approved by the
maintainer

## Summary

In the Date Time Input and in the Date Range Input with time, the person can choose the time from a list of available
times, beside the calendar, instead of an hour and a minute. The list follows the chosen day. Typing works as before.

## What it looks like to use

```jsx
import { DateTimeInput, calendar, timeSlots, wheels, byDevice } from '@luanui/react';

const slots = timeSlots({ start: '08:00', end: '18:00', step: 30 });

<DateTimeInput
  picker={byDevice(wheels({ time: slots }), calendar({ time: slots }))}
  isUnavailable={(dateTime) => taken.includes(dateTime)} // "2026-12-24T09:30:00"
/>;
```

## Public contract

`timeSlots(options)` is given to `calendar` or `wheels` as `time`. It changes nothing without a picker.

| Option | Default | Meaning |
|--------|---------|---------|
| `start`, `end` | `00:00`, `23:59` | First and last time, as in the Time Select |
| `step` | `30` | Minutes between the times |
| `times` | None | Your own list, or a function of the day: `(date) => string[]` |
| `hideUnavailable` | `false` | Leaves unavailable times out |
| `renderTime` | None | Content of each time, such as "10:30, 2 places left". Receives the time and the day |

- A time is unavailable when the rules of the input refuse it on that day: `min`, `max`, `isUnavailable` and clock
  changes.
- The list appears once a day is chosen. Choosing another day draws it again and keeps the time if it is there.
- In the calendar, choosing a time finishes and closes. In the wheels, one wheel of times takes the place of hour,
  minute and AM or PM.
- The keyboard is that of the Time Select: arrows, digits to find, Enter to choose.
- The list offers times, it does not validate what is typed. To refuse a typed time, use `step`, `min`, `max` or
  `isUnavailable`.
- Times that come from a server: give a new function when they arrive. An open picker is drawn again.

## Design

- **List**: `src/pickers/time-slots.ts`, a separate export that reuses `src/core/time-list.ts`. Applications that do not
  import it do not receive it.
- **Calendar and wheels**: a small hook that lets `time` replace the time row or the time wheels.
- **Components**: no new option. The list is part of the picker.

## The other way

Two fields, a date and a Time Select, would give a dropdown without a calendar. It is not proposed: every user of the two
components would receive the Time Select code, a range with time would have four fields, and the application can already
put a Date Input and a Time Select side by side.

## Constitution check

| Principle | How it is met |
|-----------|---------------|
| Single source and parity | Plain TypeScript used by all five targets, with every scenario run in each |
| Accessibility | A named listbox with keyboard scenarios and axe checks |
| Verified before done | Tests written first, 100% coverage |
| Light and dependency-free | No packages. See the size risk |
| Simplicity | One option on the existing pickers |
| Customizable | Same theme and a name for each new part |

## Order of work

1. The list and its rules, tested directly.
2. Calendar, with the scenarios of the Date Time Input and then of the Date Range Input.
3. Wheels.
4. Documentation, site pages and size.

## Risks

- **Size**: the complete Date Time Input takes 16.90 KB of its 17 KB as a Web Component. The hook in the calendar and in
  the wheels reaches everyone, so it may pass the budget. It is measured at steps 2 and 3, and a larger budget needs the
  maintainer's approval.
