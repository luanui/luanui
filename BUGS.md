# Bug hunt before the first npm release

Found on `main` at `4680d54`: 85 bugs, 10 blockers, 39 major and 36 minor. All of them are fixed, and their regression
tests are in the normal test files.

# Bug hunt on the published 0.1.0

Found in the code of the first release. Everything found and confirmed by a failing test is fixed, for 0.1.1, and the
regression tests are in the normal test files. What was seen only here and there is in the list below. The user-visible
fixes are in the [changelog](CHANGELOG.md).

## Known gaps, not fixed

- Angular: after the reset button of a form, the Masked, Number, Lookup and Tag Input controls are marked dirty, with
  the right values.
- React: `'use client'` covers the whole bundle, so a Server Component cannot call `calendar()`, `toast` or the formats.
  Solving it needs new package entries, which is a decision about the public API.
- While the focus is inside a field, an application cannot set a value that the person passed through and that it never
  wrote back: it is taken for a late echo. Leaving the field or sending the form with Enter ends this.
- Date, Date Time and Time inputs: what was typed and refused because `isUnavailable` failed is checked again only
  when retyped.
- Signature Input: without its stylesheet, the area still blocks touch scrolling in a disabled `fieldset`.
- Data Table: a row inside a disabled `fieldset` is still activated by a click or Enter.
- Server rendering is tested for React and Vue, not for Svelte or Angular.
- Not checked: the layout of the time wheels from right to left.
- Not tested on real hardware: phones, pen, camera, input methods and screen readers, nor older browser versions.
