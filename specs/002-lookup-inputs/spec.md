# Feature Specification: Lookup Inputs

**Feature Branch**: `002-lookup-inputs`

**Created**: 2026-12-24

**Status**: Implemented, waiting for the maintainer's review

**Input**: User description (translated and condensed): "A dropdown that brings its data from the database, with
autocomplete, and other components such as multiple tags."

## Overview

Applications constantly ask people to choose a record that already exists: a patient, a medication, a diagnosis, a
city. The list is too long to load at once and lives in a database, so the input has to search, load in parts, survive
a slow connection and make it impossible to confuse two similar records.

| Component | Value | Example |
|-----------|-------|---------|
| **Lookup** | One record | The patient of an appointment |
| **Tag Input** | Several records or words, shown as tags | Allergies, symptoms, medications in use |

### Why Not the Native Elements

A native select has no search, needs every option in advance and is hard to use for several choices. A native text
input with suggestions cannot load them on demand, show details about each one or guarantee that the user chose one of
them.

### How the Data Arrives

The components never connect to a database. The application provides a function that receives what the user typed and
returns the matching records, usually from its own server. Permissions, search rules and the database stay where they
belong.

```text
  user types ──▶ component ──▶ application's function ──▶ server ──▶ database
                     ▲                                       │
                     └────────── matching records ◀──────────┘
```

A list that is already in the application can be given directly, without a function.

### Rules Shared With the Date Inputs

The requirements on accessibility, customization, original and dependency-free code, privacy, quality, language and
documentation in [001-date-time-inputs](../001-date-time-inputs/spec.md) also apply here: FR-045, FR-046, FR-049 to
FR-061, FR-064 to FR-066, FR-068 to FR-070, FR-075 and FR-076. In FR-052, the zone name does not apply.

### Suggested Delivery

| Sprint | Delivers | Stories |
|--------|----------|---------|
| 1 | Lookup with a list given directly | US1 |
| 2 | Lookup with data from the application's server | US2, US3 |
| 3 | Tag Input | US4 |
| 4 | Sub-search | US7 |
| 5 | Mobile, new records and dependent lists | US5, US6 |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Find and choose one record (Priority: P1)

A front desk worker opens the input, types part of a name and chooses the right option without using the mouse.

**Why this priority**: Everything else in this feature builds on opening, filtering, moving and choosing.

**Independent Test**: With a list of 200 cities given directly, choose, change and clear a city with the keyboard.

**Acceptance Scenarios**:

1. **Given** a list with "São Paulo", **When** the user types "sao", **Then** "São Paulo" appears, ignoring case and
   accents, with the matching part highlighted.
2. **Given** an open list, **When** the user presses the arrow keys, Home, End and Enter, **Then** they can move
   through the options and choose one, and each is announced with its position.
3. **Given** a chosen record, **When** the user opens the list and presses Escape, **Then** the record is kept.
4. **Given** typed text that was not chosen from the list, **When** the user leaves the input, **Then** no record is
   delivered, the text is kept and the input reports that a choice is missing.
5. **Given** a chosen record, **When** the user edits its text, **Then** the record is no longer delivered until
   another is chosen.
6. **Given** a list with groups and disabled options, **When** the user moves through it, **Then** groups are announced
   and disabled options cannot be chosen.
7. **Given** an optional input, **When** the user clears it, **Then** the value becomes empty.

---

### User Story 2 - Search in the database (Priority: P1)

A professional searches for a medication among tens of thousands. Results arrive as they type, and more are loaded
as they scroll.

**Why this priority**: It is the main reason for the component. Most useful lists do not fit in the application.

**Independent Test**: Use a simulated server with 100,000 records, variable delays and failures.

**Acceptance Scenarios**:

1. **Given** a minimum of 3 characters, **When** the user types 2, **Then** nothing is requested and the input says how
   many are needed.
2. **Given** a user who types "dipirona" quickly, **When** they pause, **Then** a single request is made for the final
   text.
3. **Given** two requests in progress, **When** the older one answers last, **Then** its results are ignored, and the
   application was told that it could cancel it.
