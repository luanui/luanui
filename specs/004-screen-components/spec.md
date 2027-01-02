# Feature Specification: Screen Components

**Feature Branch**: `004-screen-components`

**Created**: 2026-12-27

**Status**: Draft

**Input**: User description (translated and condensed): "Add the suggested components to the spec: Toast, Schedule,
Signature Input, Time Range and Data Table. The library comes first; the system that will use it has not been started."

## Overview

Screens of a clinic repeat five needs that the browser does not solve: telling the person what happened, seeing the
appointments of the day, signing a consent form, entering working hours and browsing a long list in columns.

| Component | What it does | Example |
|-----------|--------------|---------|
| **Toast** | Shows short messages over the screen | "Appointment saved" |
| **Schedule** | Shows and books appointments by day and week | The agenda of three professionals |
| **Signature Input** | Takes a signature drawn on the screen | A consent form on a tablet |
| **Time Range** | Takes a period within a day | Working hours, a lunch break |
| **Data Table** | Shows records in columns, page by page | The list of patients |

### Why Not What the Browser Already Has

- **Messages**: the browser's alert stops the whole page. There is no message that waits its turn, leaves by itself and is
  announced without taking the focus.
- **Schedule**: there is no element for appointments in time.
- **Signature**: there is a drawing surface, but no input that keeps a signature, takes part in a form and can be redone.
- **Time range**: two time inputs do not know about each other, so the order and the length are not checked.
- **Table**: the native table shows data, but does not sort, page, load or select.

### Rules Shared With the Other Components

The requirements on accessibility, customization, original and dependency-free code, privacy, quality, language and
documentation in [001-date-time-inputs](../001-date-time-inputs/spec.md) also apply here: FR-045, FR-046, FR-049 to
FR-061, FR-064 to FR-066, FR-068 to FR-070, FR-075 and FR-076. Templates follow FR-042 to FR-045 of
[002-lookup-inputs](../002-lookup-inputs/spec.md): the content may be anything the developer wants, written the way of
each framework.

For FR-076, these components take classes and styles for the field and for the whole component only. Their parts have
fixed class names, which a developer styles from `rootClass`.

### Suggested Delivery

| Sprint | Delivers | Stories |
|--------|----------|---------|
| 1 | Toast | US1 |
| 2 | Schedule, showing appointments | US2 |
| 3 | Schedule, booking and moving | US3 |
| 4 | Signature Input | US4 |
| 5 | Time Range | US5 |
| 6 | Data Table | US6, US7 |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Know what happened (Priority: P1)

A front desk worker saves a record and sees that it worked, without leaving what they were doing.

**Why this priority**: Almost every screen needs it, and it is small.

**Independent Test**: Show messages of each kind, several at once, with and without an action, using keyboard and pointer.

**Acceptance Scenarios**:

1. **Given** a screen in use, **When** the application shows a success message, **Then** it appears, is announced, leaves
   after its time and does not take the focus.
2. **Given** an error message, **When** time passes, **Then** it stays until the person closes it.
3. **Given** a message with a time, **When** the pointer or the focus is on it, **Then** the time stops and resumes after.
4. **Given** more messages than the limit, **When** one leaves, **Then** the next one in line appears.
5. **Given** a message with an action such as "Undo", **When** the person uses it with the keyboard or the pointer,
   **Then** the application is told and the message leaves.
6. **Given** a modal window open, **When** a message is shown, **Then** it is seen and can be used.

---

### User Story 2 - See the appointments (Priority: P1)

A receptionist looks at the day of three professionals, finds a free time and looks at the next week.

**Why this priority**: It is the most valuable screen of a clinic and has no equivalent in the browser.

**Independent Test**: With appointments that overlap, cross midnight and last a few minutes, move between days and weeks.

**Acceptance Scenarios**:

1. **Given** appointments of a day, **When** the day view opens, **Then** each one is placed at its time with a height that
   follows its length.
2. **Given** several professionals or rooms, **When** the day is shown, **Then** each one has its own column.
3. **Given** appointments at the same time in the same column, **When** they are shown, **Then** all of them can be read
   and reached.
