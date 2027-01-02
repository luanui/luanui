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

Setting `value = null` empties an element, also when it was already `null`. Unfinished text, which has no value yet, is
kept, so that writing each change back does not erase what is being typed; a form reset removes it.

A value written back late, as after saving to a server, is ignored while the person is in the element, so it does not
replace or erase what is newer. This holds for ten seconds after the last change; later, only a late empty value is
still ignored.

## Only what you use

Importing the package brings every element. Each element, and each extra, can be imported alone instead, with its own
types:

```js
import '@luanui/webcomponent/date-input';
import '@luanui/webcomponent/toaster';
import { calendar } from '@luanui/webcomponent/pickers';
import { toast } from '@luanui/webcomponent/toast';

document.querySelector('lu-date-input').picker = calendar();
toast.success('Saved');
```

The path of an element is its name without `lu-`. What is not an element is in these:

| Path         | Gives                                                                           |
| ------------ | ------------------------------------------------------------------------------- |
| `pickers`    | `calendar`, `wheels`, `timeList`, `timeSlots`, `dayShortcuts`, `byDevice`       |
| `addons`     | `clearButton`, `arrowKeys`, `partStyles`                                        |
| `formats`    | The value and display formats, such as `isoDate` and `patternText`, and `dayIn` |
| `photo`      | `photo`                                                                         |
| `toast`      | `toast`                                                                         |
| `sub-search` | `subSearch`                                                                     |

They are the same ones the package itself gives, so both ways can be mixed, and a `toast` asked through either shows in
the Toaster of the page.

| Import                                                        | Minified | Gzip   |
| ------------------------------------------------------------- | -------- | ------ |
| `@luanui/webcomponent`                                        | 235 kB   | 67 kB  |
| `@luanui/webcomponent/masked-input`                           | 15 kB    | 6 kB   |
| `@luanui/webcomponent/date-input`                             | 20 kB    | 7 kB   |
| `@luanui/webcomponent/date-input` with `calendar`             | 29 kB    | 10 kB   |
| `@luanui/webcomponent/toaster` with `toast`                   | 10 kB    | 4 kB   |
| `@luanui/webcomponent/lookup`                                 | 30 kB    | 11 kB  |
| `@luanui/webcomponent/schedule`                               | 30 kB    | 11 kB  |
| `calendar` from `@luanui/webcomponent/pickers`                | 9 kB     | 4 kB   |
| Everything of `@luanui/webcomponent/pickers`                  | 22 kB    | 8 kB   |
| Everything of `@luanui/webcomponent/formats`                  | 12 kB    | 4 kB   |
| `@luanui/webcomponent/sub-search`                             | 14 kB    | 6 kB   |

JavaScript only, without styles, built with Vite.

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
