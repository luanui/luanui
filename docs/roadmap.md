# Roadmap

luanui grows as real projects need it. A component enters only when the maintainer asks for it and the browser does not
already solve the problem.

## Defined

| Order | Components | Status |
|-------|------------|--------|
| 1 | Date Input, Date Time Input, Time Input, Time Select, Date Range Input | [Specified](../specs/001-date-time-inputs/spec.md), sprint 1 planned |
| 2 | Lookup and Tag Input | [Draft](../specs/002-lookup-inputs/spec.md), waiting for review |

## Ideas

These are proposals. None of them is approved, specified or scheduled.

| Component | For | What the browser lacks | Builds on |
|-----------|-----|------------------------|-----------|
| **Masked Input** | Documents, phone numbers, postal codes | Formatting while typing | Editing from Date Input |
| **Measure Input** | Weight, height, temperature, blood pressure | Units, decimal comma, protection from accidental changes | Masked Input |
| **Schedule** | Day and week views of appointments | No equivalent | Date and time core, Time Select |
| **Data Table** | Lists of patients and appointments | Sorting, pagination, loading states | Lookup data loading |
| **Toast** | "Saved" and error messages | No equivalent | Theme |
| **Time Range** | Working hours, breaks | No equivalent | Time Input and Time Select |
| **Attachment Input** | Exams and photos | Preview, progress, several files | Theme |
| **Signature Input** | Consent forms | No equivalent | Theme |

**Suggested order**: Masked Input, Measure Input and Toast are small and useful on almost every screen. Schedule is the
largest and depends on the date components being stable.

## Left to the Browser

Buttons, plain text inputs, text areas, checkboxes, radio buttons, simple selects, dialogs and expandable sections.
