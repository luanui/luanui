# Lookup

One record of a long list or of your database, chosen by searching.

## Why not the native select

A native select has no search, needs every option in advance and cannot show details that tell two similar records
apart.

## Use

```jsx
import { Lookup } from '@luanui/react';
import '@luanui/react/theme.css';
import '@luanui/react/lookup.css';

export function Customer({ value, onSave }) {
  return (
    <Lookup
      value={value} // the identifier
      search={async ({ text, page, size, signal }) => {
        const response = await fetch(`/customers?q=${encodeURIComponent(text)}&page=${page}&size=${size}`, {
          signal,
        });
        return response.json(); // { records: [{ id, name, details }], more: true }
      }}
      find={async (ids) => (await fetch(`/customers?ids=${ids.join(',')}`)).json()}
      keepDetails
      onChange={({ value, record }) => onSave(value, record)}
    />
  );
}
```

A list you already have is given in `options`, as records, texts or numbers. No function is needed.

In Vue the value is bound with `v-model`. In Angular, `LookupForms` gives `ngModel` and reactive forms. As a Web
Component it is `<lu-lookup>`, with the functions and lists set as properties.

## Modes

- `select`, the default: the field looks like a select, and opens a panel with a search field. The first records are
  listed when it opens.
- `lookup`: the person types in the field itself, and the list appears under it. Text that was not chosen is kept, is
  not delivered, and the field reports that a choice is missing.

On phones the search takes the whole screen. `fullScreen={false}` turns that off.

## Options

| Option | Default | Meaning |
|--------|---------|---------|
| `options` | None | A list you already have |
| `search` | None | Receives `{ text, page, size, signal, filters, steps }`, with no spaces around `text`, and returns the records, or `{ records, more }` |
| `find` | None | Receives identifiers and returns their records |
| `value` | None | The identifier or the record |
| `fields` | `id`, `name`, `details`, `group`, `disabled` | Names of properties, or functions |
| `deliver` | `id` | `record` delivers the whole record |
| `mode` | `select` | See above |
| `minChars` | 1 for `options`, 2 for `search` | Characters needed to search |
| `delay` | 0 for `options`, 250 for `search` | Milliseconds of pause before searching |
| `pageSize` | 20 | Records of each part |
| `showInitial` | On for `options` and in `select` | Whether records appear before typing |
| `match` | Ignores case and accents, in name and details | Your own rule for `options` |
| `renderOption` | Name and details | Content of each option |
| `renderList` | None | The whole list. Elements with `data-index` are the options |
| `keepDetails` | `false` | Keeps the details under the field |
| `allowCreate` | `false` | Offers to add what was not found |
| `dependsOn` | None | When it changes, the chosen record is checked again, with `find` or `options` |
| `subSearch` | None | See below |
| `searchButton` | `true` | The magnifying glass of the sub-search |
| `actions` | None | Buttons of your application |
| `texts`, `locale` | The language of the browser | English, Portuguese and Spanish are built in |

`name`, `inputId`, `placeholder`, `describedBy`, `size`, `disabled`, `readOnly`, `required`, `invalid`, `autoFocus`,
`fieldRef`, `rootClass`, `rootStyle`, `fieldClass`, `fieldStyle` and `addons` with `partStyles()` work as in the
[Date Input](date-input.md).

## Events

| Event | When |
|-------|------|
| `onValueChange` | Each change: `{ value, record, reason, text }` |
| `onChange` | The person finished: chose, cleared, left or pressed Enter |
| `onFocus`, `onBlur` | Entered or left the component. Using what it opens is not leaving |
| `onOpen`, `onClose` | The list opened or closed |
| `onSearch`, `onResults` | A search started, and a part of the results arrived |
| `onCreate` | The person asked to add what was typed: `{ text, choose }` |
| `onSearchOpen`, `onSearchClose` | The sub-search is about to open or close. `preventDefault()` stops it |
| `onFilterChange` | The filters of the sub-search changed |
| `onError` | A function of yours failed |

`reason` is `unchosen`, `unavailable` (the record was not found, and its identifier is kept) or `failed`.

A value you write back late, as after a server, does not replace a newer choice: while the person is in the component,
a value that it delivered and has not had back yet is ignored. This holds for ten seconds after the last change. Later,
any value you give is shown; only an empty one that was delivered may still be ignored, so that a late answer never
erases what is being typed.

## Templates

Five parts can be drawn by the application, with any content: images, several lines, icons and its own components. They
keep the context of the application and follow its state. Without a template, the built-in content is shown.

