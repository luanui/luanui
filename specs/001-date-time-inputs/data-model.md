# Data Model: Date Input

**Plan**: [plan.md](./plan.md)

## Calendar Date

A day with no time and no zone.

| Field | Rule |
|-------|------|
| year | 1 to 9999 |
| month | 1 to 12 |
| day | 1 to the last day of that month, with leap years |

- Outside the core it is text in the form `yyyy-MM-dd`, always with four digits in the year.
- That text sorts in date order, so limits are compared as text.

## Format

An ordered list of fields and the separators after them, read from a pattern such as `dd/MM/yyyy`.

| Field | Meaning | Digits |
|-------|---------|--------|
| `dd` | Day | 2 |
| `MM` | Month | 2 |
| `yyyy` | Year | 4 |
| `yy` | Year with a rule for the century | 2 |

- Day, month and year must each appear exactly once.
- A pattern that breaks these rules is a developer error and is reported when the component starts.
- `yy` requires a `resolveYear` function.

## Edit

The result of a change made by the user.

| Field | Meaning |
|-------|---------|
| text | Text with separators, containing only what the user typed |
| caret | Cursor position after formatting |

## Reading

What the text means.

| Field | Meaning |
|-------|---------|
| value | The calendar date, or nothing |
| reason | Why there is no usable value, or nothing |

Reasons are checked in this order, and the first one applies:

| Reason | When |
|--------|------|
| `incomplete` | A field is missing digits |
| `impossible` | The date does not exist, such as February 30 |
| `before-min` | Earlier than the minimum |
| `after-max` | Later than the maximum |
| `unavailable` | Refused by the application's function |
| `unreadable` | The value received from the application is not a calendar date |
| `failed` | A function of the application failed while the date was being delivered |

`value` and `reason` are never both present. Both are absent when the input is empty. A required empty input is
reported through the browser's own required validation.

## States

```text
            types                    completes a valid date
  Empty ───────────▶ Incomplete ───────────────────────────▶ Valid
    ▲                    │  ▲                                  │
    │ clears             │  └──────── erases or edits ─────────┤
    │                    │                                     │
    │                    └──▶ Invalid ◀────────────────────────┘
    └────────────────────────────┴──── (from any state)
```

- Every user edit that changes the text sends one change notification.
- A value set by the application replaces the text and sends no notification.
- Receiving back the value that was just sent does not rewrite the text, so an incomplete text is not erased.
- An `unreadable` value leaves the input empty and marks it as invalid.
- Resetting the form restores the initial value.