4. **Given** the week view, **When** the person goes to the next week, **Then** the application is told the new period and
   a state of loading is shown until the appointments arrive.
5. **Given** working hours and breaks, **When** the view opens, **Then** times outside them are marked as unavailable.
6. **Given** a moment stored in UTC, **When** it is shown in the zone of the clinic, **Then** it follows the rules of the
   Date Time Input, days with clock changes included.
7. **Given** a phone, **When** the schedule opens, **Then** one column is shown at a time and the person moves between
   them.

---

### User Story 3 - Book and move appointments (Priority: P2)

A receptionist chooses a free time to book it, opens an appointment and moves one to another time.

**Why this priority**: Seeing is useful alone. Booking depends on it.

**Independent Test**: Book, open, move and refuse a move, with keyboard only, pointer only and touch.

**Acceptance Scenarios**:

1. **Given** a free time, **When** the person activates it, **Then** the application receives the start, the end and the
   column, and decides what to do.
2. **Given** an appointment, **When** the person activates it, **Then** the application is told which one.
3. **Given** moving turned on, **When** an appointment is dragged to another time or column, **Then** the application is
   told and can accept or refuse. A refused one returns to where it was.
4. **Given** the keyboard, or a person who cannot drag, **When** they move an appointment, **Then** they can do it
   without dragging.
5. **Given** an appointment that cannot be changed, **When** the person tries to move it, **Then** it does not move.

---

### User Story 4 - Sign on the screen (Priority: P2)

A patient reads a consent form on a tablet and signs it with a finger.

**Why this priority**: It replaces printing, signing and scanning. It does not depend on the others.

**Independent Test**: Sign with finger, pen and mouse, erase, redo, rotate the screen and send the form.

**Acceptance Scenarios**:

1. **Given** an empty input, **When** the person draws, **Then** the line follows the finger and the page does not scroll.
2. **Given** a signature, **When** the form is sent, **Then** it goes with it as an image.
3. **Given** a signature, **When** the person erases it or undoes the last line, **Then** the value follows.
4. **Given** a required input with only a dot or a very short line, **When** the form is checked, **Then** it is reported as
   missing.
5. **Given** a signature, **When** the size of the screen changes, **Then** nothing is lost or distorted.
6. **Given** a saved signature, **When** the screen opens, **Then** it is shown and can be replaced.
7. **Given** a person who cannot draw, **When** the developer offers it, **Then** they can type their name instead, and
   the application knows which way was used.

---

### User Story 5 - Enter a period of a day (Priority: P2)

A manager sets the working hours of a professional, from 08:00 to 17:00.

**Why this priority**: It is small and reuses the time components.

**Independent Test**: Type periods that are valid, inverted, too short, too long and across midnight.

**Acceptance Scenarios**:

1. **Given** an empty input, **When** the person types "08001700", **Then** it shows "08:00 – 17:00" and delivers the
   start and the end.
2. **Given** an end before the start, **When** the person leaves, **Then** it is reported and nothing is swapped.
3. **Given** periods across midnight allowed by the developer, **When** the person types 22:00 to 06:00, **Then** it is
   accepted and lasts eight hours.
4. **Given** a minimum and a maximum length, **When** a period breaks one, **Then** it is reported with the reason.
5. **Given** only a start, **When** the person leaves, **Then** it is reported as incomplete.

---

### User Story 6 - Browse a long list (Priority: P3)

A receptionist sorts the patients by name and goes through the pages.

**Why this priority**: It is wide and easy to grow. The Lookup already covers finding one record.

**Independent Test**: With a simulated server of 100,000 records, sort and page with delays and failures.

**Acceptance Scenarios**:

1. **Given** columns described by the application, **When** the table opens, **Then** records are shown under their
   titles.
2. **Given** a column that can be sorted, **When** the person activates its title, **Then** the order changes and is
   announced.
3. **Given** a function of the application, **When** the person changes page or order, **Then** only that page is asked
   for, and a late answer never replaces a newer one.