4. **Given** more results than fit in one part, **When** the user reaches the end of the list, **Then** the next part is
   loaded without losing the position.
5. **Given** a search in progress, **When** it takes time, **Then** a loading state is shown and announced, and the user
   can keep typing.
6. **Given** a failed request, **When** the user chooses to try again, **Then** the same search is repeated and the text
   was never lost.
7. **Given** no results, **When** the search ends, **Then** a message says so, with the text that was searched.
8. **Given** a saved record known only by its identifier, **When** the screen opens, **Then** the component asks the
   application for that record and shows its name.

---

### User Story 3 - Tell similar records apart (Priority: P1)

A front desk worker finds three patients named Maria Silva and needs to choose the right one.

**Why this priority**: Choosing the wrong patient is one of the most serious mistakes a medical system can allow.

**Independent Test**: With three records with the same name, choose the second by looking at the details, then confirm
that the right identifier was delivered.

**Acceptance Scenarios**:

1. **Given** options with extra details, such as date of birth, **When** the list opens, **Then** the details are shown
   and announced with each name.
2. **Given** records with the same name, **When** one is chosen, **Then** the delivered value identifies that record.
3. **Given** a chosen record, **When** the list closes, **Then** the developer can keep its details visible in the input.
4. **Given** a single result, **When** the search ends, **Then** it is not chosen automatically.

---

### User Story 4 - Enter several values as tags (Priority: P2)

A professional records a patient's allergies. Each one becomes a tag that can be removed.

**Why this priority**: Lists of allergies, symptoms and medications are common, and the component reuses the search.

**Independent Test**: Add five tags from a search and two typed freely, remove one from the middle and paste three.

**Acceptance Scenarios**:

1. **Given** suggestions, **When** the user chooses one, **Then** it becomes a tag, the text is cleared and the user can
   continue typing.
2. **Given** a Tag Input that allows new words, **When** the user types one and presses Enter, **Then** it becomes a tag
   that can be distinguished from a record.
3. **Given** a Tag Input that does not allow new words, **When** the user types one, **Then** no tag is created and the
   text is kept.
4. **Given** a value already present, **When** the user tries to add it again, **Then** it is not duplicated and the
   existing tag is indicated.
5. **Given** an empty text and existing tags, **When** the user presses Backspace, **Then** the last tag is selected, and
   only a second press removes it.
6. **Given** several tags, **When** the user moves to one with the arrow keys and presses Delete, **Then** it is removed,
   the removal is announced and focus moves to a neighboring tag.
7. **Given** a maximum of 5 tags, **When** the user reaches it, **Then** adding is prevented and the reason is shown.
8. **Given** a pasted list separated by commas or lines, **When** new words are allowed, **Then** each item becomes a tag.
9. **Given** more tags than fit in the space, **When** the developer chooses a compact display, **Then** the remaining
   number is shown and every tag can still be reached.

---

### User Story 5 - Use it on a phone (Priority: P2)

A professional searches for a patient on a phone, with the on-screen keyboard open.

**Why this priority**: A list under an input leaves almost no space when the keyboard is open.

**Independent Test**: On an iPhone and an Android phone, search, scroll through results, choose and cancel.

**Acceptance Scenarios**:

1. **Given** a phone, **When** the user opens the input, **Then** the search takes the full screen, with the results
   visible above the keyboard.
2. **Given** the full-screen search, **When** the user goes back or cancels, **Then** the previous value is kept.
3. **Given** a developer who turned the full screen off, **When** the input opens, **Then** the list appears below or
   above it, inside the visible area.

---

### User Story 6 - Add what is missing and connect lists (Priority: P3)

A front desk worker does not find a patient and starts registering them. In another form, choosing a state limits the
cities.

**Why this priority**: It avoids leaving the screen, but the application can solve both without the component at first.

**Independent Test**: Search for a missing name and start its registration, then change a state after choosing a city.

**Acceptance Scenarios**:

1. **Given** no matching record, **When** the developer allows creation, **Then** an option such as "Add 'Maria'" appears
   and tells the application what was typed.
