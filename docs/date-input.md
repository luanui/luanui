# Date Input

A field for a calendar date, such as a date of birth. The person types it, and a calendar or wheels can be added.

## Why not the native input

`<input type="date">` does not let an application choose the format, change or replace the calendar, mark
unavailable days or choose what the server receives, and it looks and behaves differently in each browser.

## One example per framework

Import the theme, the styles of the input and, when a picker is used, `picker.css` with `calendar.css` or
`wheels.css`.

### React

```jsx
import { DateInput, calendar, clearButton } from '@luanui/react';
import '@luanui/react/theme.css';
import '@luanui/react/date-input.css';
import '@luanui/react/picker.css';
import '@luanui/react/calendar.css';

export function BirthDate({ value, onSave }) {
  return (
    <DateInput
      value={value}
      picker={calendar()}
      addons={[clearButton()]}
      onValueChange={({ value }) => onSave(value)}
    />
  );
}
```

### Vue

```vue
<script setup>
import { ref } from 'vue';
import { DateInput, calendar } from '@luanui/vue';

const date = ref(null);
const picker = calendar();
</script>

<template>
  <DateInput v-model="date" :picker="picker" />
</template>
```

### Svelte

```svelte
<script>
  import { DateInput, calendar } from '@luanui/svelte';

  const picker = calendar();
  let value = $state(null);
</script>

<DateInput {value} {picker} onValueChange={(change) => (value = change.value)} />
```

### Angular

Add `DateInputForms` to use `ngModel`, `formControl` or `formControlName`.

```ts
import { Component } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { DateInput, DateInputForms, calendar } from '@luanui/angular';

@Component({
  selector: 'app-birth-date',
  imports: [DateInput, DateInputForms, ReactiveFormsModule],
  template: '<lu-date-input [formControl]="date" [picker]="picker" />',
})
export class BirthDate {
  date = new FormControl<string | null>(null);
  picker = calendar();
}
```

A control with a refused date is invalid, with the error `{ date: reason }`.

### Web Components

```html
<lu-date-input format="dd/MM/yyyy"></lu-date-input>

<script type="module">
  import { calendar } from '@luanui/webcomponent';

  const input = document.querySelector('lu-date-input');
  input.picker = calendar();
  input.onValueChange = ({ value }) => console.log(value);
</script>
```

Text options can be HTML attributes. Functions, lists and objects are set as properties.

## Options

