# Roadmap

LuanUI grows as real projects need it. A component enters only when the maintainer asks for it and the browser does not
already solve the problem.

## Defined

| Order | Components | Status |
|-------|------------|--------|
| 1 | Date Input, Date Time Input, Time Input, Time Select, Date Range Input | [Specified](../specs/001-date-time-inputs/spec.md). [Date Input](date-input.md), [Date Time Input](date-time-input.md), [Time Input](time-input.md), [Time Select](time-select.md) and [Date Range Input](date-range-input.md) built, waiting for tests on a phone and with a screen reader |
| 2 | Lookup and Tag Input | [Specified](../specs/002-lookup-inputs/spec.md). [Lookup](lookup.md) and [Tag Input](tag-input.md) built, waiting for review and for tests on a phone and with a screen reader |
| 3 | Masked Input, Number Input and Attachment Input | [Draft](../specs/003-data-entry-inputs/spec.md), waiting for review |

## Ideas

These are proposals. None of them is approved, specified or scheduled.

| Component | For | What the browser lacks | Builds on |
|-----------|-----|------------------------|-----------|
| **Schedule** | Day and week views of appointments | No equivalent | Date and time core, Time Select |
| **Toast** | "Saved" and error messages | No equivalent | Theme |
| **Data Table** | Lists of patients and appointments | Sorting, pagination, loading states | Lookup data loading |
| **Time Range** | Working hours, breaks | No equivalent | Time Input and Time Select |
| **Signature Input** | Consent forms | No equivalent | Theme |

**Suggested order**: Schedule is the most valuable and the largest, and depends on the date components being stable. Toast
is small and useful on almost every screen.

## Left to the Browser

Buttons, plain text inputs, text areas, checkboxes, radio buttons, simple selects, dialogs and expandable sections.