2. **Given** a record created by the application, **When** it returns, **Then** it becomes the chosen record.
3. **Given** a city that depends on a state, **When** the state changes, **Then** the application can ask for the list to
   be renewed, and a city that no longer applies is reported instead of being erased silently.

---

### User Story 7 - Search further without leaving the field (Priority: P2)

A front desk worker does not find a patient by name. They open a sub-search from the same input, filter by date of birth
and city, look at more details and choose. In another screen, the sub-search goes step by step: first the clinic, then
the professional.

**Why this priority**: Real searches often need more than one text. Without this, each application builds its own search
window and loses what the user had already typed.

**Independent Test**: Open the same sub-search inside the list, in a side panel, in a modal window and as a component made
by the developer. In each one, filter, choose, cancel and check the value delivered.

**Acceptance Scenarios**:

1. **Given** typed text, **When** the user opens the sub-search by the button, the option at the end of the list or the
   keyboard shortcut, **Then** it opens with the same text already searched.
2. **Given** a sub-search configured to open in the list, in a side panel, in a modal window or in full screen, **When** it
   opens, **Then** it works the same way in each place.
3. **Given** filters defined by the developer, **When** the user changes one, **Then** the results follow, and the active
   filters are visible and can be removed one by one.
4. **Given** an open sub-search, **When** the user chooses a record, **Then** it closes, the record is delivered exactly as if
   it had been chosen in the list, and focus returns to the input.
5. **Given** an open sub-search, **When** the user cancels, **Then** the previous value and the typed text are kept.
6. **Given** a Tag Input, **When** the user marks several records in the sub-search and confirms, **Then** all of them become
   tags, respecting duplicates and the maximum quantity.
7. **Given** a sub-search with steps, **When** the user chooses a clinic, **Then** the next step shows its professionals, the
   path is visible and the user can go back one step without starting again.
8. **Given** a sub-search made entirely by the developer, **When** it chooses, searches or closes, **Then** the input applies
   the same rules, events and accessibility as with the default one.
9. **Given** a Lookup that is already inside a modal window, **When** its sub-search opens in another one, **Then** Escape
   closes only the last one, and focus returns to the right place.

---

### Edge Cases

- **Record deleted or without permission**: the input says that the record is not available and keeps its identifier until
  the user changes it.
- **Chosen record changed in the database**: the value stays the same and the new name is shown when it is received.
- **Results arriving after the input is removed or disabled**: they are ignored.
- **Connection lost during a search**: the failure is shown, and records already on screen can still be chosen.
- **Text typed through an input method or with accents**: the search waits for the character to be complete.
- **Special characters**: `%`, quotes and `<` are treated as text and are never interpreted.
- **Very long names**: they wrap in the list and are never cut in a way that makes two records look the same.
- **List open near the edge or inside a modal window**: it stays fully usable.
- **Sub-search closed during a request**: the request is no longer needed and its result is ignored.
- **Choice made in the sub-search that the filters of the input would hide**: it is accepted, because the user chose it.
- **Enter with the list closed**: it submits the form as in a regular text input. With the list open, it chooses.

## Requirements *(mandatory)*

### Functional Requirements

#### Data

- **FR-001**: The library MUST provide Lookup, for one record, and Tag Input, for several, with the same behavior in every
  supported framework.
- **FR-002**: Both MUST accept a list given directly or a search function provided by the application.
- **FR-003**: The search function MUST receive the text, the part requested and a way to know that the result is no longer
  needed. It MUST return the records and whether there are more.
- **FR-004**: Developers MUST be able to state how to obtain the identifier, name, details, group and availability of a
  record, without changing its structure.
- **FR-005**: Developers MUST be able to receive only the identifier or the complete record.
- **FR-006**: When only an identifier is known, components MUST obtain the record through a function provided by the
  application.
- **FR-007**: Components MUST NOT connect to servers or databases on their own, and MUST NOT keep records after being
  removed from the screen.

#### Search