4. **Given** a failure, **When** it happens, **Then** it is shown with a way to try again, and it is not the same as an
   empty list.
5. **Given** a phone, **When** the table opens, **Then** every column can be read, side by side with scrolling or one
   record below another, as the developer chooses.

---

### User Story 7 - Choose records of a list (Priority: P3)

A clerk marks several appointments to confirm them at once.

**Why this priority**: Useful only after the table exists.

**Independent Test**: Mark, unmark, mark a page and change page.

**Acceptance Scenarios**:

1. **Given** selection turned on, **When** the person marks records, **Then** the application receives them.
2. **Given** marked records, **When** the person changes page and returns, **Then** they are still marked.
3. **Given** a table, **When** the person activates a row with the keyboard or the pointer, **Then** the application is
   told which record.

---

### Edge Cases

- **The same message many times in a row**: it is shown once, with how many times it happened.
- **Very long message, name or title**: nothing important is cut without a way to read it.
- **Appointment of a few minutes**: it can still be read and touched.
- **Appointment that starts before the first visible hour or ends after the last**: it is shown as continuing.
- **Day with 23 or 25 hours**: times are placed where the clock puts them, and none disappears.
- **Signature lost by closing the window before sending**: the component keeps nothing.
- **Records changed by the application while marked**: marks follow the identifier, not the position.
- **Page that stopped existing**: the last existing page is shown.

## Requirements *(mandatory)*

### Functional Requirements

#### Common

- **FR-001**: The library MUST provide Toast, Schedule, Signature Input, Time Range and Data Table, with the same behavior
  in every supported framework.
- **FR-002**: Each component MUST be usable alone. An application that does not use one MUST NOT receive its code.
- **FR-003**: Events MUST follow the names and meanings of the date inputs where they apply.

#### Toast

- **FR-004**: Applications MUST be able to show a message from anywhere with one call, and to change or close it.
- **FR-005**: Messages MUST have the kinds success, information, warning and error, each recognizable without color.
- **FR-006**: Messages MUST be announced without moving the focus. Errors MUST be announced at once and MUST NOT leave by
  themselves unless the developer asks.
- **FR-007**: Developers MUST be able to set the time, the position, the limit of visible messages and an action. A
  message with an action MUST stay until closed unless it has its own time, and screen readers MUST be told its label.
- **FR-007a**: Calls for the same message share it. It MUST close when every one of them has closed it; the close button
  and Escape close it at once.
- **FR-008**: Developers MUST be able to replace the content of a message with a template.

#### Schedule

- **FR-009**: The Schedule MUST have day and week views, with columns for professionals, rooms or other resources.
- **FR-010**: Developers MUST be able to set the first and last visible hours, the interval, the working hours, the breaks
  and the first day of the week.
- **FR-011**: Appointments MUST be given by the application, as a list or by a function that receives the visible period.
- **FR-012**: Time zones MUST follow the rules of the date inputs.
- **FR-013**: The content of appointments and of the titles of resource columns MUST accept templates. Titles of week
  days take none until an application needs it.
- **FR-014**: Booking and moving MUST only tell the application. The Schedule MUST NOT save or change appointments on its
  own.
- **FR-015**: Moving MUST be off by default and MUST have a way that needs no dragging.
- **FR-016**: Every appointment and free time MUST be reachable with the keyboard and described in full to a screen
  reader.
- **FR-016a**: In the week view with more than one resource, each appointment MUST also show the name of its resource
  after its own title or content, which has priority. Where only one line fits, the title and the name share it, the
  title keeping most of the width. With the default content, the title is cut before the name leaves the card, and a
  time is shown whole or not at all. With content drawn by the application, the name is the first to be cut.
  A resource MAY have a short name, which the appointments of the week view show only where the full name does not
  fit. Column titles, the list of columns, tooltips and screen reader labels keep the full name.
- **FR-016b**: A clock change MUST NOT make a booked time look free or be booked: an appointment covers every time
  the clock reads while it lasts.

#### Signature Input

