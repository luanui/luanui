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

## Documentation

Options, events, styles and keyboard use of every component: <https://github.com/luanui/luanui#components>

## License

MIT
