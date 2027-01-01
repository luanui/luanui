# @luanui/vue

LuanUI components for Vue. A component exists only when it adds what the native element lacks: date and
time inputs, lookup and tags, masked and exact numbers, attachments, signatures, a schedule, a data table and toasts.

```sh
npm install @luanui/vue
```

Import the theme and the styles of each component you use, and `picker.css` with `calendar.css` or `wheels.css` when
a picker is used.

```vue
<script setup>
import { ref } from 'vue';
import { DateInput, calendar } from '@luanui/vue';
import '@luanui/vue/theme.css';
import '@luanui/vue/date-input.css';
import '@luanui/vue/picker.css';
import '@luanui/vue/calendar.css';

const date = ref(null);
const picker = calendar();
</script>

<template>
  <DateInput v-model="date" :picker="picker" />
</template>
```

## Server rendering

A server does not know the language, region and time zone of the browser. Without `format` or `locale`, the format
shown in an empty date or time field, its value and the names of its parts appear once the component is on the page.
Give both options to have them in what the server renders. The value of a field with date and time also needs
`displayZone`, and the names of the two fields of a period appear once on the page.

## Documentation

Options, events, styles and keyboard use of every component: <https://github.com/luanui/luanui#components>

## License

MIT
