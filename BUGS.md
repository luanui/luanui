# Bug hunt before the first npm release

Found on `main` at `4680d54`: 85 bugs, 10 blockers, 39 major and 36 minor. All of them are fixed, and their regression
tests are in the normal test files.

## Known gaps, not fixed

- Web Components: with focus still in the element, a page that never writes the value back may not be able to empty it
  from code. Solving it needs a new method, which changes the public API.
- A throwing `isUnavailable` is not caught in the Date Time, Time and Date Range inputs, nor when the calendar draws its
  days.
- Date Input: a date refused because `isUnavailable` failed is checked again only when retyped.
- Signature Input: without its stylesheet, the area still blocks touch scrolling in a disabled `fieldset`.
- Not verified: typing a digit in the second of a repeated hour may go back an hour.
- Not tested on real hardware: phones, pen, camera, input methods and screen readers, nor older browser versions.

## To publish (configuration, not bugs)

- `"private": true` in the five `packages/*/package.json`.
- No `"publishConfig": { "access": "public" }`.
- Version is `0.0.0`.
- Ownership of the `@luanui` scope is not confirmed: the npm token on this machine is invalid (`npm login`, then
  `npm org ls luanui`).
- Worth adding: a `prepack` check that `dist/` exists, a release workflow with provenance, `keywords`, `homepage`,
  `bugs`.
