# Bug hunt before the first npm release

Found on `main` at `4680d54`. Each component bug has a failing test in `tests/scenarios/bug-<component>.test.ts`, so
`npm test` fails on this branch on purpose. Nothing was fixed. The Angular package bug has no test.

85 bugs: 10 blockers, 39 major, 36 minor. A blocker delivers or loses data wrongly, or leaves the input unusable.

## Blockers

| # | Component | What happens | Cause |
|---|-----------|--------------|-------|
| B1 | Date Input | With a `yy` format, 14/06/1929 chosen in the calendar is delivered as 2029-06-14 | `core/edit.ts`, `core/format.ts` |
| B2 | Date Time Input | A day whose clock skips the time shows `20/27/0314 02:30`; in 2007 the year 0311 is delivered as valid | `core/date-time.ts`, `core/edit.ts` |
| B3 | Time Input | Pasting `2026-12-24T14:30:00` delivers 20:26 | `core/time-of-day.ts`, `core/edit.ts` |
| B4 | Masked, Number, Time Range | A value written back late overwrites newer typing, and the field can end empty | `core/entry.ts` `createSync` |
| B5 | Number Input | With `fromSmallest`, pasting `5,00` over part of `12,34` delivers 12345.00 | `number-field.ts` `shiftedEntry` |
| B6 | Lookup | After a form reset with `find`, the application is told `null` while the record is shown | `lookup-field.ts` |
| B7 | Tag Input | Removing an unavailable tag leaves the input invalid for good | `tag-field.ts` |
| B8 | Attachment Input | A saved file with `removable: false` is replaced when `multiple` is off | `attachment-field.ts` |
| B9 | Attachment Input | A read-only input does not send the chosen files | `attachment-field.ts` |
| B10 | Web Components | `element.value = null` does not clear: only the first time in Signature, Masked and Number; never in Date and Time Input | generated `onUpdate`, `core/element.ts` |

## Major

### Date and time
- Date Input: `arrowKeys()` throws with a `yy` format.
- Date Input: an `isUnavailable` given later is not applied.
- Date Input: `byDevice()` throws on server rendering.
- Date Time Input: wheels with `step={45}` or `90` cannot reach many allowed times.
- Time Input: a valid time pasted over another stays incomplete.
- Time Input: a 12-hour field refuses `2:30:00 PM`, or `2:30 PM` with seconds.
- Time Select: typing `10` goes to 01:00, `13` to 01:30.
- Time Select: a new `renderTime` is ignored.
- Time Select: inside a `<label>`, the list reopens after a choice.
- Time Select: a value that becomes unavailable is not flagged (not in Angular).
- Date Range Input: at a clock change, editing one side moves the other by an hour.
- Time Range: Enter on an open list overwrites a time that is not in it.
- Schedule: with `load`, an appointment moved to another day vanishes while saving, and its time is announced free.
- Schedule: a new `renderAppointment` with the same source is ignored.

### Search and choose
- Lookup: with `find` or late options, `dependsOn` never reports that the record no longer applies.
- Lookup: a button of the application loses focus on every update.
- Lookup: running such a button from the keyboard can throw `NotFoundError`.
- Lookup: disabling or making read-only leaves the panel open and usable.
- Lookup: in `lookup` mode, buttons in the list cannot be reached by keyboard.
- Tag Input: paste ignores the selection.
- Tag Input: Enter that ends an IME composition adds a tag.
- Tag Input: refused text left in the field turns into wrong tags.
- Tag Input: separators do nothing in the search of the panel or phone.
- Tag Input: `renderTag` receives a string for pending or unavailable records.
- Tag Input: a disabled `fieldset` does not stop removal.
- Tag Input: Enter on the exact name of a record creates a new word.
- Tag Input (Vue): changing the `v-model` array in place does not update.

### Data entry, table and messages
- Masked Input: editing a plate can silently drop characters.
- Number Input: `decimals={null}` means zero places, so `72,5` gives 72.
- Number Input: a saved `72.50` with `decimals={1}` is refused.
- Attachment Input: focus is lost when an upload above finishes.
- Attachment Input: `removeLocation` turns a transparent GIF into an opaque JPEG.
- Signature Input: can be drawn on inside a disabled `fieldset`.
- Data Table: collapses to about 143px in a `<dialog>` or a flex row.
- Data Table: focus is lost when a button in a cell updates its record.
- Data Table: a cell template keeps the old record object after an equal reload.
- Toast: custom content is blank when a modal is removed in the same step.
- Toast: hidden behind a modal that is in a shadow root.
- Packages (Angular): importing one component ships twelve (291 kB instead of 126 kB). `forms.ts` needs
  `/* @__PURE__ */`.

## Minor

- Date Input (5): calendar loses focus on re-render; no `onChange` when choosing the date just typed; reset shows the
  typing format; an `isUnavailable` that throws is not reported; `dayShortcuts` writes `+-7 days` and `+1 days`.
- Date Time Input (4): arrows cannot pass the skipped hour; a minute arrow in the repeated hour goes back an hour;
  `isUnavailable` changes are not rechecked; open calendar keeps the old time after `value` is cleared.
- Time Input (2): reset drops hidden seconds; new `isUnavailable` not applied.
- Date Range Input (3): end of 31/12/9999 fails with a moment output; a new rule refusal is not reported; reset
  reports a period the person never had.
- Time Range (2): with `displayFormat`, typing after Tab does nothing; reset wipes a saved partial period.
- Schedule (3): "Today" does nothing on a phone in week view; a time can still be cut in half on a wide short card;
  zero width in a content-sized `<dialog>`.
- Lookup (3): stays invalid after a failed `find`; `dependsOn` with `search` only shows the raw id, and `undefined`
  parent is ignored; Web Component boolean attributes and trailing space in `allowCreate`.
- Tag Input (3): a record can be added beside a word with its name; Chromium blurs on Delete; a renamed record keeps
  the old name.
- Masked Input (3): pasting a number starting with the fixed digits loses digits; Tab loses select-all with
  `displayFormat`; in Firefox a click moves the cursor away.
- Attachment Input (4): Vue `#item` keeps old data; Web Component ignores a new `renderItem`; the existing-file button
  ignores `locale`; Chromium blurs on removal.
- Data Table (4): selecting text activates a row in a shadow root; rows changed in place are not sorted again; form
  reset unchecks boxes while records stay marked; negative `BigInt` sorts backwards.

## Common causes

Fixing these once closes several items:

- `value = null` and late echoes: the value synchronization (B4, B10).
- A new `isUnavailable` is not revalidated: Date, Date Time, Time and Time Select.
- Functions compared by `String(fn)`: Time Select, Schedule, Attachment Input.
- `fieldset disabled` ignored: Signature and Tag Input.
- Repaint on focus drops the selection with `displayFormat`: Masked Input and Time Range.
- Focused node replaced on redraw: calendar, Lookup, Tag Input, Attachment Input, Data Table.

## To publish (configuration, not bugs)

- `"private": true` in the five `packages/*/package.json`.
- No `"publishConfig": { "access": "public" }`.
- Version is `0.0.0`.
- Ownership of the `@luanui` scope is not confirmed: the npm token on this machine is invalid (`npm login`, then
  `npm org ls luanui`).
- Worth adding: a `prepack` check that `dist/` exists, a release workflow with provenance, `keywords`, `homepage`,
  `bugs`.
