# Time Input

A field for a time of day, typed, such as the start of a shift. It has no date and no time zone.

## Why not the native input

`<input type="time">` cannot choose its format, keep a refused text on screen, say why it was refused or apply an
interval the same way in every browser.

## Use

```jsx
import { TimeInput, arrowKeys, clearButton } from '@luanui/react';
import '@luanui/react/theme.css';
import '@luanui/react/date-input.css';

export function GivenAt({ value, onSave }) {
  return (
    <TimeInput
      value={value} // "14:30"
      step={5}
      addons={[clearButton(), arrowKeys()]}
      onChange={({ value }) => onSave(value)}
    />
  );
}
```

The stylesheets are the ones of the [Date Input](date-input.md), and so are the other frameworks: `v-model` in Vue,
`TimeInputForms` for `ngModel` and reactive forms in Angular, and `<lu-time-input>` as a Web Component.

## Options

| Option | Default | Meaning |
|--------|---------|---------|
| `value` | `null` | `HH:mm` or `HH:mm:ss`, unless `valueFormat` says otherwise |
| `format` | Of the region | `HH:mm`, `hh:mm a`, `HH:mm:ss` or `hh:mm:ss a` |
| `step` | `1` | Minutes between allowed times, counted from midnight |
| `min`, `max` | None | Times, both included |
| `isUnavailable` | None | Receives the time as `HH:mm:ss` |

If `isUnavailable` throws, `onError` is told and the reason is `failed`.

A function written in the markup is a new one at each update. A failure already told is not told again until the
value changes.

With a `step` above 1, a time with seconds is not one of the allowed ones.

A `min` after the `max` crosses midnight: from `"22:00"` to `"06:00"` accepts the whole night.

A pasted time may have seconds or not, and `AM` or `PM`, whatever the format. Of a pasted date with a time, only the
time is kept, as written: an offset is not converted.

The other options are those of the [Date Input](date-input.md): `valueFormat`, `outputFormat`, `displayFormat`,
`locale`, `addons`, `messages`, `size`, the states, the style options and the events. There is no picker.

The value is delivered as `HH:mm`, or `HH:mm:ss` when the format has seconds. A value that is only shown keeps its
seconds.

## Formats

| Format | Value |
|--------|-------|
| None | `"14:30"` |
| `aspNetTimeOnly` | `"14:30:00"` |
| `timeParts` | `{ hour: 14, minute: 30, second: 0 }` |
| `patternTime('hh:mm a')` | `"02:30 PM"` |
| `jsDateOn('2026-12-24', 'America/Sao_Paulo')` | A `Date` at that time of that day |
| `timestampOn('2026-12-24')` | Milliseconds since 1970, in UTC |

A time alone is not a moment, so the last two receive the date of reference and its zone, which is `'UTC'` unless
given. A time that the clock skips on that day is reported as `failed`.

A format of your own is an object with `readTime(value)`, which gives `{ hour, minute, second }` or `null`, and
`writeTime(time)`.

`displayFormat` takes `displayStyle('short')` or a pattern such as `displayPattern("HH'h'mm")`.

## Keyboard

With `arrowKeys()`, the up and down arrows change the hour, the minute, the second or AM and PM under the cursor, and go
around midnight. With a `step` above 1,
they go on to an allowed time. In an empty field they start at the current time of the device, rounded down to one.

## Not checked yet

- Use on a real phone and with a screen reader.
