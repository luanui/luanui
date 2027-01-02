# @luanui/react

LuanUI components for React. A component exists only when it adds what the native element lacks: date and
time inputs, lookup and tags, masked and exact numbers, attachments, signatures, a schedule, a data table and toasts.

```sh
npm install @luanui/react
```

Import the theme and the styles of each component you use, and `picker.css` with `calendar.css` or `wheels.css` when
a picker is used.

```jsx
import { DateInput, calendar } from '@luanui/react';
import '@luanui/react/theme.css';
import '@luanui/react/date-input.css';
import '@luanui/react/picker.css';
import '@luanui/react/calendar.css';

export function BirthDate({ value, onSave }) {
  return <DateInput value={value} picker={calendar()} onValueChange={({ value }) => onSave(value)} />;
}
```

## Server components

The main entry is marked `'use client'`. A Server Component may render its components with values that can be sent to
the browser, but it cannot call what that entry gives. The formats, pickers and addons are also offered without the
mark, so the server can call them:

```js
import { aspNetDateTimeOffset, displayPattern, isoDate } from '@luanui/react/formats';

// The second argument is the zone, which only some formats need. A text that is not a date gives `null`.
const day = isoDate.read(row.birthDate, 'UTC');
const label = day ? displayPattern('dd/MM/yyyy')(day, 'pt-BR') : '';
```

`@luanui/react/pickers` and `@luanui/react/addons` are the other two. They are the same functions as those of the main
entry. A format, a picker and an addon hold functions, as does `onValueChange`, so none of them can be passed from a
Server Component to the browser: to give one to a component, write it in a file of your own that starts with
`'use client'`. `toast` shows messages in the browser and is only in the main entry.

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
