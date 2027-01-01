# Date Range Input

Two fields for a period, such as a stay or the dates of a report, as dates or as dates with time.

## Why not two native inputs

Two `<input type="date">` do not know about each other: the application has to check their order and length, refuse the
periods that cross unavailable days and show the period in a calendar.

## Use

```jsx
import { DateRangeInput, calendar, clearButton } from '@luanui/react';
import '@luanui/react/theme.css';
import '@luanui/react/date-input.css';
import '@luanui/react/date-range.css';
import '@luanui/react/picker.css';
import '@luanui/react/calendar.css';

export function ReportPeriod({ value, onLoad }) {
  return (
    <DateRangeInput
      value={value} // { start: "2026-01-01", end: "2026-01-31" }
      maxDays={31}
      picker={calendar({ months: 2 })}
      addons={[clearButton()]}
      onChange={({ value }) => onLoad(value)}
    />
  );
}
```

The other frameworks are as in the [Date Input](date-input.md): `v-model` in Vue, `DateRangeInputForms` for `ngModel` and
reactive forms in Angular, and `<lu-date-range-input>` as a Web Component.

## Options

| Option | Default | Meaning |
|--------|---------|---------|
| `value` | `null` | `{ start, end }`, each as the single inputs receive it |
| `withTime` | `false` | Dates with time instead of dates |
| `minDays`, `maxDays` | None | Days of the period, counting the first and the last |
| `allowUnavailable` | `false` | Accepts a period that crosses unavailable days |
| `endMoment` | `'next-day'` | How an end date goes and comes as a moment |
| `startName`, `endName` | None | Names of the two values sent by a form |
| `startLabel`, `endLabel` | Start, End | Accessible names of the two fields |
| `inputId`, `endInputId` | None | Ids of the fields, to connect your labels |

The other options are those of the [Date Input](date-input.md), and with `withTime` also those of the
[Date Time Input](date-time-input.md): `displayZone`, `step`, `repeatedTime` and `showZone`. `format`, `min`, `max`,
`picker` and `addons` apply to both sides.

`onValueChange` and `onChange` receive `{ value, reason, field, text }`, and with time also `zone` and `ambiguous`.

## Rules

- The value is delivered only when both sides are valid. Otherwise it is `null`, with the reason.
- `field` is `start` or `end` for a problem of one side, and `null` for one of the period.
- Besides the reasons of the Date Input, there are `wrong-order`, `too-short` and `too-long`. The ends are never swapped.
- With time, an end that is not later than its start is `wrong-order`.
- With time, editing one side never moves the other, also in an hour that the clock shows twice.
- A period that crosses an unavailable day is `unavailable`. With time, only `unavailableWeekdays` count between the
  ends, because `isUnavailable` speaks of times.
- If `isUnavailable` throws, `onError` is told and the reason is `failed`. A picker shows that day or time as
  unavailable.
  A function written in the markup is a new one at each update. A failure already told is not told again until the
  value changes.

## An end date as a moment

When a format delivers moments, `endMoment` says which one an end date is. For an end of 31 January in UTC:

| `endMoment` | Delivered |
|-------------|-----------|
| `'next-day'` | `2026-02-01T00:00:00Z`, for queries with `< end` |
| `'last-instant'` | `2026-01-31T23:59:59.999Z`, as far as the format writes it |
| `'start-of-day'` | `2026-01-31T00:00:00Z` |

With `'next-day'`, a moment received as an end belongs to the day before. `dateParts` and the ISO text are days, not
moments, and are not changed.

## Pickers

Each field has its button, named after its side, such as "Choose a date: Start". The buttons of `clearButton()` are
named the same way. With dates, the calendar or the wheels choose the start and then the end, and the calendar
marks the days between. The button of the end keeps the start already filled and changes only the end. A date before the
start begins again. With `withTime`, each button chooses the date and time of its own side, and
[`timeSlots()`](date-time-input.md#times-from-a-list) offers those times as a list.

## Keyboard

The keys of the [Date Input](date-input.md#keyboard) apply to each field, and Tab goes from the start to the end. With
`withTime`, the keys of the [Date Time Input](date-time-input.md#keyboard) apply too.

## Styles

The root has `.lu-date-range-input`, the sides `.lu-date-range__side--start` and `.lu-date-range__side--end`, and the
dash `.lu-date-range__separator`. [`partStyles()`](date-input.md#one-input-part-by-part) styles them in one input.

## Not checked yet

- Use with a screen reader.
