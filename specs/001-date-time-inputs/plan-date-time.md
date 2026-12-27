# Implementation Plan: Date Time Input

**Spec**: [spec.md](./spec.md) (US2, US3, US5 and US6) | **Date**: 2026-12-26 | **Status**: Approved by the maintainer

## Summary

A field for a date with a time, such as an appointment. By default it receives and delivers UTC and shows the time
of the device. It reuses the typing, formats, calendar, wheels, theme and tests of the Date Input.

## Scope

**Included**: typing, calendar, wheels, value and output formats, zones, limits, interval, events, forms and the five
frameworks.

**Left out until asked**: Time Input, Time Select, the time dropdown of FR-074 and Date Range Input.

## What it looks like to use

```jsx
<DateInput value={patient.birthDate} />

<DateTimeInput
  value={appointment.startsAt} // "2026-12-24T17:30:00Z"
  picker={calendar()}
  step={15}
  onChange={({ value, zone }) => save(value, zone)}
/>
// In Sao Paulo the field shows 24/12/2026 14:30.
```

## Public contract

Every option of the Date Input applies, with these differences:

| Option | Default | Meaning |
|--------|---------|---------|
| `value` | `null` | ISO text of a moment, unless `valueFormat` says otherwise |
| `valueZone`, `outputZone` | `'UTC'` | Zone of a value that carries no offset |
| `displayZone` | `'local'` | Zone of what is shown and typed |
| `format` | Of the region | Such as `dd/MM/yyyy HH:mm` or `MM/dd/yyyy hh:mm a` |
| `step` | `1` | Minutes between allowed times |
| `repeatedTime` | `'first'` | Which one to use when the clock shows a time twice |
| `showZone` | `false` | Shows the name of the display zone next to the field |
| `min`, `max` | None | Moments, or dates that include the whole day |

The content of `onValueChange` and `onChange` adds `zone`, the name of the display zone, and `ambiguous`, true when
the clock shows that time twice on that day.

New reasons: `off-interval`. A time the clock skips is `impossible`.

A date without a time is `incomplete`. Midnight is never assumed.

## Design

- **Zones**: `src/core/zone.ts` gains the conversion of a clock reading to a moment, with skipped and repeated times.
  It uses only the zone rules of the browser.
- **Typing**: `src/core/format.ts` and `src/core/edit.ts` gain `HH`, `hh`, `mm`, `ss` and `a`. A letter `a` or `p`
  chooses the half of the day.
- **Formats**: the same names as in the Date Input, so `aspNetDateTime` serves both. The cost for the Date Input is
  measured first. If it is noticeable, the moment versions get their own names.
- **Component**: `src/date-time-input/date-time-input.lite.tsx`, with the shared logic in `src/core/`.
- **Calendar**: a time field below the days. Choosing a day keeps the time.
- **Wheels**: hour and minute wheels after the date, and a half-day wheel in 12-hour regions.

## Constitution check

| Principle | How it is met |
|-----------|---------------|
| Single source and parity | One `.lite.tsx` file, with every scenario run in the five targets |
| Accessibility | Native input and dialog, axe checks and keyboard scenarios |
| Verified before done | Tests written first, 100% coverage |
| Light and dependency-free | No packages. Budget of 17 KB, complete |
| Customizable | Same theme, sizes and style options |

## Order of work

1. Clock reading to moment, tested in the six zones of FR-067, with days of clock change.
2. Time fields in formats and typing.
3. Moment formats.
4. Component with typing, in React, then in the other four.
5. Calendar with time, then wheels.
6. Forms of Vue and Angular, documentation and site page.

## Risks

- **Clock changes** are where values go wrong. Step 1 comes first for that reason.
- **Size**: the complete Date Input already uses 11 to 12.5 KB, so 14 KB leaves little room for the
  Date Time Input. A larger budget needs the maintainer's approval.

## Progress

- [x] Steps 1 to 4: clock reading to moment, time in formats and typing, moment formats, and the component with
  typing in the five targets. The formats keep their names, and the budgets of the Date Input still hold.
- [x] Step 5: calendar with time, wheels, and the extras (clear button and arrow keys) for the Date Time Input.
- [x] Step 6: `v-model`, Angular forms, `displayFormat` with time, documentation, site page and size budget.

The maintainer raised the budgets to 14 KB for the complete Date Input and 17 KB for the complete Date Time Input.

Found on the way and fixed, also in the Date Input: a refused typed value is checked again when a limit changes.

Checked on 2026-12-26: 20 consecutive runs of the complete suite without a failure, and the complete suite with React
18.3.1 and Angular 21.2.28. Still to do by hand: a real phone, Safari on a real device and a screen reader.
