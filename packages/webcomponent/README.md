# @luanui/webcomponent

LuanUI components for any page, as Web Components. A component exists only when it adds what the native element lacks: date and
time inputs, lookup and tags, masked and exact numbers, attachments, signatures, a schedule, a data table and toasts.

```sh
npm install @luanui/webcomponent
```

Import the theme and the styles of each component you use, and `picker.css` with `calendar.css` or `wheels.css` when
a picker is used.

```html
<lu-date-input format="dd/MM/yyyy"></lu-date-input>

<script type="module">
  import { calendar } from '@luanui/webcomponent';
  import '@luanui/webcomponent/theme.css';
  import '@luanui/webcomponent/date-input.css';
  import '@luanui/webcomponent/picker.css';
  import '@luanui/webcomponent/calendar.css';

  const input = document.querySelector('lu-date-input');
  input.picker = calendar();
  input.onValueChange = ({ value }) => console.log(value);
</script>
```

The elements register themselves when the package is imported. On a server, importing it does nothing.

## Documentation

Options, events, styles and keyboard use of every component: <https://github.com/luanui/luanui#components>

## License

MIT
