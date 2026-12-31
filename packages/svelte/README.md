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

## Documentation

Options, events, styles and keyboard use of every component: <https://github.com/luanui/luanui#components>

## License

MIT
