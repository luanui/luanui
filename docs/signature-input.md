# Signature Input

A signature drawn with a finger, a pen or a mouse, such as on a contract or a delivery receipt on a tablet.

## Use

```jsx
import { SignatureInput } from '@luanui/react';
import '@luanui/react/theme.css';
import '@luanui/react/signature-input.css';

export function Contract({ onSign }) {
  return (
    <>
      <label htmlFor="contract">Your signature</label>
      <SignatureInput
        inputId="contract"
        name="signature"
        required
        allowTyping
        onChange={({ value }) => onSign(value)} // { image: 'data:image/png;base64,…', method: 'drawn' }
      />
    </>
  );
}
```

`SignatureInputForms` gives `ngModel` and reactive forms in Angular, and `<lu-signature-input>` is the Web Component.

## One example per framework

Every framework needs the two stylesheets above, from its own package. Each example has a label, connected by
`inputId`.

### React

The example in [Use](#use).

### Vue

```vue
<script setup>
import { ref } from 'vue';
import { SignatureInput } from '@luanui/vue';

const signature = ref(null);
</script>

<template>
  <label for="contract">Your signature</label>
  <SignatureInput v-model="signature" input-id="contract" required allow-typing />
</template>
```

### Svelte

```svelte
<script>
  import { SignatureInput } from '@luanui/svelte';

  let value = $state.raw(null);
</script>

<label for="contract">Your signature</label>
<SignatureInput
  {value}
  inputId="contract"
  required
  allowTyping
  onValueChange={(change) => (value = change.value)}
/>
```

### Angular

Add `SignatureInputForms` to use `ngModel`, `formControl` or `formControlName`.

```ts
import { Component } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { SignatureInput, SignatureInputForms, type SignatureValue } from '@luanui/angular';

@Component({
  selector: 'app-contract',
  imports: [SignatureInput, SignatureInputForms, ReactiveFormsModule],
  template: `<label for="contract">Your signature</label>
    <lu-signature-input
      inputId="contract"
      [required]="true"
      [allowTyping]="true"
      [formControl]="signature"
    />`,
})
export class Contract {
  signature = new FormControl<SignatureValue | string | null>(null);
}
```

A control without a required signature is invalid, with the error `{ signature: 'required' }`.

### Web Components

In a plain form, without script for the value:

```html
<form method="post" action="/contract" enctype="multipart/form-data">
  <label for="contract">Your signature</label>
  <lu-signature-input input-id="contract" name="signature"></lu-signature-input>
  <button>Send</button>
</form>

<script type="module">
  import '@luanui/webcomponent';

  const input = document.querySelector('lu-signature-input');
  input.required = true;
  input.allowTyping = true;
</script>
```

## Value

`{ image, method, name?, lines? }`, or `null` while there is no signature.

| Field | Meaning |
|-------|---------|
| `image` | A PNG data address of 1200 by 480 pixels, with a transparent background |
| `method` | `drawn` or `typed` |
| `name` | The typed name, when `method` is `typed` |
| `lines` | With `lines`: each line is a list of `[x, y]` points, in a space of 600 by 240 |

A dot or a very short line is not a signature: the value stays `null`, and a required input is reported as missing.
Movements of up to 8 units, such as those of a finger that rests, do not add to the length.

While a line is drawn, another finger or the palm is ignored and the buttons do nothing. A pen takes the place of a
finger that was already down, which may be the palm.

A saved signature is given back as `value`, as the same object or as the address of its image. It is shown as it is and
is not drawn over: **Clear** removes it, and then a new one can be made. A form reset brings it back when it is the value the component started with. One given later, such as by a request that had not answered yet, is cleared by the reset, as in the other components. With Angular forms, the reset leaves what the form gives.

Give `null` to empty the input: `undefined` changes nothing. An image delivered by the component and given back after a
newer one is ignored, so a slow application does not undo what was drawn. This holds for ten seconds after the last
change; later it is shown, and only a late empty value is still ignored while the person is in the component, so that
nothing drawn is erased. Use one component for each record, such as with
a `key` in React, so that a signature never passes from one person to another.

The image is a long text: often tens of thousands of characters, and more than 150,000 for a busy drawing.

The image is personal data. The component never sends or keeps it, and your application must protect it.

## In a form

A new signature is sent with `name` as the file `signature.png`, so the form needs
`enctype="multipart/form-data"`. Without a signature, an empty file is sent, as by any file input. Also sent:

| Name | When |
|------|------|
| `<name>-saved` | The signature is a saved one given by its address (or a damaged one), and was not replaced |
| `<name>-typed` | The signature was typed: it has the typed name |

## Options

| Option | Default | Meaning |
|--------|---------|---------|
| `value` | None | A saved signature: the value delivered before, or the address of its image |
| `allowTyping` | `false` | The person may type their name instead of drawing |
| `lines` | `false` | Also delivers the lines |
| `minLength` | `60` | Length the lines need to be a signature, in the units of the lines |
| `texts` | Built in | Replaces the texts, in English, Portuguese and Spanish |
| `name` | None | Name in a form |
| `inputId` | None | Id of the field, for its label |

`describedBy`, `locale`, `size`, `disabled`, `readOnly`, `required`, `invalid`, `rootClass` and `rootStyle` work as in
the [Date Input](date-input.md).

The label of `inputId` names the component. It belongs to a hidden file input, which takes the image to the form and is
where the browser points when the signature is missing. Screen readers are not offered that input: the focus goes to the
drawing area, which says whether it is signed, after a line, a button or a click on the label.

## Events

| Event | When |
|-------|------|
| `onValueChange` | A line ended, a line was removed, the area was cleared or the name changed, and the value is another |
| `onChange` | The person has finished: left the component, or pressed Enter in the name |
| `onFocus`, `onBlur` | Entered or left the component |
| `onError` | The image of a saved signature could not be loaded |

`onValueChange` and `onChange` receive `{ value, reason }`. `reason` is `required` when a required signature is missing.

## Keyboard

Drawing needs a pointer. Offer `allowTyping` to people who cannot draw.

| Key | Action |
|-----|--------|
| Tab | Moves to the name field and the buttons |
| Enter, Space | Presses the button |
| Enter in the name | Finishes the value, and submits the form as in any text field |

## Styles

The area is white in both themes, like paper, because the ink goes with the image to documents.

| Variable | Changes |
|----------|---------|
| `--lu-signature-ink` | Color of the line, on the screen and in the image |
| `--lu-signature-line-width` | Width of the line, a number in the units of the lines. `3` by default |
| `--lu-signature-typed-font` | Font family of a typed name |
| `--lu-signature-background` | The area. Changed later, it shows when the signature is next drawn |
| `--lu-signature-width` | Largest width. The height follows it |
| `--lu-signature-border-color`, `--lu-signature-radius` | Borders |
| `--lu-signature-text-color`, `--lu-signature-font` | Buttons and name field |
| `--lu-signature-focus-color`, `--lu-signature-invalid-color` | Focus and error |

Parts: `lu-signature-input__pad`, `__canvas`, `__saved`, `__name`, `__actions`, `__undo`, `__clear` and `__toggle`.

## Not checked yet

- Use on a real phone or tablet with a pen, a resting palm or a screen reader. A finger was tried on one phone.
- Windows high contrast on a real device.
