# Time Range

A period within a day, such as working hours or a lunch break.

> The packages are not on npm yet. The imports below show how they will be used.

## Why not two native inputs

Two `<input type="time">` do not know about each other: the application has to check their order and length, and handle
the periods that cross midnight.

## Use

```jsx
import { TimeRange, clearButton } from '@luanui/react';
import '@luanui/react/theme.css';
import '@luanui/react/date-input.css';
import '@luanui/react/time-range.css';

export function WorkingHours({ value, onSave }) {
  return (
    <TimeRange
      value={value} // { start: "08:00", end: "17:00" }
      maxDuration={600}
      addons={[clearButton()]}
      onChange={({ value }) => onSave(value)}
    />
  );
}
```

Typing `08001700` gives `08:00 – 17:00`: once the start is complete, the focus moves to an empty end.

The stylesheets of the fields are the ones of the [Date Input](date-input.md), and so are the other frameworks: `v-model`
in Vue, `TimeRangeForms` for `ngModel` and reactive forms in Angular, and `<lu-time-range>` as a Web Component.

## One example per framework

Every framework needs the three stylesheets above, from its own package.

### React

The example in [Use](#use).

### Vue

```vue
<script setup>
import { ref } from 'vue';
import { TimeRange } from '@luanui/vue';

const hours = ref({ start: '08:00', end: '17:00' });
</script>

<template>
  <TimeRange v-model="hours" :max-duration="600" />
</template>
```

### Svelte

```svelte
<script>
  import { TimeRange } from '@luanui/svelte';

  let value = $state.raw({ start: '08:00', end: '17:00' });
</script>

<TimeRange {value} maxDuration={600} onValueChange={(change) => (value = change.value)} />
```

### Angular

```ts
import { Component } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { TimeRange, TimeRangeForms, type TimePeriod } from '@luanui/angular';

@Component({
  selector: 'app-working-hours',
  imports: [TimeRange, TimeRangeForms, ReactiveFormsModule],
  template: '<lu-time-range [formControl]="hours" [maxDuration]="600" />',
})
export class WorkingHours {
  hours = new FormControl<TimePeriod | null>({ start: '08:00', end: '17:00' });
}
```

A control with a refused period is invalid, with the error `{ time: reason }`.

### Web Components

```html
<lu-time-range start-name="opens" end-name="closes"></lu-time-range>

<script type="module">
  import '@luanui/webcomponent';

  const range = document.querySelector('lu-time-range');
  range.value = { start: '08:00', end: '17:00' };
  range.maxDuration = 600;
  range.onChange = ({ value }) => console.log(value);
</script>
```

## Options

| Option | Default | Meaning |
|--------|---------|---------|
| `value` | `null` | `{ start, end }`, each as the [Time Input](time-input.md) receives it |
| `overnight` | `false` | Accepts an end before the start, which is then on the next day |
| `minDuration`, `maxDuration` | None | Length of the period, in minutes, both included |
| `picker` | None | The [time lists](#time-lists) of the Time Select |
| `startName`, `endName` | `name` | Names of the two values sent by a form |
| `startLabel`, `endLabel` | Start, End | Accessible names of the two fields |
| `inputId`, `endInputId` | None | Ids of the fields, to connect your labels |

`valueFormat`, `outputFormat`, `displayFormat`, `format`, `step`, `min`, `max`, `isUnavailable`, `locale`, `addons`,
`messages`, `size`, the states, the style options and the events are those of the [Time Input](time-input.md), and apply
to both sides. With only `name`, a form sends two values of it: the start and then the end.

`onValueChange` and `onChange` receive `{ value, reason, field, text }`.

## Rules

- The value is delivered only when both sides are valid. Otherwise it is `null`, with the reason.
- `field` is `start` or `end` for a problem of one side, and `null` for one of the period.
- Besides the reasons of the Time Input, there are `wrong-order`, `too-short` and `too-long`. What was typed is never
  changed, and the ends are never swapped.
- A period with only one side is `incomplete`.
- An end equal to its start is `wrong-order`, also with `overnight`: a period never lasts 24 hours.
- Midnight as an end is `00:00` of the next day, so it needs `overnight`.
- `min` and `max` judge each time, not what lies between the two.
- `isUnavailable` is asked about both times each time one is typed. If it throws, `onError` is told and the reason is
  `failed`.
- A change of `format` rewrites the complete times. Unfinished text stays as written.
- A `value` with the times already on screen changes nothing, also when written another way. So does one without times
  while what is typed is not a period yet.

## Time lists

The lists are not part of the component: an application receives their code only when it gives one.

```jsx
import { byDevice, timeList, wheels } from '@luanui/react';
import '@luanui/react/time-select.css';
import '@luanui/react/picker.css';
import '@luanui/react/wheels.css';

<TimeRange picker={timeList()} step={30} min="08:00" max="20:00" />;
<TimeRange picker={byDevice(wheels(), timeList())} />;
```

- The times go from `min` to `max`, every `step` minutes from midnight, or every 30 minutes without a `step`.
- The list of the end does not offer what would not make a period with the start.
- With `timeList()`, the fields are still typed. Typing and pasting close the list.
- An open list or wheel closes, without choosing, when the times it offers change.
- With `wheels()`, a time is chosen and not typed, as in the Time Select. It needs `picker.css` and `wheels.css`;
  `timeList()` needs `time-select.css`.

## Keyboard

Tab goes from the start to the end. With `arrowKeys()`, the up and down arrows change the part under the cursor, as in the
Time Input. With `timeList()`, they open the list instead, and these keys apply to it:

| Key | Action |
|-----|--------|
| Down, Up, Space | Opens the list |
| Down, Up, Page Down, Page Up, Home, End | Moves through the times of an open list |
| Enter, Space, Alt + Up | Chooses |
| Escape, Tab | Closes without choosing |
| Digits, `a`, `p` | Closes the list and types |

## Styles

The root has `.lu-time-range`, the sides `.lu-date-range__side--start` and `.lu-date-range__side--end`, and the dash
`.lu-date-range__separator`. [`partStyles()`](date-input.md#one-input-part-by-part) styles them in one input.

## Not checked yet

- Use on a real phone and with a screen reader.
