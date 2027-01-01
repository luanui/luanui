# Time Select

A time of day chosen from a list, such as a booking slot.

## Why not the native select

A native select can list times, but the application has to generate, format, limit and convert each one. It also cannot
hold custom content, have its list styled or show a wheel.

## Use

```jsx
import { TimeSelect, clearButton } from '@luanui/react';
import '@luanui/react/theme.css';
import '@luanui/react/date-input.css';
import '@luanui/react/time-select.css';

export function Slot({ value, taken, onSave }) {
  return (
    <TimeSelect
      value={value} // "09:30"
      start="08:00"
      end="12:00"
      step={30}
      isUnavailable={(time) => taken.includes(time)} // "09:30:00"
      addons={[clearButton()]}
      onChange={({ value }) => onSave(value)}
    />
  );
}
```

The other frameworks are as in the [Date Input](date-input.md): `v-model` in Vue, `TimeSelectForms` for `ngModel` and
reactive forms in Angular, and `<lu-time-select>` as a Web Component.

## Options

| Option | Default | Meaning |
|--------|---------|---------|
| `start`, `end` | `00:00`, `23:59` | First and last time. A `start` after `end` crosses midnight |
| `step` | `30` | Minutes between the times, counted from `start` |
| `times` | None | Your own list, instead of `start`, `end` and `step` |
| `isUnavailable` | None | Receives the time as `HH:mm:ss` |
| `hideUnavailable` | `false` | Leaves unavailable times out of the list |
| `renderTime` | None | Returns the text or the element of each time of the list |
| `emptyText` | Built in | Shown when there is no time to choose |
| `listLabel` | Time, in the language | Name of the list, for screen readers and the wheel |
| `picker` | The list | `wheels()` shows one wheel |

`value`, `valueFormat`, `outputFormat`, `format`, `displayFormat`, `locale`, `addons`, `messages`, `size`, the states,
the style options and the events are those of the [Time Input](time-input.md). `onOpen` and `onClose` tell when the list
opens and closes.

If `isUnavailable` throws, the list shows that time as unavailable. For the value, `onError` is also told and the
reason is `failed`.

A function written in the markup is a new one at each update. A failure already told is not told again until the
value changes.

A value that is not in the list is shown as it is, with the reason `off-interval`. No nearby time is chosen for it,
and the list opens with nothing highlighted, so Enter keeps it.

Choosing a time is finishing, so `onValueChange` and `onChange` are sent together.

## Wheel on phones

```jsx
import { byDevice, timeList, wheels } from '@luanui/react';
import '@luanui/react/picker.css';
import '@luanui/react/wheels.css';

<TimeSelect picker={byDevice(wheels(), timeList())} />;
```

The wheel shows the text of each time. `renderTime` applies to the list, which is drawn again with each new function.

When the times change while the list or the wheel is open, the highlighted time stays the same one. If it is no longer
there, the list highlights nothing and the wheel closes without choosing. A
wheel opened without any time shows the times when they arrive.

## Keyboard

| Key | Action |
|-----|--------|
| Down, Up, Enter, Space | Opens the list |
| Down, Up, Page Down, Page Up, Home, End | Moves through the times |
| Digits, and `a` or `p` | Goes to the first time that starts with them. One or two digits are the hour as written first: `10` is 10:00, not 01:00 |
| Enter, Space, Alt + Up | Chooses |
| Escape, Tab | Closes without choosing |

## Styles

The field is that of the Date Input. The list has `.lu-time-list`, `.lu-time-list__item` and `.lu-time-list__empty`, and
its root has `.lu-time-select`.

## Not checked yet

- Use on a real phone and with a screen reader.