- **FR-008**: Search in a list given directly MUST ignore case and accents, and developers MUST be able to replace its rule.
- **FR-009**: Developers MUST be able to set the minimum number of characters, the delay, the number of records per part and
  whether opening shows initial records.
- **FR-010**: Outdated results MUST be ignored in every situation.
- **FR-011**: Components MUST show loading, no results, not enough characters and failure, with a way to try again.
- **FR-012**: More records MUST be loaded as the user approaches the end of the list, with the pointer or the keyboard.

#### Choice

- **FR-013**: Typed text that was not chosen MUST NOT be delivered as a record.
- **FR-014**: Components MUST NOT choose a record without the user's action, even when there is a single result.
- **FR-015**: Names and details MUST be shown and announced, and developers MUST be able to customize their content.
- **FR-016**: Matching text MUST be highlighted without interpreting its content as code.
- **FR-017**: Lookup MUST support clearing when optional.
- **FR-018**: Developers MUST be able to offer the creation of a missing record.

#### Tags

- **FR-019**: Tag Input MUST let developers choose, for each instance, between records only, new words only or both. The
  default MUST be records only, so the same item is not written in different ways by accident.
- **FR-020**: Tag Input MUST prevent duplicates, support minimum and maximum quantities, and let developers accept or refuse
  each new word.
- **FR-021**: Tags MUST be removable with the pointer and the keyboard, and removal MUST be announced.
- **FR-022**: The separators that create a tag and split pasted text MUST be configurable.
- **FR-023**: Developers MUST be able to customize the content and appearance of each tag, for example to highlight a severe
  allergy with more than color.

#### Display

- **FR-041**: Developers MUST be able to choose, for each instance, between two modes. In the **select** mode, the closed
  input looks and works like a select, and the search field is at the top of the list it opens. In the **lookup** mode, the
  user types in the input itself and the list appears under it. Both modes MUST share the data, search, choice, sub-search
  and accessibility rules, and only deliver a record chosen from the list. Lookup MUST start in the select mode and Tag
  Input in the lookup mode. In the select mode, opening MUST show the first records, also from a server.
- **FR-024**: Lists MUST remain responsive with 10,000 records given directly.
- **FR-025**: On phones, the search MUST take the full screen by default, and developers MUST be able to turn it off.
- **FR-026**: Developers MUST be able to replace the entire list while keeping search, choice and accessibility.
- **FR-027**: Components MUST stay within these budgets, measured as compressed code plus styles, excluding the framework:

  | What the application uses | Budget |
  |---------------------------|--------|
  | Lookup | 15.5 KB |
  | Tag Input | 17.5 KB |
  | Both components | 20 KB |
  | Sub-search, in addition to the above | 4 KB |

#### Sub-search

- **FR-028**: Developers MUST be able to add a sub-search to Lookup and Tag Input. It MUST be off by default, and an
  application that does not use it MUST NOT receive its code.
- **FR-029**: Developers MUST be able to choose where it opens: in the list, in a side panel, in a modal window or in full
  screen. They MUST be able to choose a different place for phones.
- **FR-030**: It MUST be possible to open it with a button, an option in the list, a keyboard shortcut or a command from the
  application, and developers MUST be able to choose which of them are available.
- **FR-031**: The default sub-search MUST offer the text, filters provided by the developer, results in parts and the actions
  to choose and cancel.
- **FR-032**: Filters MUST accept any input, including native ones and other LuanUI components, and their values MUST be sent to
  the application's search function.
- **FR-033**: Developers MUST be able to replace each area of the sub-search, which are header, filters, results, details and
  footer, or replace it entirely with their own component.
- **FR-034**: A replacement MUST receive the text, filters, results, current choice and state, and MUST be able to search, change
  filters, load more, choose, confirm and close.
- **FR-035**: Developers MUST be able to define steps, in which each choice determines the next search. The user MUST be able to
  see the path and go back.
- **FR-036**: Developers MUST be able to use a different search function in the sub-search, and to open it already filled in.
- **FR-037**: Developers MUST be able to decide whether the text and filters are remembered while the screen is open. They MUST
  NOT be saved after it closes.
