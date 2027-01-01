# Tag Input

Several records or words, shown as tags that can be removed, such as the skills of a person.

## Use

```jsx
import { TagInput } from '@luanui/react';
import '@luanui/react/theme.css';
import '@luanui/react/lookup.css';
import '@luanui/react/tag-input.css';

export function Skills({ value, options, onSave }) {
  return (
    <TagInput
      value={value} // [1, 4]
      options={options} // or `search` and `find`, as in the Lookup
      allow="both"
      onChange={({ value }) => onSave(value)} // [1, 4, { new: 'pollen' }]
    />
  );
}
```

`TagInputForms` gives `ngModel` and reactive forms in Angular, and `<lu-tag-input>` is the Web Component. A form sends one
value of `name` for each tag.

## Options

| Option | Default | Meaning |
|--------|---------|---------|
| `value` | None | A list of identifiers, records or words |
| `allow` | `records` | `words` or `both` take what is not in the list |
| `accept` | None | Receives a new word and returns `false` to refuse it |
| `min`, `max` | None | How many tags |
| `separators` | `,` | Characters that end a word and split pasted text. A line always does |
| `maxVisible` | All | Tags shown while the input is not in use. The others are counted |
| `renderTag` | The name | Content of each tag. Not used while the record of an identifier is not known |
| `mode` | `lookup` | `select` opens a panel, which stays open to choose more |

The data, the search, the sub-search, the buttons of the application and the appearance are those of the
[Lookup](lookup.md). In the sub-search several records are marked and confirmed together.

A new word is `text` with `allow="words"` and `{ new: text }` with `allow="both"`. Its tag has a dashed border. With
`both`, the full name of a record in `options` or in the open list, written in any case and with or without accents,
adds the record. What was refused stays in the field, to be corrected. If `accept` throws, `onError` is told and the
word is refused.

## Templates

Tags, items, group titles and the message of nothing found can be drawn by the application, with any content. See the
[templates of the Lookup](lookup.md#templates).

On a phone the search takes the whole screen and stays open for more. It is left with **Done**.

## Events

Those of the [Lookup](lookup.md), with `{ value, tags, reason, text }` in `onValueChange` and `onChange`, which are sent
together after each addition or removal. Also:

| Event | When |
|-------|------|
| `onAdd`, `onRemove` | A tag was added or removed: `{ label, record, isNew }` |
| `onRefuse` | Something was not added: `{ text, reason }`, with `duplicate`, `too-many` or `refused` |

`reason` of a change is `too-few`, `unavailable` or `failed`.

## Keyboard

| Key | Action |
|-----|--------|
| Enter | Chooses the option, or adds the word |
| Backspace, Left in an empty field | Selects the last tag |
| Left, Right, Home, End | Moves between tags. From right to left, Right goes from the field to them |
| Delete, Backspace on a tag | Removes it. A held key removes only one |
| Escape | Closes the list, or goes back from a tag to the field |

## Not checked yet

- Use on a real phone and with a screen reader.
