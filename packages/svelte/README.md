# @luanui/svelte

LuanUI components for Svelte. A component exists only when it adds what the native element lacks: date and
time inputs, lookup and tags, masked and exact numbers, attachments, signatures, a schedule, a data table and toasts.

```sh
npm install @luanui/svelte
```

Import the theme and the styles of each component you use, and `picker.css` with `calendar.css` or `wheels.css` when
a picker is used.

```svelte
<script>
  import { DateInput, calendar } from '@luanui/svelte';
  import '@luanui/svelte/theme.css';
  import '@luanui/svelte/date-input.css';
  import '@luanui/svelte/picker.css';
  import '@luanui/svelte/calendar.css';

  const picker = calendar();
  let value = $state(null);
</script>

<DateInput {value} {picker} onValueChange={(change) => (value = change.value)} />
```

## Server rendering

A server does not know the language, region and time zone of the browser. Without `format` or `locale`, the format
shown in an empty date or time field, its value and the names of its parts appear once the component is on the page.
Give both options to have them in what the server renders. The value of a field with date and time also needs
`displayZone`, and the names of the two fields of a period appear once on the page.

## Browser support

| Chrome | Edge | Firefox | Safari | Safari on iOS | Chrome on Android |
| ------ | ---- | ------- | ------ | ------------- | ----------------- |
| 123+   | 123+ | 125+    | 26+    | 26+           | 123+              |

Tested with the Chromium, Firefox and WebKit engines: Edge and Chrome on Android use Chromium, Safari was tested
through WebKit, and phones were only emulated. Older versions are not tested and may lack colors or fail, though some
may work (Safari 18 in particular: everything passed in WebKit 18.2 except attaching files and signing, which could not
be verified).

## Documentation

Options, events, styles and keyboard use of every component: <https://github.com/luanui/luanui#components>

## License

MIT
