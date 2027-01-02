# Attachment Input

One or more files: chosen, dropped, pasted or photographed, checked and sent.

## Use

```jsx
import { AttachmentInput, photo } from '@luanui/react';
import '@luanui/react/theme.css';
import '@luanui/react/attachment-input.css';

export function Documents({ saved }) {
  return (
    <AttachmentInput
      value={saved} // [{ id: 7, name: 'old.pdf', url: '/files/7' }]
      multiple
      accept="image/*,.pdf"
      maxSize={5_000_000}
      upload={async (file, { progress, signal }) => {
        const data = new FormData();
        data.append('file', file);
        const answer = await fetch('/files', { method: 'POST', body: data, signal });
        return answer.json(); // { id: 8 }
      }}
      photo={photo({ camera: true, removeLocation: true, maxSide: 2000 })}
    />
  );
}
```

`AttachmentInputForms` gives `ngModel` and reactive forms in Angular, and `<lu-attachment-input>` is the Web Component.

## One example per framework

Every framework needs the two stylesheets above, from its own package. The examples send each file with `upload` and
draw each one with the application's own content.

### React

The example in [Use](#use), with `renderItem` for the content:

```jsx
<AttachmentInput renderItem={(file, { status }) => `${file.name} (${status})`} />
```

### Vue

```vue
<script setup>
import { ref } from 'vue';
import { AttachmentInput } from '@luanui/vue';

const files = ref([{ id: 7, name: 'old.pdf', url: '/files/7' }]);

async function upload(file, { signal }) {
  const data = new FormData();
  data.append('file', file);
  const answer = await fetch('/files', { method: 'POST', body: data, signal });
  return answer.json(); // { id: 8 }
}
</script>

<template>
  <AttachmentInput v-model="files" multiple :upload="upload">
    <template #item="{ record, status }">{{ record.name }} ({{ status }})</template>
  </AttachmentInput>
</template>
```

As `value` is `null` while a file is being sent or has failed, so is `files`. The list on screen is kept.

### Svelte

```svelte
<script>
  import { AttachmentInput } from '@luanui/svelte';

  const saved = [{ id: 7, name: 'old.pdf', url: '/files/7' }];

  async function upload(file, { signal }) {
    const data = new FormData();
    data.append('file', file);
    const answer = await fetch('/files', { method: 'POST', body: data, signal });
    return answer.json(); // { id: 8 }
  }
</script>

{#snippet item(file, { status })}
  {file.name} ({status})
{/snippet}

<AttachmentInput value={saved} multiple {upload} {item} />
```

### Angular

```ts
import { Component } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import {
  type Attachment,
  AttachmentInput,
  AttachmentInputForms,
  AttachmentItem,
  type SavedFile,
  type UploadControl,
} from '@luanui/angular';

@Component({
  selector: 'app-documents',
  imports: [AttachmentInput, AttachmentInputForms, AttachmentItem, ReactiveFormsModule],
  template: `<lu-attachment-input [formControl]="files" [multiple]="true" [upload]="upload">
    <ng-template luItem let-file let-status="status">{{ file.name }} ({{ status }})</ng-template>
  </lu-attachment-input>`,
})
export class Documents {
  files = new FormControl<(SavedFile | Attachment)[] | null>([
    { id: 7, name: 'old.pdf', url: '/files/7' },
  ]);

  upload = async (file: File, { signal }: UploadControl) => {
    const data = new FormData();
    data.append('file', file);
    const answer = await fetch('/files', { method: 'POST', body: data, signal });
    return answer.json(); // { id: 8 }
  };
}
```

A control that is not ready to be sent is invalid, with the error `{ attachment: reason }`.

### Web Components

```html
<lu-attachment-input></lu-attachment-input>

<script type="module">
  import '@luanui/webcomponent';

  const input = document.querySelector('lu-attachment-input');
  input.multiple = true;
  input.value = [{ id: 7, name: 'old.pdf', url: '/files/7' }];
  input.upload = async (file, { signal }) => {
    const data = new FormData();
    data.append('file', file);
    const answer = await fetch('/files', { method: 'POST', body: data, signal });
    return answer.json(); // { id: 8 }
  };
  input.renderItem = (file, { status }) => `${file.name} (${status})`;
</script>
```

## Forms

Without `upload`, the new files go with the form under `name`, as with a native file input. With `upload`, the form
sends the identifier each call returned (its `id`, or the answer itself when it is a text or a number). The saved files
that were kept are sent as `name-saved` without `upload`, and together with the others with it. While a file is being
sent or has failed, the form is not valid. A file still being looked at is not sent with the form.

## Choosing and replacing

Without `multiple`, the new file replaces the old one only after it passes every rule, `photo` and `check`; then
`beforeRemove` is asked. A refused file leaves the old one where it was. A saved file with `removable: false` is never
replaced: the new file is refused.

A `readOnly` input still sends its files with the form, and is not validated, as the native read-only fields.

`maxSize` and `maxTotalSize` are measured on what is delivered, so with `photo` an image is measured after it is
prepared.

When `value` changes to another list, files that are still on their way, failed or canceled stay in it. An empty
`value` clears them too.

## Emptying with `resetKey`

`value = null` empties the input only when it is news. While a file is being sent or has failed, the delivered `value` is
already `null`, so an application that keeps it has `null` there, and giving `null` again changes nothing: frameworks do
not even tell a component about it. To empty the input at any moment, such as after saving or when another record is
shown, change `resetKey`, with a number or a text. Keys are compared as text, so `1` and `"1"` are the same:

```jsx
<AttachmentInput resetKey={saves} upload={upload} />
```

Every file leaves, canceled and failed ones included, and uploads in progress are aborted. `onValueChange` is told when
the delivered value changes. The `value` that is there is not read again, and a list delivered before the change and
written back late does not bring its files back. Give another `value` together with the new key to show other files.
The first key, given as the component appears, empties nothing. In the Web Component, whose properties are set one at a
time, set `resetKey` (or `reset-key`) before `value`.

## Options

| Option | Default | Meaning |
|--------|---------|---------|
| `value` | None | The files already saved: `{ id, name, size, type, url, removable }` |
| `resetKey` | None | When it changes, the input is emptied |
| `multiple` | `false` | More than one file. Without it, an accepted file replaces the other |
| `accept` | Any | As in the native input |
| `maxSize`, `maxTotalSize`, `maxFiles` | None | Limits, in bytes and files |
| `upload` | None | Sends one file. `control.progress(0…1)` and `control.signal` |
| `check` | None | Looks at the content. `false` or a text refuses the file |
| `same`, `allowRepeated` | Name, size and date | What is a repeated file, and whether it is accepted |
| `beforeRemove` | None | Returns `false` to keep the file |
| `photo` | None | `photo({ camera, removeLocation, maxSide })` |
| `renderItem`, `renderList` | Built in | Content of each file, or the whole list |
| `texts`, `locale` | The language of the browser | English, Portuguese and Spanish are built in |

`name`, `inputId`, `describedBy`, `size`, `disabled`, `readOnly`, `required`, `invalid`, `autoFocus`, `fieldRef`,
`rootClass` and `rootStyle` work as in the [Date Input](date-input.md).

## Events

| Event | When |
|-------|------|
| `onValueChange`, `onChange` | The list changed: `{ value, files, reason }`. `value` is `null` while `reason` is `required`, `sending` or `failed` |
| `onRefuse` | A file was not taken: `{ name, file, reason, message }` |
| `onFocus`, `onBlur` | Entered or left the component |
| `onError` | A function of yours failed |

## Templates

| React and Web Components | Vue slot | Angular | Svelte snippet |
|--------------------------|----------|---------|----------------|
| `renderItem(file, { status })` | `#item="{ record, status }"` | `ng-template luItem` | `item(file, { status })` |

`status` is `waiting`, `sending`, `ready`, `failed` or `canceled`. In Angular, import `AttachmentItem`. The buttons of
each file are kept beside your content.

## Photographs

- `camera` opens the camera on phones, and adds a button to choose a file that is already there.
- `removeLocation` draws each image again, so it goes without the place where it was taken or other data about it. An
  image the browser cannot draw is refused. An image that arrives without a type is known by the end of its name. Videos
  and other files are delivered as they are. A GIF that is drawn again is delivered as PNG, which keeps its transparency.
- `maxSide` reduces larger images.

Only applications that import `photo` receive its code.

## Styles

`attachment-input.css` uses `--lu-attachment-background`, `--lu-attachment-border-color`, `--lu-attachment-focus-color`,
`--lu-attachment-invalid-color`, `--lu-attachment-text-color`, `--lu-attachment-radius` and `--lu-attachment-font`.

## Not checked yet

- The camera of real phones, and use with a screen reader.
- The server of your application must check the files again. A check in the browser only helps the person.
