# Date Time Input

A field for a date with a time, such as a meeting. By default it receives and delivers UTC and shows the time of
the device.

## Use

```jsx
import { DateTimeInput, calendar, clearButton } from '@luanui/react';
import '@luanui/react/theme.css';
import '@luanui/react/date-input.css';
import '@luanui/react/picker.css';
import '@luanui/react/calendar.css';

export function StartsAt({ value, onSave }) {
  return (
    <DateTimeInput
      value={value} // "2026-12-24T17:30:00Z"
      picker={calendar()}
      addons={[clearButton()]}
      step={15}
      onChange={({ value, zone }) => onSave(value, zone)}
    />
  );
}
// In Sao Paulo the field shows 24/12/2026 14:30.
```

The stylesheets are the ones of the [Date Input](date-input.md), and so are the other frameworks: `v-model` in Vue,
`DateTimeInputForms` for `ngModel` and reactive forms in Angular, and `<lu-date-time-input>` as a Web Component.

## UTC or local time

Three zones are chosen separately. Each one is `'UTC'`, `'local'` for the device, or a name such as
`'America/Sao_Paulo'`.

| Option | Default | Zone of |
|--------|---------|---------|
| `valueZone` | `'UTC'` | A value received without an offset |
| `displayZone` | `'local'` | What is shown and typed |
| `outputZone` | `'UTC'` | What is delivered |

For 24 December 2026, 14:30 in Sao Paulo:

| To receive | Options | Value |
|------------|---------|-------|
| UTC | None | `"2026-12-24T17:30:00Z"` |
| Local time with its offset | `outputZone="local"` | `"2026-12-24T14:30:00-03:00"` |
| Local time without offset | `outputFormat={aspNetDateTime}`, `outputZone="local"` | `"2026-12-24T14:30:00"` |
| The time of a store | `displayZone` and `outputZone` with its name | `"2026-12-24T14:30:00-03:00"` |

A value with an offset, such as `Z` or `-03:00`, is read with that offset. To receive local time without offset back,
give `valueZone="local"` too.

`onValueChange` and `onChange` receive `{ value, reason, text, zone, ambiguous }`, where `zone` is the name of the
display zone.

## Clock changes

A time the clock skips is `impossible`, also when a picker or a paste gives it: it is shown as given. A time the clock shows twice uses the first one, or the second with
`repeatedTime="second"`, and `ambiguous` is true.

Editing the time of a moment that is on screen stays in the same occurrence of a repeated hour, whatever
`repeatedTime` says. A `min` or `max` without offset that the clock skips still limits, as the clock would show it.

## Options

Every option of the [Date Input](date-input.md) applies, with these differences:

| Option | Meaning |
|--------|---------|
| `value` | ISO text of a moment, unless `valueFormat` says otherwise |
| `format` | Such as `dd/MM/yyyy HH:mm` or `MM/dd/yyyy hh:mm:ss a`. Follows the region |
| `step` | Minutes between allowed times. Another time is `off-interval` |
| `min`, `max` | A moment as ISO text, or a date that includes the whole day |
| `isUnavailable` | Receives the reading of the display zone, as `yyyy-MM-ddTHH:mm:ss` |
| `repeatedTime`, `showZone`, `displayZone` | See above |

The name of the zone shown by `showZone` is also part of the description of the field for screen readers, after
`describedBy`. In the [Date Range Input](date-range-input.md) it describes both fields.

A date without a time is `incomplete`. Midnight is never assumed.

If `isUnavailable` throws, `onError` is told and the reason is `failed`. A picker shows that time as unavailable.

A function written in the markup is a new one at each update. A failure already told is not told again until the
value changes.

## Formats

