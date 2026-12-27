# Implementation Plan: Gaps Found by Convergence

**Spec**: [spec.md](./spec.md) | **Date**: 2026-12-27 | **Status**: The maintainer asked for every gap to be fixed

## Summary

Tasks T061 to T071 of [tasks.md](./tasks.md). T066 needs real devices and a screen reader, and stays open.

## Decisions

| Task | Decision | Why |
|------|----------|-----|
| T063 | `partStyles()`, a separate extra given in `addons`, watches the component for parts drawn later | One way for every part and component, received only by the applications that import it |
| T065 | Formats receive `{ format, locale, displayZone, parts, moment }` as a last argument | Formats written before keep working |
| T068 | `renderHeader` takes the place of the header, as `renderFooter` does with the footer | One rule for both. Nothing is on npm yet |

## Size

Date Input complete and Date Time Input complete passed their budgets as Web Components, by 0.11 and 0.15 KB. They are now
15 KB and 18 KB.
