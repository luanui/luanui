# Number Input

An exact decimal number, such as a weight, a dose or a price, written in the way of the region.

> The packages are not on npm yet. The imports below show how they will be used.

## Use

```jsx
import { NumberInput } from '@luanui/react';
import '@luanui/react/theme.css';
import '@luanui/react/date-input.css';
import '@luanui/react/number-input.css';

export function Price({ value, onSave }) {
  return (
    <NumberInput
      value={value} // '1234.56'
      currency="BRL"
      locale="pt-BR" // shows 1.234,56
      onChange={({ value }) => onSave(value)} // '1234.56'
    />
  );
}
```

`NumberInputForms` gives `ngModel` and reactive forms in Angular, and `<lu-number-input>` is the Web Component. A form
sends the decimal text, such as `1234.56`, even with `deliver="number"`.

A `value` that is the same number as the content, such as `72` while the field shows `72,0`, does not rewrite it.

## One example per framework

Every framework needs the three stylesheets above, from its own package.

### React

The example in [Use](#use).

### Vue

```vue
<script setup>
import { ref } from 'vue';
import { NumberInput } from '@luanui/vue';

const price = ref(null); // '1234.56'
</script>

<template>
  <NumberInput v-model="price" currency="BRL" locale="pt-BR" />
</template>
```

### Svelte

```svelte
<script>
  import { NumberInput } from '@luanui/svelte';

  let value = $state(null);
</script>

<NumberInput
  {value}
  currency="BRL"
  locale="pt-BR"
  onValueChange={(change) => (value = change.value)}
/>
```

### Angular

Add `NumberInputForms` to use `ngModel`, `formControl` or `formControlName`.

```ts
import { Component } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { NumberInput, NumberInputForms } from '@luanui/angular';

@Component({
  selector: 'app-price',
  imports: [NumberInput, NumberInputForms, ReactiveFormsModule],
  template: '<lu-number-input [formControl]="price" currency="BRL" locale="pt-BR" />',
})
export class Price {
  price = new FormControl<string | number | null>(null);
}
```

A control with a refused number is invalid, with the error `{ number: reason }`.

### Web Components

```html
<lu-number-input name="price" currency="BRL" locale="pt-BR"></lu-number-input>

<script type="module">
  import '@luanui/webcomponent';

  const input = document.querySelector('lu-number-input');
  input.onChange = ({ value }) => console.log(value);
</script>
```

## Options

| Option | Default | Meaning |
|--------|---------|---------|
| `value` | None | Decimal text with a dot, or a number |
| `deliver` | `text` | `number` delivers a number, which cannot hold every decimal exactly |
| `decimals` | Those of the currency, or any | Places accepted. Nothing is rounded |
| `negative` | `false` | Accepts a minus sign |
| `min`, `max` | None | Limits |
| `unit` | None | Shown beside the field, such as `kg` |
| `currency` | None | A code such as `BRL`, shown beside the field |
| `thousands` | On for a currency | Writes the separators of thousands when the field is left |
| `step` | None | With it, the up and down arrows add and subtract |
| `fromSmallest` | `false` | Digits enter from the smallest place, as in a payment terminal |
| `messages` | Built in | Replaces the error messages |

`name`, `inputId`, `placeholder`, `describedBy`, `locale`, `size`, `disabled`, `readOnly`, `required`, `invalid`,
`autoFocus`, `fieldRef`, `rootClass`, `rootStyle`, `fieldClass`, `fieldStyle` and `addons` with `clearButton()` work as
in the [Date Input](date-input.md).

## Events

`onValueChange` on each change and `onChange` when the person has finished, both with `{ value, reason, text }`.
`value` is `null` while the content is empty or not valid, and `reason` says why: `incomplete`, `ambiguous`,
`unreadable`, `too-precise`, `below-min` or `above-max`. `onFocus`, `onBlur` and `onError`.

## Typing

A dot or a comma typed in a field with decimal places is its decimal separator, never a separator of thousands: in
`pt-BR`, typing `1.500` in a price gives `1,50`, and the last zero is not accepted.

In a whole number, such as with `decimals={0}`, the decimal separator of the region stays in the field and no digit
follows it, so `72,5` in `pt-BR` gives `72`, not `725`. The other separator is ignored.

With `fromSmallest`, a saved number with more decimal places than the field writes is replaced by what is typed next,
or erased. Its digits are never moved to another place.

## Pasted numbers

`1.234,56` and `1,234.56` are read whatever the region. A text with two readings, such as `1.234` in a field that does
not write thousands, is reported as `ambiguous` and left as it is.

A space or an apostrophe is accepted only before a group of three digits: `72 5` is `unreadable`, not `725`. So is a
negative zero. With `fromSmallest`, a pasted number is read as written: `1500` is `1.500,00`, not `15,00`.

## Styles

Those of the Date Input, `--lu-date-input-*`. The unit has the class `lu-number-input__unit`.

## Not checked yet

- Use on a real phone, with its numeric keyboard, and with a screen reader.