| Option | Default | Meaning |
|--------|---------|---------|
| `value` | `null` | The date, as `yyyy-MM-dd` unless `valueFormat` says otherwise |
| `valueFormat` | ISO text | How `value` is read |
| `outputFormat` | ISO text | How the date is delivered |
| `valueZone`, `outputZone` | `'UTC'` | Zone of formats that carry a time |
| `format` | Of the region | Typing pattern, such as `dd/MM/yyyy` |
| `displayFormat` | The typing pattern | How the date reads while the field is not focused |
| `locale` | Of the browser | Region of the dates and language of the texts |
| `placeholder` | The typing pattern | Example shown while empty |
| `min`, `max` | None | Limits, as `yyyy-MM-dd` |
| `unavailableWeekdays` | None | Days of the week to refuse. `0` is Sunday |
| `isUnavailable` | None | Function that receives `yyyy-MM-dd` and refuses the date |
| `resolveYear` | None | Chooses the century. Required by `yy`, see below |
| `picker` | None | `calendar()`, `wheels()`, `byDevice()` or your own |
| `addons` | None | Extras, such as `clearButton()` |
| `size` | `'medium'` | `'small'`, `'medium'` or `'large'` |
| `disabled`, `readOnly`, `required`, `invalid` | `false` | State of the field |
| `autoFocus` | `false` | Takes the focus when it appears |
| `fieldRef` | None | Receives the field, to focus it from the application |
| `name` | None | Name of the value sent by a form |
| `inputId`, `describedBy` | None | Connect a label and a help or error text |
| `messages` | Built in | Replaces the validation messages |
| `rootClass`, `rootStyle` | None | Classes and styles of the whole component |
| `fieldClass`, `fieldStyle` | None | Classes and styles of the field |
| `addons` | None | Extras, such as `clearButton()`. Any other part is styled with [`partStyles()`](#one-input-part-by-part) |

With `yy`, the pickers only offer the hundred years that `resolveYear` gives. A date pasted or given back by a form
reset may be of another century than the one `resolveYear` gives for its two digits. Its year is then left out, and the date is `incomplete`: it never becomes another one.

## Events

| Event | When | Content |
|-------|------|---------|
| `onValueChange` | Each change made by the person | `{ value, reason, text }` |
| `onChange` | The person finished: left, pressed Enter or chose in a picker | `{ value, reason, text }` |
| `onFocus`, `onBlur` | Focus entered or left. Using the picker is not leaving | The browser event |
| `onOpen`, `onClose` | The picker opened or closed | Nothing |
| `onError` | A function of the application failed | The error |

A value set by the application sends no event.

While `reason` is present, `value` is `null`. The reasons are `incomplete`, `impossible`, `before-min`,
`after-max`, `unavailable`, `unreadable` and `failed`. The typed text is never corrected or erased.

If `isUnavailable` throws, `onError` is told and the reason is `failed`. A picker shows that day as unavailable.

A function written in the markup is a new one at each update. A failure already told is not told again until the
value changes.

## Formats and time zones

A date has no time and no zone, so by default it goes in and out as `yyyy-MM-dd` and is the same day everywhere.
**Keep it that way when the server can store a date**, such as `DateOnly` or a `date` column.

When the server stores a moment, choose its format. The moment delivered is the first one of that day in
`outputZone`, and a moment received gives the day it was in `valueZone`.

| Server stores | Settings |
|---------------|----------|
| A date | None |
| UTC, and the day is read back in UTC | `valueFormat` and `outputFormat` only |
| UTC, and the day is the one of the device | Add `valueZone="local"` and `outputZone="local"` |
| UTC, and the day is the one of a store | Add `valueZone="America/Sao_Paulo"` and the same `outputZone` |

```jsx
<DateInput
  value={order.createdAt} // "2026-12-24T03:00:00Z"
  valueFormat={aspNetDateTime}
  outputFormat={aspNetDateTime}
  valueZone="America/Sao_Paulo"
  outputZone="America/Sao_Paulo"
/>
```

A text with an offset, such as `Z` or `-03:00`, is read with that offset.

| Format | For 24 December 2026 in UTC |
|--------|-----------------------------|
| `isoDate`, `aspNetDateOnly` | `"2026-12-24"` |
| `jsDate` | A `Date` |
| `timestamp`, `timestampSeconds` | `1798070400000`, `1798070400` |
| `aspNetDateTime` | `"2026-12-24T00:00:00Z"` |
| `aspNetDateTimeOffset` | `"2026-12-24T00:00:00+00:00"` |
| `aspNetJson` | `"/Date(1798070400000)/"` |
| `dotNetTicks` | Ticks, as text |
| `dateParts` | `{ year, month, day }` |
| `patternText('dd/MM/yyyy')` | `"24/12/2026"` |

A format of your own is an object with `read(value, zone)`, which gives `{ year, month, day }` or `null`, and
`write({ year, month, day }, zone)`.

Both also receive the settings in use, as a last argument: `{ format, locale, displayZone }`, where `format` is the typing
format and `displayZone` comes with a time. When a value goes out, it has the `parts` of the value too, and the `moment`
in milliseconds when there is one. Display functions receive the same, as their third argument.

`displayFormat` takes `displayStyle('long')`, `displayPattern("d 'de' MMMM 'de' yyyy")` or a function
`(date, locale, settings) => string`.

## Pickers and extras

Only what is imported reaches the application.

| Code | Result |
|------|--------|
| `calendar()` | Calendar next to the field |
| `wheels()` | Wheels, as on phones |
| `byDevice(wheels(), calendar())` | Wheels on phones, calendar elsewhere and on a server |
| `clearButton()` | A button that empties the field |
| `arrowKeys()` | Up and down change the day, month or year under the cursor |

| `calendar` option | Meaning |
|-------------------|---------|
| `months` | How many months are shown |
| `firstDay` | First day of the week. `0` is Sunday. Follows the region |
| `closeOnSelect` | `false` keeps it open after a choice |
| `renderDay` | Extra content of each day, such as free slots |
| `renderHeader` | Takes the place of the arrows and the lists of month and year |
| `renderFooter` | Takes the place of the Today button, such as `dayShortcuts([0, 7, 15])` |

An empty field opens on the month of today, or of `min` or `max` when today is outside them.

`calendar` and `wheels` also take `typing: false`, to only choose, `zone`, in which today is calculated, and
`texts`. The names of the months and of the days of the week follow the region, and `texts` replaces them:

```js
calendar({ texts: { months: ['Jan', 'Feb', ...], weekdays: ['Sun', 'Mon', ...] } }); // 12 from January, 7 from Sunday
```

`renderHeader` and `renderFooter` receive `{ value, shown, locale, check, select, show, close }`, where `shown` is a date
of the first month on screen. A header of your own must name that month, and `show(date)` moves to another.

A picker of your own is an object with a `type` and `attach({ container, field, select })`, which returns
`update(state, config)` and `destroy()`.

## Languages

English, Portuguese and Spanish are built in. The input follows the language of the browser, `locale` chooses
another, and English is used when there is no translation. `messages`, `texts` of a picker and `label` of
`clearButton` replace each text.

## Styles

The theme is a set of CSS variables, described in the
[contract](../specs/001-date-time-inputs/contracts/date-input.md). It follows the light or dark setting of the
system, and `data-lu-theme="dark"` or `"light"` on any element chooses one.

```css
:root {
  --lu-color-primary: #0a7d5a;
}
.lu-date-input {
  --lu-date-input-background: #f4f4f8;
}
```

The library keeps its rules in `@layer luanui`, so a plain class of the application wins. Without
`date-input.css` the input keeps working, with no appearance of its own.

## One input, part by part

`partStyles()` gives classes and styles to any visible part of one input, by the name of its class. Parts drawn later, such
as the days of the calendar, receive them too. The component and its field have `rootClass`, `rootStyle`, `fieldClass` and
`fieldStyle`.

```jsx
import { DateInput, partStyles } from '@luanui/react';

<DateInput
  addons={[
    partStyles({
      'lu-date-input__button': { class: 'round' },
      'lu-calendar__day': { style: { borderRadius: 0 } },
    }),
  ]}
/>;
```

## Keyboard

| Key | Action |
|-----|--------|
| Digits | Typed, with the separators added |
| Enter | Finishes the change |
| Alt + Down | Opens the picker |
| Arrows | Move by day and by week in the calendar |
| Home, End | First and last day of the week |
| Page Up, Page Down | Previous and next month. With Shift, the year |
| Esc | Closes the picker |

In the wheels, Up and Down turn one value, and Page Up and Page Down turn five.

## Not checked yet

- Typing and wheels on a real Android or iPhone.
- Use with a screen reader.
## Framework versions

For the browsers, see [Browser support](../README.md#browser-support).

| Framework | Supported | Tested with |
|-----------|-----------|-------------|
| React | 18 and later | 18.3 and 19.3 |
| Angular | 21 and later | 21.2 and 22.3 |
| Vue | 3.5 and later | 3.5. Vue 2 is not supported |
| Svelte | 5 | 5.63. Svelte 4 was not tested |
