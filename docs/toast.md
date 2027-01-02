# Toast

Short messages over the screen, such as "Changes saved", shown from anywhere in the application.

## Use

```js
import { toast } from '@luanui/react';
import '@luanui/react/theme.css';
import '@luanui/react/toaster.css';

toast.success('Changes saved');
toast.error('Not saved', { title: 'Project' });
toast({ text: 'Item removed', action: { label: 'Undo', run: restore } });

const sending = toast({ text: 'Sending', duration: 0 });
await send();
sending.update({ text: 'Sent', kind: 'success', duration: 5000 });
```

Nothing has to be placed on the page. A `<Toaster>` (`<lu-toaster>`) sets the position, the limit, the time and the
content of the messages:

```jsx
<Toaster position="top" limit={5} />
```

## One example per framework

Every framework needs the two stylesheets above, from its own package. `toast()` is the same in all of them. The
examples place a Toaster to draw the messages with the application's own content.

### React

The calls in [Use](#use), and:

```jsx
import { Toaster } from '@luanui/react';

<Toaster position="top" renderMessage={(message) => <b>{message.text}</b>} />;
```

### Vue

```vue
<script setup>
import { Toaster, toast } from '@luanui/vue';
</script>

<template>
  <button type="button" @click="toast.success('Changes saved')">Save</button>

  <Toaster position="top">
    <template #message="{ record }">
      <b>{{ record.text }}</b>
    </template>
  </Toaster>
</template>
```

### Svelte

```svelte
<script>
  import { Toaster, toast } from '@luanui/svelte';
</script>

{#snippet message(shown)}
  <b>{shown.text}</b>
{/snippet}

<button type="button" onclick={() => toast.success('Changes saved')}>Save</button>

<Toaster position="top" {message} />
```

### Angular

```ts
import { Component } from '@angular/core';
import { ToastMessageTemplate, Toaster, toast } from '@luanui/angular';

@Component({
  selector: 'app-root',
  imports: [Toaster, ToastMessageTemplate],
  template: `<button type="button" (click)="save()">Save</button>
    <lu-toaster position="top">
      <ng-template luMessage let-message><b>{{ message.text }}</b></ng-template>
    </lu-toaster>`,
})
export class App {
  save() {
    toast.success('Changes saved');
  }
}
```

### Web Components

```html
<button type="button">Save</button>
<lu-toaster position="top"></lu-toaster>

<script type="module">
  import { toast } from '@luanui/webcomponent';

  document.querySelector('lu-toaster').renderMessage = (message) => {
    const content = document.createElement('b');
    content.textContent = message.text;
    return content;
  };
  document.querySelector('button').onclick = () => toast.success('Changes saved');
</script>
```

## Messages

`toast(text | options)`, `toast.success`, `toast.info`, `toast.warning` and `toast.error` return `{ update, close }`.
The options are `text`, `title`, `kind`, `duration` in milliseconds (`0` keeps it), `action` and `data` for your
template. On a server, nothing is kept.

A message with an `action` stays until it is closed, as an error does, unless it has its own `duration`.

Calls for the same message share it (see [Behavior](#behavior)). It is closed when every one of them has called its
`close()`; calling it twice counts once, and a handle that was closed no longer updates the message. `update` from any
of the others changes the one message. The close button and Escape close it at once.

## Options of the Toaster

| Option | Default | Meaning |
|--------|---------|---------|
| `position` | `bottom-end` | `top`, `top-start`, `top-end`, `bottom`, `bottom-start` or `bottom-end` |
| `limit` | 3 | Messages shown at the same time. The others wait |
| `duration` | 5000 | Time of the messages without their own. Errors and messages with an action stay until closed |
| `renderMessage` | Title and text | Content of each message |
| `locale`, `texts` | The language of the browser | Names of the kinds and of the close button |
| `rootClass` | None | Class of the region of the messages |

## Templates

| React and Web Components | Vue slot | Angular | Svelte snippet |
|--------------------------|----------|---------|----------------|
| `renderMessage(message)` | `#message="{ record }"` | `ng-template luMessage` | `message(message)` |

In Angular, import `ToastMessageTemplate`.

## Behavior

- Messages are announced without taking the focus, and errors at once, even while they wait their turn.
- Screen readers hear the title and the text. Without them, they hear what the template draws. With an action, they
  also hear its label.
- A message whose `renderMessage` throws shows its title and text, and the error is reported to the page.
- When a message with the focus leaves, the focus goes to the close button of the next one, or back to where it was.
- The time stops while the pointer or the focus is on a message. Clicking a message does not take the focus.
- The same message again is shown once, with how many times it happened. A message with another `data` or another
  `action` (its `label` or its `run` function) is shown apart.
- With a modal window open, the messages are shown inside it. For one in an open shadow root, load `theme.css` and
  `toaster.css` in that root too.

## Styles

`toaster.css` uses `--lu-toast-background`, `--lu-toast-text-color`, `--lu-toast-success-color`,
`--lu-toast-warning-color`, `--lu-toast-error-color`, `--lu-toast-radius`, `--lu-toast-font` and `--lu-toast-width`.

## Not checked yet

- Use with a screen reader and on a real phone.