- **FR-017**: The input MUST accept finger, pen and mouse.
- **FR-018**: The value MUST be an image, and developers MUST be able to also receive the lines that were drawn.
- **FR-019**: It MUST take part in forms, with required, disabled and read-only states.
- **FR-020**: It MUST offer erasing and undoing the last line.
- **FR-021**: Typing the name instead of drawing MUST be available to the developer, and the value MUST say which was used.

#### Time Range

- **FR-022**: The Time Range MUST follow the rules of the Time Input for typing, formats, limits and messages.
- **FR-023**: It MUST report an inverted, incomplete, too short or too long period, and MUST NOT change what was typed.
- **FR-024**: Periods across midnight MUST be off by default.
- **FR-025**: Developers MUST be able to use the time lists of the Time Select, without receiving them otherwise.

#### Data Table

- **FR-026**: Columns MUST be described by the developer, with title, alignment, width and whether they can be sorted.
- **FR-027**: Records MUST come from a list or from a function that receives the page, its size and the order.
- **FR-028**: Cells, titles, the empty message and the failure MUST accept templates. A cell whose template fails MUST
  say it could not be shown, never the value the template may hide.
- **FR-029**: Loading, empty and failure MUST be different and announced states.
- **FR-030**: Selection of rows MUST be off by default and MUST work with the keyboard. While rows are marked, the person
  MUST be able to clear the marks and, when all the records are known, MUST be told how many marked ones are not in the
  list.
- **FR-031**: The table MUST keep the meaning of a table for screen readers on wide and narrow screens.

#### Size

- **FR-032**: Components MUST stay within these budgets, measured as compressed code plus styles, excluding the framework:

  | What the application uses | Budget |
  |---------------------------|--------|
  | Toast | 6.5 KB |
  | Signature Input | 7.5 KB |
  | Time Range, typed | 12 KB |
  | Time Range with time lists | 17 KB |
  | Data Table | 11.5 KB |
  | Schedule | 16 KB |

  The first targets of Toast (3 KB) and Signature Input (5 KB) were raised after measuring: see the plan. Toast
  was raised again, by 0.5 KB, in 0.1.1.

### Key Entities

- **Message**: a text or content, its kind, its time and an optional action.
- **Appointment**: an identifier, a start, an end, a column, a title and whether it can be changed.
- **Resource**: a professional, a room or anything that has its own column.
- **Signature**: an image, the way it was made and, if asked, its lines.
- **Time period**: a start and an end within a day, or across midnight.
- **Column**: what a table shows of each record and how.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In a test with 50 messages in a row, none is lost and no more than the limit is visible.
- **SC-002**: A week with 500 appointments opens in under 1 second on a mid-range phone.
- **SC-003**: At least 90% of test participants book a free time on their first attempt without help.
- **SC-004**: At least 90% of test participants sign on a phone on their first attempt.
- **SC-005**: A developer shows a sorted and paged list from their server in under 15 minutes using only the documentation.
- **SC-006**: Every acceptance scenario is verified, what connects each component to a framework is verified in every
  supported framework, and coverage is 100% with every size budget met.

## Out of Scope

- Notifications of the operating system, messages sent to other devices and a history of messages.
- Month and year views, repeating appointments, reminders, rules of conflict and synchronizing with other calendars. The
  application decides what may overlap.
- Legal validity of signatures, digital certificates and biometric identification.
- Several periods in one Time Range. The application repeats the component.
- In the Data Table: editing cells, a filter interface, grouping, rows in a tree, exporting, reordering or resizing
  columns and showing thousands of rows at once. The application may filter and give the result to the table.

## Assumptions

- The application that will use these components does not exist yet, so the behavior is a proposal based on common needs
  of clinics. Sprints may change order when a real screen asks for one of them.
- These components come after those of [003-data-entry-inputs](../003-data-entry-inputs/spec.md).
- Appointments are dragged only to change their start or column. Changing the length by dragging is left for later.
- The image of a signature is personal data. The component never sends or keeps it, and the application protects it.
- Size budgets are initial targets, to be checked in the plan of each sprint.