| Part | React and Web Components | Vue slot | Angular | Svelte snippet |
|------|--------------------------|----------|---------|----------------|
| Item of the list | `renderOption(record, { text })` | `#option="{ record, text }"` | `luOption` | `option(record, { text })` |
| Chosen record | `renderSelected(record)` | `#selected="{ record }"` | `luSelected` | `selected(record)` |
| Tag | `renderTag(record, { isNew })` | `#tag="{ record, isNew }"` | `luTag` | `tag(record, { isNew })` |
| Title of a group | `renderGroup(name)` | `#group="{ name }"` | `luGroup` | `group(name)` |
| Nothing found | `renderEmpty({ text })` | `#empty="{ text }"` | `luEmpty` | `empty({ text })` |

```jsx
// React
<Lookup
  options={customers}
  renderOption={(customer) => (
    <div>
      <img src={customer.photo} alt="" width="32" /> {customer.name}
    </div>
  )}
/>
```

```vue
<!-- Vue -->
<Lookup :options="customers">
  <template #option="{ record }"><img :src="record.photo" alt="" /> {{ record.name }}</template>
</Lookup>
```

```html
<!-- Angular, with `imports: [Lookup, LookupTemplates]` -->
<lu-lookup [options]="customers">
  <ng-template luOption let-record><img [src]="record.photo" alt="" /> {{ record.name }}</ng-template>
</lu-lookup>
```

```svelte
<!-- Svelte -->
<Lookup options={customers}>
  {#snippet option(record)}<img src={record.photo} alt="" /> {record.name}{/snippet}
</Lookup>
```

A Web Component takes functions that return an element or a text:

```js
lookup.renderOption = (customer) => {
  const image = Object.assign(new Image(32, 32), { src: customer.photo, alt: '' });
  const node = document.createElement('div');
  node.append(image, ` ${customer.name}`);
  return node;
};
```

- The field keeps the name as its value, so forms and screen readers are not changed. The template of the chosen record
  lies over it, and in the `lookup` mode the plain text is shown while the field has the focus.
- Buttons and links inside a template do their own work, without choosing the item or opening the list. Inside an item of
  the list they cannot be reached by keyboard.

## Sub-search

A larger search, with filters and steps. Only applications that import it receive its code.

```jsx
import { Lookup, subSearch } from '@luanui/react';
import '@luanui/react/sub-search.css';

const finder = subSearch({
  place: 'side', // 'modal' (default), 'side', 'list' or 'full'
  filters: [{ name: 'city', label: 'City' }],
});

<Lookup search={searchCustomers} subSearch={finder} />;
```

| Option | Default | Meaning |
|--------|---------|---------|
| `place`, `phonePlace` | `modal`, `full` | Where it opens |
| `title` | Built in | Name of the window |
| `search` | That of the input | Another search function |
| `filters` | None | `{ name, label, input, describe }`. `input(set, value)` returns any element |
| `steps` | None | `{ name, label, search }`. Each choice reaches the next one in `query.steps` |
| `triggers` | `button`, `option`, `key` | How the person opens it |
| `shortcut` | `F4` | Its key |
| `remember` | `false` | Keeps text and filters while the input is on the screen |
| `initial` | None | `{ text, filters }` to start with |
| `areas` | None | Replaces `header`, `filters`, `results`, `details` or `footer` |
| `content` | None | Replaces everything inside the window |

To hide the magnifying glass beside the input, give the input `searchButton={false}`. The sub-search still opens from
the last option of the list and with its key.

`finder.open(text)` and `finder.close()` command it. Make one for each input. With `areas.details`, a record is marked
and then confirmed.

## Buttons of your application

```js
actions={[
  {
    label: 'New customer',
    places: ['list'], // 'field' (default), 'list' or 'search'
    hidden: (record) => false,
    disabled: (record) => false,
    run: ({ text, record, search, choose, close }) => {},
  },
]}
```

## Keyboard

| Key | Action |
|-----|--------|
| Down, Up | Opens, and moves through the options |
| Page Down, Page Up, Home, End | Moves through the options |
| Enter | Chooses. With the list closed, sends the form in the `lookup` mode |
| Escape | Closes and keeps what there was |
| Delete, Backspace | Clears an optional select |
| Tab | Goes to the buttons of the list, the one to try again included. Closes when there are none |
| F4 | Opens the sub-search |

## Styles

`lookup.css` uses `--lu-lookup-background`, `--lu-lookup-border-color`, `--lu-lookup-focus-color`,
`--lu-lookup-invalid-color`, `--lu-lookup-text-color`, `--lu-lookup-radius` and `--lu-lookup-font`, on top of the
settings of the theme. Every part has a class that starts with `lu-lookup` or `lu-sub`.

## Limits

- The server draws an empty field. It is filled when the page starts.
- A Web Component that is moved to another place of the page starts again.

## Not checked yet

- Use on a real phone, with the on-screen keyboard, and with a screen reader.
- Response time with 10,000 records on a mid-range phone.
