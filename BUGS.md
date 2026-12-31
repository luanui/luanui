# Bug hunt before the first npm release

Found on `main` at `4680d54`: 85 bugs, 10 blockers, 39 major and 36 minor.

All blockers and major bugs are fixed, and 4 of the minor ones. Their tests are now in the normal test files. The 32
minor bugs below are open. Each has a failing test in `tests/scenarios/bug-<component>.test.ts`, so `npm test` fails on
this branch on purpose.

## Open minor bugs

- Attachment Input (4): Vue `#item` keeps old data; Web Component ignores a new `renderItem`; the existing-file button
  ignores `locale`; Chromium blurs on removal.
- Data Table (4): selecting text activates a row in a shadow root; rows changed in place are not sorted again; form
  reset unchecks boxes while records stay marked; negative `BigInt` sorts backwards.
- Date Input (5): calendar loses focus on re-render; no `onChange` when choosing the date just typed; reset shows the
  typing format; an `isUnavailable` that throws is not reported; `dayShortcuts` writes `+-7 days` and `+1 days`.
- Date Range Input (3): end of 31/12/9999 fails with a moment output; a new rule refusal is not reported; reset reports
  a period the person never had.
- Date Time Input (3): arrows cannot pass the skipped hour; a minute arrow in the repeated hour goes back an hour; the
  open calendar keeps the old time after `value` is cleared.
- Lookup (2): `dependsOn` with `search` only shows the raw identifier; Web Component boolean attributes and a trailing
  space in `allowCreate`.
- Masked Input (3): pasting a number starting with the fixed digits loses digits; Tab loses select-all with
  `displayFormat`; in Firefox a click moves the cursor away.
- Schedule (2): "Today" does nothing on a phone in week view; a time can still be cut in half on a wide short card.
- Tag Input (3): a record can be added beside a word with its name; Chromium blurs on Delete; a renamed record keeps the
  old name.
- Time Input (1): reset drops hidden seconds.
- Time Range (2): with `displayFormat`, typing after Tab does nothing; reset wipes a saved partial period.

## Gaps left by the fixes, without a test

- Date Range Input does not check a changed `isUnavailable` again, unlike the other date and time inputs.
- Web Components: with focus still in the element, a page that never writes the value back may not be able to empty it
  from code.
- Date Input with `yy`: the calendar still offers years that the format cannot hold.
- Schedule: if `dependsOn` changes while a move is being saved, the appointment shows in the new data until it ends.
- Attachment Input: a transparent AVIF redrawn by `photo` becomes an opaque JPEG.
- Signature Input: in a disabled `fieldset` it still shows "Sign here".
- Not verified: `wheels()` inside a `<label>` may reopen after a click outside.
- Not tested on real hardware: phones, pen, camera, input methods and screen readers.

## To publish (configuration, not bugs)

- `"private": true` in the five `packages/*/package.json`.
- No `"publishConfig": { "access": "public" }`.
- Version is `0.0.0`.
- Ownership of the `@luanui` scope is not confirmed: the npm token on this machine is invalid (`npm login`, then
  `npm org ls luanui`).
- Worth adding: a `prepack` check that `dist/` exists, a release workflow with provenance, `keywords`, `homepage`,
  `bugs`.