- **FR-038**: Developers MUST be able to add their own buttons beside the input, in the list and in the sub-search, such as
  "New patient" or "Open record", each with its own action. An action MUST receive the text typed and the current choice, and
  MUST be able to search again, choose a record and close the list. Buttons MUST have an accessible name, work with the
  keyboard, and be possible to show or disable according to the choice. In Tag Input, the same applies.
- **FR-039**: The application MUST be notified when the sub-search opens, closes and changes filters, and MUST be able to prevent
  it from opening or closing.
- **FR-040**: The modal window MUST use the browser's own dialog, keep focus inside while open and return it when closed.

#### Templates

Asked by the maintainer on 2026-12-27.

- **FR-042**: Developers MUST be able to draw, with the templates of their framework, each item of the list, the chosen
  record of the Lookup, each tag of the Tag Input, the title of a group and the message of nothing found. They are render
  functions in React, slots in Vue, `ng-template` in Angular, snippets in Svelte and functions that return elements in Web
  Components.
- **FR-043**: A template MUST receive what it draws, keep the context of the application that wrote it, follow its state and
  be discarded when what it drew leaves the screen. Without a template, the built-in content is shown.
- **FR-044**: A template of the chosen record MUST NOT change the value, the accessible name or what a form sends. While the
  user types in the lookup mode, the plain text is shown.
- **FR-045**: A template MUST accept any content, such as images, several lines, icons and components of the application,
  and the item, tag or field MUST grow to fit it, also when an image loads later. Using a button or a link inside a
  template MUST NOT choose the item or open the list. Such a button cannot be reached by keyboard inside an item of the
  list, which the documentation MUST say.

### Key Entities

- **Record**: an item from the application, with an identifier, a name and optional details, group and availability.
- **Search**: the text typed, the part requested and its state: waiting, loading, ready, empty or failed.
- **Part**: a set of results and whether there are more.
- **Choice**: the record or records delivered to the application.
- **Tag**: a chosen record or a new word shown as a removable item.
- **Sub-search**: a larger search opened from the input, with a place, areas, filters and optional steps.
- **Filter**: a named condition added to the text, with a value and a description that can be shown and removed.
- **Step**: one choice in a sequence, whose result limits the next one.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In a test with 1,000 searches with random delays, no outdated result is ever shown.
- **SC-002**: At least 95% of test participants choose the correct patient among three with the same name.
- **SC-003**: An experienced user finds and chooses a record in under 5 seconds using only the keyboard, with a server that
  answers within half a second.
- **SC-004**: Moving through a list of 10,000 records responds within 100 milliseconds on a mid-range phone.
- **SC-005**: A developer connects Lookup to an existing server search in under 15 minutes using only the documentation.
- **SC-006**: 100% of acceptance scenarios pass in every supported framework before a component is released, with 100%
  coverage and every size budget met.

## Out of Scope

- Direct access to databases, and the server's search itself.
- Lists in the form of a tree, and a ready-made table in the sub-search. Developers can provide their own.
- Reordering tags by dragging.
- Correction of spelling or medical suggestions.
- Ready-made lists of patients, medications, diagnoses or cities.

## Assumptions

- A short, fixed list does not need these components. The native select is enough.
- The application's server already offers a search, or will offer one, that returns results in parts.
- By default, searches start with 1 character for lists given directly and 2 characters for searches in the server, with a
  delay of 250 milliseconds and 20 records per part.
- The list behavior created for Time Select in 001-date-time-inputs is reused.
- "Dropdown DB" in the original request became Lookup, and "multitag" became Tag Input.
- The scenarios of the user stories describe the lookup mode. In the select mode, scenarios 1 to 3 of User Story 1 apply
  to the search field of the panel, scenarios 4 and 5 do not exist because nothing is typed in the input, and Enter,
  Space, the arrows or any character open the panel.
- The first size budgets, 8, 10 and 12 KB, were targets. They were raised after measuring, and again for the
  templates (see the plan). Lookup and Tag Input were raised by 0.5 KB in 0.1.1, for lists from right to left.
