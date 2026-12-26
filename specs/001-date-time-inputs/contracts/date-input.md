# Public Contract: Date Input

**Plan**: [../plan.md](../plan.md) | **Data model**: [../data-model.md](../data-model.md)

Names here become public API. Before 1.0.0 they may still change, and each change must be listed in the release notes.

## Options

| Option | Type | Default | Meaning |
|--------|------|---------|---------|
| `value` | Set by `valueFormat` | `null` | Calendar date, as `yyyy-MM-dd` by default |
| `valueFormat`, `outputFormat` | Codec | ISO text | How the date is read and delivered |
| `valueZone`, `outputZone` | `string` | `'UTC'` | `'UTC'`, `'local'` or a named zone, for formats with a time |
| `displayFormat` | `(date, locale) => string` | None | How the date reads while not focused |
| `locale` | `string` | Of the browser | Region and language |
| `unavailableWeekdays` | `number[]` | None | Refused days of the week, `0` being Sunday |
| `picker` | `Picker` | None | Calendar, wheels or a replacement |
| `addons` | `Picker[]` | None | Extras, such as the clear button |
| `autoFocus` | `boolean` | `false` | Takes the focus when it appears |
| `fieldRef` | `(field \| null) => void` | None | Receives the visible input |
| `format` | `string` | Format of the device's region | How the date is typed and shown |
| `placeholder` | `string` | The format | Example shown while empty |
| `min` | `string` | None | First allowed date |
| `max` | `string` | None | Last allowed date |
| `isUnavailable` | `(date: string) => boolean` | None | Refuses specific dates or weekdays |
| `resolveYear` | `(twoDigits: number) => number` | None | Chooses the century, required by `yy` |
| `size` | `'small' \| 'medium' \| 'large'` | `'medium'` | Size of the input |
| `disabled` | `boolean` | `false` | Cannot be used or submitted |
| `readOnly` | `boolean` | `false` | Can be read and copied, not changed |
| `required` | `boolean` | `false` | Must be filled in |
| `invalid` | `boolean` | `false` | Marks an error found by the application |
| `name` | `string` | None | Name used in form submission |
| `inputId` | `string` | None | Identifier used by a label |
| `describedBy` | `string` | None | Identifier of help or error text |
| `messages` | `Partial<Record<Reason, string>>` | Of the language | Validation messages |
| `rootClass` | `string` | None | CSS classes added to the component |
| `rootStyle` | `string \| object` | None | CSS declarations of the component, such as `{ width: '100%' }` |
| `fieldClass` | `string` | None | CSS classes added to the visible input |
| `fieldStyle` | `string \| object` | None | CSS declarations of the visible input |

## Events

| Event | Content | When |
|-------|---------|------|
| `onValueChange` | `{ value: string \| null, reason: Reason \| null, text: string }` | The user changed the text |
| `onChange` | Same content as `onValueChange` | The user finished: left the input, pressed Enter or chose in a picker |
| `onOpen`, `onClose` | Nothing | The picker opened or closed |
| `onError` | The error | A function of the application failed |
| `onFocus`, `onBlur` | The browser event, also in React | Focus enters or leaves |. Using the picker is not leaving

`Reason` is `'incomplete' | 'impossible' | 'before-min' | 'after-max' | 'unavailable' | 'unreadable' | 'failed'`.

## Names in Each Framework

| Framework | Component | Receiving changes |
|-----------|-----------|-------------------|
| React | `<DateInput>` | `onValueChange={...}` |
| Vue | `<DateInput>` | `@value-change` or `v-model` |
| Svelte | `<DateInput>` | `onValueChange={...}` |
| Angular | `<lu-date-input>` | `(onValueChange)`, or `ngModel` and reactive forms with `DateInputForms` |
| Web Components | `<lu-date-input>` | `element.onValueChange = ...` |

Text options may be set as HTML attributes in Web Components. Functions and `messages` are set as properties.

## Entry Behavior

| Action | Result |
|--------|--------|
| Digit | Added at the cursor, with separators added as needed. In a complete field, it takes the place of the next digit |
| Separator after one digit | Completes the field with a zero, so `1/` becomes `01/` |
| Backspace or Delete | Removes one digit and skips over separators. The other fields keep their place |
| Paste in the current format or as `yyyy-MM-dd` | Replaces the text |
| Any other paste | Keeps the digits that fit and reports the result |
| Any other character | Ignored |

Completing `1/` as `01/` happens only because the user typed the separator, so it is not a silent correction.

While the user is typing, `incomplete` is delivered to the application but is not shown as an error. It is shown when
the user leaves the input. Every other reason is shown immediately.

Resetting the form gives the initial value back and sends `onValueChange`, so the application does not keep the old one.

## Styles

Import the theme once and the styles of each component used:

```text
@luanui/<framework>/theme.css
@luanui/<framework>/date-input.css
@luanui/<framework>/picker.css      with a picker
@luanui/<framework>/calendar.css    with the calendar
@luanui/<framework>/wheels.css      with the wheels
```

Leaving out `date-input.css` gives the component without its default appearance.

| Part | Class |
|------|-------|
| Component | `lu-date-input` |
| Visible input | `lu-date-input__field` |

| State | Attribute on the component |
|-------|----------------------------|
| Invalid | `data-invalid` |
| Disabled | `data-disabled` |
| Read-only | `data-readonly` |
| Size | `data-size` |

| Theme setting | Component setting that uses it |
|---------------|--------------------------------|
| `--lu-color-primary` | `--lu-date-input-focus-color` |
| `--lu-color-text` | `--lu-date-input-text-color` |
| `--lu-color-surface` | `--lu-date-input-background` |
| `--lu-color-border` | `--lu-date-input-border-color` |
| `--lu-color-danger` | `--lu-date-input-invalid-color` |
| `--lu-font` | `--lu-date-input-font` |
| `--lu-radius` | `--lu-date-input-radius` |
| `--lu-space` | `--lu-date-input-padding` |

All styles are in `@layer luanui`, so regular application styles take precedence.

## Guarantees

- The text typed by the user is never replaced because it is invalid.
- `value` is `null` whenever `reason` is present.
- A calendar date in `yyyy-MM-dd` is never converted, so the day does not depend on the time zone. Formats with a
  time use the zones given in `valueZone` and `outputZone`.
