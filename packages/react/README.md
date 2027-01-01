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

The package is marked `'use client'`. A Server Component may render its components with values that can be sent to
the browser, but it cannot call what the package gives, such as `calendar()` or `toast`, and functions such as
`onValueChange` cannot be passed from it. Use them in a file of your own that starts with `'use client'`.

## Server rendering

A server does not know the language, region and time zone of the browser. Without `format` or `locale`, the format
shown in an empty date or time field, its value and the names of its parts appear once the component is on the page.
Give both options to have them in what the server renders. The value of a field with date and time also needs
`displayZone`, and the names of the two fields of a period appear once on the page.

## Documentation

Options, events, styles and keyboard use of every component: <https://github.com/luanui/luanui#components>

## License

MIT