`aspNetDateTime`, `aspNetDateTimeOffset`, `aspNetJson`, `dotNetTicks`, `timestamp`, `timestampSeconds`, `jsDate` and
`dateParts` serve both inputs. `patternDateTime('dd/MM/yyyy HH:mm')` receives and delivers text in a pattern of yours, as
a reading of the clock of `valueZone` or `outputZone`. A format of your own is an object with `readMoment(value, zone)`, which gives
milliseconds since 1970 or `null`, and `writeMoment(moment, zone)`. Both also receive the
[settings in use](date-input.md#formats-and-time-zones).

`displayFormat` takes `displayStyle('medium')`, which adds the time, or a pattern such as
`displayPattern("d 'de' MMMM, HH:mm")`.

## Pickers

The calendar has a time field below the days, the one of the browser, and keeps the time when another day is chosen. It
closes with its confirm button, or on choosing a day with `closeOnSelect: true` once there is a time. The wheels add
hour and minute, and AM or PM in regions with a 12-hour clock. With a `step` that does
not divide an hour, such as 45, the minute wheel has every minute that some hour allows, and shows as unavailable those
that the chosen hour does not.

## Times from a list

`timeSlots()`, given to the calendar or to the wheels, offers the available times instead of an hour and a minute.

```jsx
import { DateTimeInput, byDevice, calendar, timeSlots, wheels } from '@luanui/react';
import '@luanui/react/time-slots.css';

const slots = timeSlots({ start: '08:00', end: '18:00', step: 30 });

<DateTimeInput
  picker={byDevice(wheels({ time: slots }), calendar({ time: slots }))}
  isUnavailable={(dateTime) => taken.includes(dateTime)} // "2026-12-24T09:30:00"
/>;
```

| Option | Default | Meaning |
|--------|---------|---------|
| `start`, `end` | `00:00`, `23:59` | First and last time |
| `step` | `30` | Minutes between the times |
| `times` | None | Your own list, or a function of the day: `(date) => string[]` |
| `hideUnavailable` | `false` | Leaves unavailable times out |
| `renderTime` | None | Content of each time, such as "10:30, 2 places left". Receives the time and the day |
| `texts` | Of the language | `{ label, empty, choose }`: the name of the list, what it says without times, and what screen readers are told while no time is chosen |

- A time is unavailable when the input refuses it on that day: `min`, `max`, `isUnavailable` and clock changes.
- The list appears once a day is chosen, and follows the day. The time is kept if it is offered there.
- No time is selected for the person. On a field without one, the list highlights nothing and the wheel shows `--:--`,
  with Confirm disabled. The first arrow down, or a turn of the wheel, goes to the first time that can be chosen.
  Screen readers hear "Choose a time".
- A day that does not offer the time never gets another one in its place: nothing is delivered until the person chooses.
  - In the calendar, a time the input refuses on that day stays in the field, with the reason. A time that only the list
    of that day leaves out is removed, and the date is `incomplete`. The calendar stays open, also with `closeOnSelect`.
  - In the wheels, Confirm is disabled, and the wheel shows the time as unavailable, or `--:--` when the list of that
    day does not have it. The field keeps what it had until a time is confirmed.
- In the calendar, choosing a time closes it, unless it has `closeOnSelect: false`. In the wheels, one wheel of times takes the place of the others.
- The list offers times and does not validate typed ones. To refuse those, use `step`, `min`, `max` or `isUnavailable`.
- When the times come from a server, give a new function as they arrive. An open picker is drawn again. The highlighted
  time stays the same one, and the wheels close, choosing nothing, when it is no longer offered.

The list has `.lu-slots`, `.lu-slots__item` and `.lu-slots__empty`.

## Keyboard

The keys of the [Date Input](date-input.md#keyboard) apply. Besides them:

| Where | Keys |
|-------|------|
| Field, with `arrowKeys()` | Up and Down change the day, month, year, hour or minute under the cursor |
| Time field of the calendar | Those of the time input of the browser |
| List of times | Arrows, Page Up, Page Down, Home and End move, digits find a time, Enter or Space chooses it |
| Wheels | Up and Down turn one value, Page Up and Page Down turn five |

## Not checked yet

- Use with a screen reader.
