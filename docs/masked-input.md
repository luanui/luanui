# Masked Input

Text with a fixed shape, such as a phone number, a tax number or a plate.

> The packages are not on npm yet. The imports below show how they will be used.

## Use

```jsx
import { MaskedInput } from '@luanui/react';
import '@luanui/react/theme.css';
import '@luanui/react/date-input.css';

export function Phone({ value, onSave }) {
  return (
    <MaskedInput
      value={value} // '11987654321'
      mask={['(00) 0000-0000', '(00) 00000-0000']}
      onChange={({ value }) => onSave(value)}
    />
  );
}
```

`MaskedInputForms` gives `ngModel` and reactive forms in Angular, and `<lu-masked-input>` is the Web Component. A form
sends the delivered value.

## One example per framework

Every framework needs the two stylesheets above, from its own package.

### React

The example in [Use](#use).

### Vue

```vue
<script setup>
import { ref } from 'vue';
import { MaskedInput } from '@luanui/vue';

const phone = ref(null);
const mask = ['(00) 0000-0000', '(00) 00000-0000'];
</script>

<template>
  <MaskedInput v-model="phone" :mask="mask" />
</template>
```

### Svelte

```svelte
<script>
  import { MaskedInput } from '@luanui/svelte';

  const mask = ['(00) 0000-0000', '(00) 00000-0000'];
  let value = $state(null);
</script>

<MaskedInput {value} {mask} onValueChange={(change) => (value = change.value)} />
```

### Angular

Add `MaskedInputForms` to use `ngModel`, `formControl` or `formControlName`.

```ts
import { Component } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MaskedInput, MaskedInputForms } from '@luanui/angular';

@Component({
  selector: 'app-phone',
  imports: [MaskedInput, MaskedInputForms, ReactiveFormsModule],
  template: '<lu-masked-input [formControl]="phone" [mask]="mask" />',
})
export class Phone {
  phone = new FormControl<string | null>(null);
  mask = ['(00) 0000-0000', '(00) 00000-0000'];
}
```

A control with a refused text is invalid, with the error `{ mask: reason }`.

### Web Components

```html
<lu-masked-input name="phone"></lu-masked-input>

<script type="module">
  import '@luanui/webcomponent';

  const input = document.querySelector('lu-masked-input');
  input.mask = ['(00) 0000-0000', '(00) 00000-0000'];
  input.onChange = ({ value }) => console.log(value);
</script>
```

## Examples

The component knows no document or country: the shape and the rule are yours. The rules below are complete examples to
copy into your application. Check them against the current definition of each document, and check again on the server.

### CPF

Eleven digits, the last two calculated from the others. The number is hidden in part while the field is not focused.

```jsx
function isCpf(value) {
  // A single digit repeated passes the calculation, but is not a CPF.
  if (/^(\d)\1*$/.test(value)) return false;
  return [9, 10].every((size) => {
    let sum = 0;
    for (let at = 0; at < size; at++) sum += value[at] * (size + 1 - at);
    return ((sum * 10) % 11) % 10 === Number(value[size]);
  });
}

<MaskedInput
  mask="000.000.000-00"
  validate={(value) => isCpf(value) || 'Check the CPF.'}
  // Also works with a number that is not complete.
  displayFormat={(text) => text.replace(/^\d{1,3}/, '***').replace(/-\d*$/, '-**')}
/>;
```

### CNPJ with letters

Twelve letters or digits and two check digits. A letter counts as its character code minus 48, so `A` is 17.

```jsx
function isCnpj(value) {
  if (/^(\d)\1*$/.test(value)) return false;
  return [12, 13].every((size) => {
    let sum = 0;
    // The weights go from 2 to 9, starting at the right, and then again.
    for (let at = 0; at < size; at++) sum += (value.charCodeAt(at) - 48) * (((size - 1 - at) % 8) + 2);
    return ((sum * 10) % 11) % 10 === Number(value[size]);
  });
}

<MaskedInput
  mask="**.***.***/****-00"
  uppercase
  validate={(value) => isCnpj(value) || 'Check the CNPJ.'}
/>;
```

### Brazilian phone number

Landlines have eight digits after the area code, and mobile phones nine.

```jsx
<MaskedInput mask={['(00) 0000-0000', '(00) 00000-0000']} />
```

### Brazilian postal code (CEP)

```jsx
<MaskedInput mask="00000-000" />
```

## Shapes

`0` takes a digit, `A` a letter and `*` either. Every other character is fixed, and `\` makes the next one fixed too.
With a list, the shortest shape that holds what was typed is used, or the one `shape` chooses.

## Options

| Option | Default | Meaning |
|--------|---------|---------|
| `mask` | None | A shape, or a list of them |
| `shape` | By length | Receives what was typed and returns the position of the shape to use |
| `value` | None | The characters, with or without the fixed ones |
| `deliver` | `raw` | `masked` also delivers the fixed characters |
| `uppercase` | `false` | Writes letters in upper case |
| `validate` | None | Your own check of a complete value, such as check digits. `false` or a text refuses it |
| `displayFormat` | None | Text shown while the field is not focused. Receives the masked and the raw text, which may be incomplete |
| `messages` | Built in | Replaces the error messages |

`name`, `inputId`, `placeholder`, `describedBy`, `locale`, `size`, `disabled`, `readOnly`, `required`, `invalid`,
`autoFocus`, `fieldRef`, `rootClass`, `rootStyle`, `fieldClass`, `fieldStyle` and `addons` with `clearButton()` work as
in the [Date Input](date-input.md).

## Events

`onValueChange` on each change and `onChange` when the person has finished, both with `{ value, reason, text }`.
`value` is `null` while the content is empty or not valid, and `reason` says why: `incomplete`, `refused` (by
`validate`), `unreadable` (a saved value that no shape holds) or `failed` (`validate` threw). `onFocus`, `onBlur` and
`onError`.

## Behavior

- Typing and pasting skip what the shape does not take. Fixed characters are written by the component.
- A key that the shape does not take changes nothing, not even a selected part.
- A pasted or saved text that fits in the positions may be a number that starts like fixed digits before them: in
  `+55 (00) 00000-0000`, `55999998888` is area code 55. They are read as fixed when the text has more characters than
  the positions, or starts as the shape does, with `+55`.
- Typing, pasting and erasing in the middle move what follows. When that would lose characters, as a digit of a plate
  moving to the place of a letter, nothing changes; after an erase of one character, the cursor still moves. To change a
  character there, select it and type one over it.
- `displayFormat` also hides an incomplete or refused value, so it must accept a partial text. Only a saved value that
  no shape holds is left as it is.
- A saved value that no shape holds is shown as it is and reported, never cut by the component. Once the person edits it,
  only what the shape takes remains.
- `validate` and `displayFormat` that throw are reported to `onError` once for the same content.
- Undo of the browser does not go through the whole history, because the component rewrites the text.
- The styles are those of the Date Input, `--lu-date-input-*`.

## Not checked yet

- Use on a real phone, with the on-screen keyboard, and with a screen reader.
