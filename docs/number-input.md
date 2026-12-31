# Number Input

An exact decimal number, such as a price, a quantity or a weight, written in the way of the region.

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

A `value` that is the same number as the content, such as `72` while the field shows `72,0`, does not rewrite it. Zeros
beyond the places allowed are left out: a saved `72.50` with `decimals={1}` is `72.5`.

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

## What is written is never dropped

Whatever is typed or pasted is either read in the only way it can be, or kept as written and reported, with no value.

- Spaces around the number, and the unit or currency of the field before or after it, change nothing: `R$ 1500` and
  `80 kg` are read.
- A space or an apostrophe separates thousands only before a group of three digits, after at most three: `1 500` is
  `1500`, and `72 5` is `unreadable`, not `725`.
- Anything else is `unreadable`: `120/80`, `1e5`, `1m80`, a minus after the digits, or any minus where `negative` is off.

## Typing

A numeric keypad may give a dot or a comma, so either one is taken as the decimal separator of the region: in `pt-BR`,
`36.8` is shown as `36,8`. When the one that is not of the region may mean something else, such as a separator of
thousands, the field keeps what was typed, reports `ambiguous` and delivers no value. That is when it:

- is followed by exactly three digits, after one to three digits that do not start with zero: `1.500`, even where three
  places are allowed;
- is followed by more digits than the places allowed: `36.85` with one place, `72.5` in a whole number;
- comes with another separator: `1.500,00`, `1.234.567`.

In `en-US` the comma is the one that is not of the region, so `1,500` is ambiguous.

While the text is refused, typing and erasing change the text where it is, and the error leaves once the text has a single
reading: erasing the last zero of `1.500` gives `1,50`. As this is judged at each key, `onValueChange` delivers `1.50`
before that zero arrives. A number with three places, such as `1.250` kg, is typed with the separator of the region.

What an undo or a redo brings back is judged as typed, so `1.500` stays ambiguous.

The separator of the region is never in doubt: a digit beyond the places allowed is not accepted. In a whole number,
such as with `decimals={0}`, it stays in the field and no digit follows it, so `72,5` in `pt-BR` gives `72`, not `725`.

## From the smallest place

With `fromSmallest`, digits enter from the smallest place: `3`, `6`, `8` give `3,68`. A separator typed among the digits,
or anything pasted into a part of the number, changes that: the text is shown as written, such as `36,8`, and counts only
when it has one reading with every decimal place written, as `12,34`, `36.80` or `1.234,56` do. `36,8` and `1.500` are `ambiguous`. Once the
separator is erased, or the field is left with a number that counts, digits enter from the smallest place again.

A minus typed changes the sign, as in a calculator, even between digits. A text that arrives whole, pasted, dropped or
brought back by undo, is not read so: `120-80` is `unreadable`.

A saved number with more decimal places than the field writes is replaced by what is typed next, or erased. Its digits
are never moved to another place.

## Pasted numbers

A number pasted over all the content is read as a whole. `1.234,56` and `1,234.56` are read whatever the region. A text with two readings, such as `1.234` in a field that does
not write thousands, is reported as `ambiguous` and left as it is. A negative zero is `unreadable`. With `fromSmallest`,
the number is read as written: `1500` is `1.500,00`, not `15,00`.

Nothing is added to a pasted or saved text that could not be read, as that could make another number of it: it is erased,
or typed or pasted over whole. What is pasted into a number is judged as if typed: `500` after `1.` is `1.500`, which is
`ambiguous`, not `1,5`.

## Styles

Those of the Date Input, `--lu-date-input-*`. The unit has the class `lu-number-input__unit`.

## Not checked yet

- Use on a real phone, with its numeric keyboard, and with a screen reader.
