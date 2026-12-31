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

An element that is moved in the page keeps what was typed, drawn and chosen. One that is taken out of the page is
released, and starts again from its options if it is put back later.

## One element at a time

Importing the package brings every element. Each one can be imported alone instead, with its own types:

```js
import '@luanui/webcomponent/masked-input';

const input = document.querySelector('lu-masked-input');
input.mask = '00-00';
```

The path is the name of the element without `lu-`. Extras such as `calendar()`, `photo()` and `toast` come only from
the main entry, which brings every element.

| Import                                  | Minified | Gzip   |
| --------------------------------------- | -------- | ------ |
| `@luanui/webcomponent`                  | 231 kB   | 62 kB  |
| `@luanui/webcomponent/masked-input`     | 14 kB    | 5 kB   |
| `@luanui/webcomponent/date-input`       | 18 kB    | 6 kB   |
| `@luanui/webcomponent/lookup`           | 28 kB    | 10 kB  |
| `@luanui/webcomponent/schedule`         | 29 kB    | 11 kB  |

JavaScript only, without styles, built with Vite.

## Documentation

Options, events, styles and keyboard use of every component: <https://github.com/luanui/luanui#components>

## License

MIT
