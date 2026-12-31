# Implementation Plan: Data Entry Inputs

**Spec**: [spec.md](spec.md) | **Date**: 2026-12-31

The maintainer approved the spec and asked for this feature and the next one to be built without stopping between the
steps, to be reviewed running.

## Design

Each component follows the Lookup: a `.lite.tsx` file renders the root and the field and hands every option to a
controller in plain TypeScript. There is one implementation for the five targets, and its behavior is tested on `src/`.

| Module | Responsibility |
|--------|----------------|
| `src/core/entry.ts` | What the fields of this and the next feature share: state, focus, form, messages, extras |
| `src/masked-input/mask.ts` | Shapes: reading, writing and editing a text with fixed characters |
| `src/number-input/decimal.ts` | Exact decimal numbers, the separators of a region and what a pasted text means |
| `src/attachment-input/` | The list of files, their checks and uploads. `photo.ts` is a separate import |

## Decisions

- **The date input look is shared.** The fields use the classes `lu-date-input` and `lu-date-input__field`, as the Time
  Input does, so `date-input.css` and `clearButton()` work without a copy.
- **Shapes are written with `0` (digit), `A` (letter) and `*` (either).** `\` makes the next character fixed.
- **Separators are written with the next character**, as in the Date Input, so erasing never fights the field.
- **Numbers are decimal text from end to end.** Comparisons and steps use `BigInt`, so no digit is lost (FR-010).
- **Thousands separators are added when the field is left**, so the cursor never jumps while typing (FR-015). The entry
  from the smallest place writes them at once, because the cursor stays at the end.
- **The unit is a separate element** beside the field, referenced as its description (FR-017).
- **Camera, location and reduction are one value, `photo()`**, so an application that does not import it does not
  receive their code (FR-027).
- **Location is removed by drawing the image again.** A photo that cannot be drawn is refused, never delivered as it is.

## Constitution

Mitosis is the single source, the five targets have the same options and events, no dependency is added, every part
has a class, and coverage stays at 100%. No browser element does what these components do (see the spec).

## Not verified

SC-002, SC-003 and SC-004 need people. Phones, cameras and screen readers were not tried.

## Sizes Measured

The largest of the five frameworks, compressed: Masked 7.3 KB, Number 8.8 KB, Attachment 8.7 KB (9.4 KB with the camera),
the three together 17.3 KB. The first targets did not leave room for what every field needs (state, form, focus, add-ons,
theme and field styles, about 3 KB) and for the wrapper of each framework. The budgets of FR-030 were raised.

A review added about 0.4 KB of protection against lost files and leaked places of photos: Attachment 9.3 KB, the three
together 18.4 KB. The budgets became 10 and 19 KB.
Refusing every text with more than one reading added 0.3 KB to Number Input, whose budget became 10 KB.
