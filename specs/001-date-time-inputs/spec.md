# Feature Specification: Date and Time Inputs

**Feature Branch**: `001-date-time-inputs`

**Created**: 2026-12-24

**Status**: Draft

**Input**: User description (translated and condensed): "Four components: date, date time, hour and range,
where range works with date or date time. The input has a customizable picker that can be turned off, so the
user only types. The developer chooses the output (text, JavaScript Date, ASP.NET formats, timestamp and so
on) and can write functions to customize it. The developer chooses whether values come in and go out as UTC
or local time, including UTC in and out while displaying local time. Many display formats. Colors, fonts and
layout are fully customizable, and the calendar itself can be replaced. A mobile mode with iPhone-style
wheels is on by default and can be turned off. Everything is native, with no third-party code. This is
essential for my medical project: dates were very hard to get right when I was building a scheduling screen."

## Overview

Dates look simple and go wrong in expensive ways: a birth date moves back one day, an appointment is saved
three hours off, or the server receives a format it does not understand. These five components make dates
easy to enter and make it explicit how they enter, how they are shown and how they leave.

Three questions are always answered separately:

```text
   value in                 on screen                  value out
┌──────────────┐        ┌───────────────┐        ┌────────────────┐
│ input format │ ─────▶ │ display format│ ─────▶ │ output format  │
│ input zone   │        │ display zone  │        │ output zone    │
└──────────────┘        └───────────────┘        └────────────────┘
```

Two groups of people are served:

- **Developers**, who configure the components and receive the values.
- **End users**, such as health professionals, front desk staff and patients, who enter the values.

### Components

| Component | Value | Example |
|-----------|-------|---------|
| **Date Input** | A calendar date | Date of birth |
| **Date Time Input** | A date with a time | Appointment |
| **Time Input** | A time of day, typed | Time a medication was given |
| **Time Select** | A time of day, chosen from a dropdown | Appointment slot |
| **Date Range Input** | A start and an end, as dates or as dates with time | Report period, leave of absence |

### Why Not the Native Inputs

Browsers offer date and time inputs, but the developer cannot choose the display format, change the look of
the calendar, replace it, mark unavailable days or control time zones, and there is no range input. The
appearance and behavior also change from one browser to another. A native select can list times, but the
application has to generate, format, limit and convert every one of them.

### Suggested Delivery

The feature is too large for a single delivery. Each sprint ends with something usable.

| Sprint | Delivers | Stories |
|--------|----------|---------|
| 1 | Date Input with typing only, theme basis, tests and size checks in every framework | US1, start of US4 |
| 2 | Input, display and output formats, time zones and custom functions | US2 |
| 3 | Calendar, and replacing it | US3, US4 |
| 4 | Time Input, Time Select and Date Time Input | US5 |
| 5 | Mobile wheels | US6 |
| 6 | Date Range Input | US7 |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Type a date quickly (Priority: P1)

A front desk worker types a date of birth without touching the mouse. The input adds the separators, says
when something is wrong and never guesses.

**Why this priority**: Typing is the fastest way to enter a known date, and every other component builds on it.

**Independent Test**: With the picker turned off, enter, correct, paste and clear dates using the keyboard.

**Acceptance Scenarios**:

1. **Given** the format day/month/year, **When** the user types "24122026", **Then** the input shows
   "24/12/2026" and delivers December 24, 2026.
2. **Given** a complete date, **When** the user replaces a digit in the middle, **Then** the cursor stays
   where the edit was made.
3. **Given** an empty input, **When** the user types "30/02/2026", **Then** the text is kept, it is reported
   as an invalid date and it is not converted to another date.
4. **Given** an input that already delivered a date, **When** the user erases part of it, **Then** the value
   delivered becomes empty and is reported as incomplete, and the old date is no longer used.
5. **Given** a maximum date of today, **When** the user types a future date, **Then** the text is kept and
   reported as out of range.
6. **Given** the format day/month/year, **When** the user pastes "2026-12-24", **Then** the input shows
   "24/12/2026".
7. **Given** the picker turned off, **When** the input is displayed, **Then** there is no picker button, and
   no action opens a picker.
8. **Given** a four-digit year format, **When** the user types "24/12/26" and leaves the input, **Then** the
   date is reported as incomplete and no century is guessed.

---

### User Story 2 - Receive the value in the right format and time zone (Priority: P1)

A developer connects the input to an existing server. They state how the value arrives, how it is shown and
how it must be delivered, and no conversion code is needed around the component.

**Why this priority**: This is the most common source of serious date errors in applications, and the main
reason for building these components.

**Independent Test**: Run a table of input, display and output settings through the components on devices set
to different time zones, and compare every delivered value with the expected one.

**Acceptance Scenarios**:

1. **Given** UTC in, local display, UTC out and a device in São Paulo, **When** the value is
   "2026-12-24T02:30:00Z", **Then** the input shows December 23, 2026 at 23:30, and without edits the value
   remains the same moment.
2. **Given** the same settings, **When** the user changes the time to 22:00, **Then** the value delivered is
   "2026-12-24T01:00:00Z".
3. **Given** local in and local out, **When** the user enters 09:00, **Then** the value delivered is 09:00
   with no conversion.
4. **Given** a Date Input with "1990-05-10", **When** it is used on devices in Tokyo, São Paulo and
   Honolulu, **Then** all of them show and deliver May 10, 1990.
5. **Given** the JavaScript Date output, **When** the user picks a moment, **Then** the application receives
   a JavaScript Date for exactly that moment.
6. **Given** an ASP.NET output, **When** the value is sent to a matching .NET type, **Then** it is read without
   custom conversion and represents the same date or moment.
7. **Given** a custom output function, **When** the user picks a date, **Then** the application receives
   exactly what the function returns.
8. **Given** a custom output function that fails, **When** the user picks a date, **Then** the developer
   receives the error, the text on screen is kept and no wrong value is delivered.
9. **Given** a value that does not match the declared input format, **When** the component receives it,
   **Then** it is reported as unreadable and no date is guessed.
10. **Given** a display format with the full month name, **When** the user focuses the input, **Then** it
    changes to a format that can be typed, and returns to the display format on leaving.

---

### User Story 3 - Pick a date from a calendar (Priority: P1)

A user scheduling an appointment opens a calendar, sees which days are available and picks one.

**Why this priority**: A calendar shows weekdays and availability, which typing cannot do.

**Independent Test**: Pick a date next month, a date 40 years ago and a date near unavailable days, first with
a mouse and then with only the keyboard.

**Acceptance Scenarios**:

1. **Given** a closed calendar, **When** the user activates the picker button, **Then** it opens on the current
   value, or on today when empty, and the text already typed is kept.
2. **Given** an open calendar, **When** the user presses the arrow, Page Up, Page Down, Home, End and Enter
   keys, **Then** they can move by day, week and month and pick a date.
3. **Given** an open calendar, **When** the user wants a date 40 years ago, **Then** they can reach it by
   choosing the year and month directly, without going month by month.
4. **Given** unavailable days, **When** the user reaches one, **Then** it is shown and announced as
   unavailable and cannot be picked.
5. **Given** an open calendar, **When** the user presses Escape, **Then** it closes, the value does not
   change and focus returns to the input.
6. **Given** a calendar near the edge of the screen or inside a modal window, **When** it opens, **Then** it
   is fully visible and usable.
7. **Given** a region where the week starts on Monday, **When** the calendar opens, **Then** Monday is the
   first column.

---

### User Story 4 - Make it look and work like the product (Priority: P1)

A developer changes the colors, fonts and layout to match the product, customizes the days and, when that is
not enough, replaces the whole calendar.

**Why this priority**: Customization is part of the public contract and is expensive to add later, so it
applies from the first component onwards.

**Independent Test**: Recreate a design very different from the default, then replace the calendar with a
simple list of dates while keeping the rest of the component.

**Acceptance Scenarios**:

1. **Given** the default theme, **When** the developer changes the primary color and font in one place,
   **Then** the input, calendar and wheels all follow.
2. **Given** two inputs on a page, **When** one is customized, **Then** the other does not change.
3. **Given** custom day content, such as the number of free slots, **When** the calendar opens, **Then** the
   content appears, and selection, keyboard use and announcements still work.
4. **Given** a calendar replaced by the developer, **When** the user picks a date in it, **Then** the input
   applies the same limits, formats, time zones and events as with the default calendar.
5. **Given** a component without its default appearance, **When** it is used with a keyboard and a screen
   reader, **Then** it behaves the same as the styled version.

---

### User Story 5 - Enter a time, alone or with a date (Priority: P2)

A nurse types the exact time a medication was given. A front desk worker chooses one of the available
appointment times from a dropdown, alone or together with a date.

**Why this priority**: It completes the scheduling use case and builds on typing, formats and calendar.

**Independent Test**: Enter times in 12-hour and 24-hour formats with Time Input, choose times with Time Select,
and enter a date with each kind of time in Date Time Input.

**Acceptance Scenarios**:

1. **Given** a 24-hour format, **When** the user types "1430", **Then** the input shows "14:30".
2. **Given** a 12-hour format, **When** the user enters 12:15 AM, **Then** the value is fifteen minutes past
   midnight.
3. **Given** a Time Input with a 15-minute interval, **When** the user types 14:07, **Then** the text is kept
   and reported as outside the interval.
4. **Given** a Date Time Input, **When** the user picks a day in the calendar, **Then** the time already
   entered is kept. If a list of times does not offer it on that day, no other time takes its place (FR-074).
5. **Given** a Date Time Input with a date but no time, **When** the user leaves it, **Then** it is reported
   as incomplete and midnight is not assumed.
6. **Given** a time that does not exist on that day because clocks move forward, **When** the user enters it,
   **Then** it is reported as invalid and is not shifted.
7. **Given** a time that happens twice because clocks move back, **When** the user enters it, **Then** the
   first occurrence is used by default, and the developer is told that the time is ambiguous.
8. **Given** a Time Select from 08:00 to 12:00 with a 30-minute interval, **When** it opens, **Then** it lists
   08:00, 08:30 and so on up to 12:00, positioned at the current value.
9. **Given** an open Time Select, **When** the user types "10", **Then** the first time starting with 10 becomes
   active, and Enter chooses it.
10. **Given** a Time Select with unavailable times, **When** it opens, **Then** they are shown and announced as
    unavailable and cannot be chosen, or are hidden if the developer prefers.
11. **Given** a Time Select that receives 14:07, which is not in its list, **When** it is displayed, **Then** it
    shows 14:07, reports it as outside the interval and does not choose a nearby time.
12. **Given** a Time Select without any available time, **When** it opens, **Then** it shows a message saying so.

---

### User Story 6 - Pick with wheels on a phone (Priority: P2)

A patient or professional on a phone turns wheels with a finger to choose the date and time, as they would
on an iPhone.

**Why this priority**: Small calendars are hard to use by touch, and the medical project also runs on Android.

**Independent Test**: On an iPhone and an Android phone, choose a date of birth and an appointment time with the
wheels, cancel once and confirm once.

**Acceptance Scenarios**:

1. **Given** a phone and the default settings, **When** the user opens the picker, **Then** wheels appear at
   the bottom of the screen with the current value centered, and the on-screen keyboard does not cover them.
2. **Given** open wheels, **When** the user swipes a wheel, **Then** it moves with the finger, slows down and
   stops on a value.
3. **Given** January 31 on the wheels, **When** the user turns the month to February, **Then** the day visibly
   moves to the last valid day, and nothing is delivered before confirmation.
4. **Given** open wheels, **When** the user cancels, **Then** the previous value is kept.
5. **Given** a minimum date, **When** the user turns the wheels past it, **Then** unavailable values look
   unavailable and cannot be confirmed.
6. **Given** a developer who turned the wheels off, **When** the picker opens on a phone, **Then** the calendar
   appears at a size suitable for touch.
7. **Given** a screen reader on a phone, **When** the user reaches a wheel, **Then** its name and value are
   announced, and it can be adjusted without swiping it visually.
8. **Given** a region that writes the month first, **When** the wheels open, **Then** they follow that order.

---

### User Story 7 - Choose a period (Priority: P2)

A user filters appointments from one date to another, or books a room from one date and time to another.

**Why this priority**: Periods are essential for schedules and reports, and combine everything built before.

**Independent Test**: Choose a period of dates and a period of dates with time, by typing, with the calendar and
with the wheels.

**Acceptance Scenarios**:

1. **Given** a range of dates, **When** the user picks a start and moves toward an end, **Then** the days in
   between are highlighted before confirming.
2. **Given** a typed end before the start, **When** the user leaves the input, **Then** the texts are kept, the
   problem is reported and the two values are not swapped.
3. **Given** a range with only a start, **When** the application reads it, **Then** it is reported as
   incomplete.
4. **Given** a maximum period of 30 days, **When** the user chooses 31, **Then** it is reported as too long.
5. **Given** a period in the calendar that crosses an unavailable day, **When** the user tries to choose it,
   **Then** it is refused, unless the developer allows it.
6. **Given** a range of dates with time, **When** the user chooses the same day for both ends, **Then** the end
   time must be later than the start time.
7. **Given** any output format, time zone or custom function, **When** a range is delivered, **Then** both ends
   follow the same settings.
8. **Given** a range of dates delivered as moments, **When** the developer chooses how the end is represented,
   **Then** the last day is delivered as its beginning, its last instant or the beginning of the next day.
9. **Given** the default settings and a range from January 1 to January 31 delivered as moments, **When** the
   delivered value is given back to the component, **Then** it still shows January 1 to January 31.

---

### Edge Cases

- **Opening without editing**: focusing, opening or closing a component never changes its value, even when it
  has seconds that are not displayed.
- **Hidden precision**: when the user edits a value, parts that are not displayed, such as seconds, become zero.
- **Midnight that does not exist**: some days start at 01:00 because of a clock change, as on November 4, 2018
  in São Paulo. A date delivered as a moment uses the first moment of that day.
- **Leap years**: February 29 is accepted only in leap years, including 2000 and excluding 1900.
- **Far dates**: birth dates before 1970 and expiration dates after 2038 work in every format.
- **Changed time zone rules**: past dates use the rules in force at that time, not today's rules.
- **Value with an explicit offset**: the offset in the value takes precedence over the input zone setting.
- **Value changed by the application during typing**: the new value is shown and no change event is emitted.
- **Settings changed while in use**: changing the format, zone or limits updates the display, but not the moment
  or date represented.
- **Midnight passes while the page is open**: the "today" mark is correct the next time the picker opens.
- **Phone rotated or keyboard opened** while the wheels are open: the current selection is kept.
- **Component removed while open**: nothing is left behind and the page is not blocked.
- **Digits and characters of other scripts**: characters that do not fit the format are ignored without
  erasing what was already typed.

## Requirements *(mandatory)*

### Functional Requirements

#### Components and entry

- **FR-001**: The library MUST provide Date Input, Date Time Input, Time Input, Time Select and Date Range Input,
  with the same options, events and behavior in every supported framework.
- **FR-002**: Date Range Input MUST work with dates or with dates and times, as chosen by the developer.
- **FR-003**: In Date Input, Date Time Input and Date Range Input, developers MUST be able to choose between typing
  with a picker, typing only and picking only. Time Input is for typing, and Time Select is for choosing.
- **FR-004**: Typing MUST add separators automatically, accept values typed with or without separators, and
  allow editing at any position.
- **FR-005**: Pasting MUST accept the current format and the international year-month-day format. Ambiguous text
  MUST be reported as invalid rather than guessed.
- **FR-006**: Components MUST NOT correct, limit, swap or complete a typed value without the user's action.
- **FR-007**: Two-digit years MUST be refused by default. Developers MUST be able to accept them by stating the
  rule that chooses the century.
- **FR-008**: Components MUST support disabled, read-only, required and invalid states, clearing, and an example
  of the expected format while empty.
- **FR-009**: Dates from year 1 to year 9999 MUST be supported.
- **FR-077**: Developers MUST be able to add arrow keys that change the day, month, year or part of the time under the
  cursor.

#### Validity and limits

- **FR-010**: Developers MUST be able to set minimum and maximum values, unavailable dates, unavailable weekdays
  and a function that decides whether a date or time is available.
- **FR-011**: Time entry MUST support 12-hour and 24-hour formats, optional seconds and a configurable interval.
- **FR-012**: Date Range Input MUST support minimum and maximum lengths.
- **FR-013**: Components MUST report the specific reason a value is not valid: incomplete, impossible, out of
  range, unavailable, outside the interval, wrong order, too short or too long.
- **FR-014**: While the text is not a valid value, the value delivered MUST be empty and accompanied by the reason.
- **FR-015**: Limits MUST apply equally to typing, calendar, wheels and any replacement picker.

#### Formats

- **FR-016**: Developers MUST be able to choose the display format from regional short, medium and long formats, or
  define a pattern combining day, month, year, weekday, hours, minutes, seconds and day period.
- **FR-017**: Developers MUST be able to set a separate format for typing when the display format cannot be typed.
- **FR-018**: Developers MUST be able to provide functions that customize how a value is read, displayed and
  delivered.
- **FR-019**: Month and weekday names, field order and first day of the week MUST follow the configured region,
  and each MUST be replaceable.
- **FR-020**: The formats below MUST be available for both input and output:

  | Format | Result | Date | Date time | Time |
  |--------|--------|:----:|:---------:|:----:|
  | Standard text | ISO 8601, such as `2026-12-24` or `2026-12-24T14:30:00Z` | ✓ | ✓ | ✓ |
  | Pattern text | Any pattern, such as `24/12/2026 14:30` | ✓ | ✓ | ✓ |
  | JavaScript Date | A Date object | ✓ | ✓ | * |
  | Timestamp | Milliseconds or seconds since 1970 | ✓ | ✓ | * |
  | ASP.NET `DateOnly` | `2026-12-24` | ✓ | | |
  | ASP.NET `TimeOnly` | `14:30:00` | | | ✓ |
  | ASP.NET `DateTime` | `2026-12-24T14:30:00`, with `Z` for UTC | ✓ | ✓ | |
  | ASP.NET `DateTimeOffset` | `2026-12-24T14:30:00-03:00` | ✓ | ✓ | |
  | ASP.NET legacy JSON | `/Date(milliseconds)/` | ✓ | ✓ | |
  | .NET ticks | Whole number delivered as text, to avoid losing precision | ✓ | ✓ | |
  | Separate parts | Year, month, day, hour, minute and second | ✓ | ✓ | ✓ |
  | Custom | Whatever the developer's function returns | ✓ | ✓ | ✓ |

  \* Requires a reference date, because a time alone is not a moment.

- **FR-021**: Input and output formats MUST be independent, so a component can receive one and deliver another.
- **FR-022**: Custom functions MUST receive the parts of the value, the exact moment when there is one, and the
  settings in use.
- **FR-023**: A failure in a custom function MUST be reported to the developer and MUST NOT erase what the user typed
  or deliver an incorrect value.
- **FR-024**: In a regular form submission, the value MUST be sent as text in the chosen output format, or as
  standard text when the output is not text.

#### Time zones

- **FR-025**: Input, display and output zones MUST be set independently. Each MUST accept UTC, the device's local
  time or a named zone, such as the clinic's.
- **FR-026**: Any combination MUST work, including:

  | Input | Display | Output | Typical use |
  |-------|---------|--------|-------------|
  | UTC | Local | UTC | Server stores UTC, user sees their own time (default) |
  | UTC | UTC | UTC | Technical records |
  | Local | Local | Local | Systems that do not use time zones |
  | Local | Local | UTC | Moving a legacy system to UTC |
  | UTC | Named zone | UTC | Appointment shown in the clinic's time, wherever the user is |

- **FR-027**: A calendar date without a time MUST NOT be converted between zones, so a birth date is the same day
  everywhere.
- **FR-028**: When a calendar date is delivered as a moment, it MUST be the first moment of that day in the output
  zone. When it is received as a moment, the day MUST be read in the input zone.
- **FR-029**: A time without a date MUST NOT be converted between zones unless the developer provides a reference
  date.
- **FR-030**: Conversions MUST use the time zone rules in force on the date in question.
- **FR-031**: Times skipped by a clock change MUST be reported as invalid. For repeated times, the developer MUST be
  able to choose the first or second occurrence.
- **FR-032**: "Today" and "now" MUST be calculated in the display zone.
- **FR-033**: Developers MUST be able to show the display zone next to the value.
- **FR-034**: When a range of dates is delivered as moments, developers MUST be able to deliver its end as the start
  of the last day, the last instant of that day or the start of the next day. The default MUST be the start of the
  next day, so a filter for "from the start until before the end" includes the whole last day. An end received as a
  moment MUST be read by the same rule, so the range shown is always the range chosen. Ranges delivered as dates
  without time MUST deliver the last day itself.

#### Calendar

- **FR-035**: The calendar MUST allow choosing the month and year directly, moving between months, and returning to
  today.
- **FR-036**: The calendar MUST mark today, the selection, unavailable days and, for ranges, the period being chosen.
- **FR-037**: Developers MUST be able to show one or more months at once.
- **FR-038**: The calendar MUST stay in the visible area, including inside native modal windows.
- **FR-039**: Developers MUST be able to choose whether the picker closes after a selection.

#### Mobile wheels

- **FR-040**: Wheels MUST be optional. Developers MUST be able to use them on phones only, on every device or not at
  all. Time Select MUST show its times in a single wheel.
- **FR-041**: The wheels MUST look and behave the same on iPhone and Android, with movement that follows the finger.
- **FR-042**: The wheels MUST show the parts required by the component, in the order of the configured region.
- **FR-043**: The value MUST only be delivered after the user confirms. Closing without confirming MUST keep the
  previous value.
- **FR-044**: Typing MUST remain available on phones unless the developer chooses picking only, and MUST show a numeric
  keyboard when the format only has digits.

#### Customization

- **FR-045**: Developers MUST be able to change colors, fonts, sizes, spacing, corner radius, borders and shadows for the
  whole application, for one area of a page or for a single instance.
- **FR-046**: Every visible part, including days, header, wheels and buttons, MUST accept the developer's styles
  through stable, documented names, without forcing them to win over the library's own.
- **FR-047**: Developers MUST be able to replace the content of icons, days, header and footer, for example to add
  shortcuts such as "Today" or "Last 7 days".
- **FR-048**: Developers MUST be able to replace the entire calendar or the wheels with their own component, which
  receives the current value, limits and settings, and can select, confirm and close.
- **FR-049**: Every component MUST be usable without its default appearance, keeping behavior and accessibility.
- **FR-050**: Light and dark themes MUST be available and follow the system by default. The default primary color MUST
  be the blue of the LuanUI logo.
- **FR-051**: Style settings and part names are part of the public contract. Renaming or removing one MUST be treated
  as a breaking change.

#### Integration and accessibility

- **FR-052**: Applications MUST be able to control the value and be notified when the user changes it. Changes made by
  the application MUST NOT produce that notification. For moments, the notification MUST include the name of the
  display zone, such as "America/Sao_Paulo", so the application can send it to a server that produces reports in the
  user's time.
- **FR-053**: Components MUST take part in the usual form behavior of each framework, including submission, reset and
  validation, and work with native labels and with messages provided by the application.
- **FR-054**: Components MUST meet WCAG 2.2 level AA, be fully usable with a keyboard and a screen reader, and have
  visible focus.
- **FR-055**: Touch targets MUST measure at least 44 by 44 pixels in the wheels and in the calendar on phones, and at
  least 24 by 24 pixels elsewhere.
- **FR-056**: Animations MUST be removed or reduced when the user prefers reduced motion.
- **FR-057**: Built-in texts MUST exist in English, Portuguese and Spanish, follow the language of the browser, fall
  back to English, and each MUST be replaceable by the developer.
- **FR-058**: Components MUST NOT send, store or log values, and MUST work without an internet connection.

#### Original and dependency-free code

- **FR-059**: Components MUST NOT include or require third-party code at run time, other than the framework itself.
  Date calculations, formatting, calendar and wheels MUST be written for LuanUI on top of what the browser provides.
- **FR-060**: Code, styles, tests and texts MUST be original. Contributors, including AI assistants, MUST NOT copy or
  closely adapt source code from other projects. Public standards and official platform documentation MAY be used as
  references.
- **FR-061**: Other products MAY inspire features and behavior, but their names, icons, images and distinctive visual
  designs MUST NOT be reproduced.

#### Lightweight

- **FR-062**: Applications MUST only deliver the components they use, and MUST be able to leave out the calendar and
  the wheels when they are turned off or replaced.
- **FR-063**: Components MUST stay within these budgets, measured as compressed code plus styles, excluding the framework:

  | What the application uses | Budget |
  |---------------------------|--------|
  | Date Input with typing only | 9.5 KB |
  | Time Input, complete | 11 KB |
  | Time Select, complete | 14.5 KB |
  | Date Input, complete: with calendar and wheels | 16 KB |
  | Date Time Input, complete | 19.5 KB |
  | Date Range Input, complete | 23 KB |
  | All five components | 34 KB |

  Some were raised, by 0.5 to 2 KB, for the fixes of 0.1.1.

- **FR-064**: Components MUST NOT run background work while idle or after being removed from the screen.

#### Quality

- **FR-065**: Automated tests MUST cover 100% of the statements, branches, functions and lines written for the library.
  Code MUST NOT be excluded to reach the target. An unavoidable exclusion MUST be explained next to it and approved by
  the maintainer.
- **FR-066**: Every acceptance scenario MUST have an automated test in a real browser. Behavior is written once, so
  its scenarios run in one target. What connects a component to a framework (options, values, events, templates and
  forms of the framework) MUST be tested in each supported framework. Checks that cannot be automated, such as screen
  reader reviews, MUST be recorded.
- **FR-067**: Conversions MUST be tested with the device set to at least São Paulo, UTC, New York, Kolkata, Tokyo and
  Honolulu, including days with clock changes. Only the conversions need to be repeated in each zone.
- **FR-068**: Every proposed change MUST pass type, style, test, coverage, accessibility, appearance and size checks.
  Failing checks MUST NOT be skipped, and every fixed defect MUST gain a test.
- **FR-069**: Every component MUST have documentation in English with its options, events, style settings and keyboard
  use, one example per framework, and a guide to choosing formats and time zones.
- **FR-070**: All code, comments, names, messages, tests, documentation, branches and commits MUST be in English.

#### Time Select

- **FR-071**: Time Select MUST generate its list from a start, an end and an interval, and MUST also accept a list of
  times provided by the application.
- **FR-072**: Time Select MUST let users find a time by typing its first digits, clear it when optional, and see
  unavailable times, which developers MUST be able to hide.
- **FR-073**: Developers MUST be able to customize the content of each time in the list, such as "10:30, 2 places left".
- **FR-074**: Date Time Input and Date Range Input MUST let developers choose whether the time is typed or chosen from
  a dropdown, with the same behavior as Time Input and Time Select. When the available times depend on the date, the
  list MUST follow the chosen date. When the user picks a date that does not offer the time they had, no other time
  MUST be selected, and nothing MUST be delivered until they choose one. A time the component refuses on that date MUST
  stay visible with the reason. A time it would accept, which only the list of that date leaves out, MUST be removed
  from the field, leaving the date incomplete. On a field without a time, no time MUST be selected or highlighted in the
  list or the wheel until the user chooses one, and screen readers MUST be told to choose.

#### Style options

- **FR-076**: Every component MUST have options that receive the developer's CSS classes and CSS declarations for each of
  its visible parts, so one instance can be styled where it is used. They MUST be added to the library's own classes,
  never replace them, and MUST work the same way in every supported framework.

#### Third-party tools

- **FR-075**: The project MUST use as few third-party packages as possible, including development tools. A package MAY be
  added only when the browser, the tools already in use or a small amount of original code do not solve the problem. MIT
  licensed packages MUST be preferred, and the reason for any other license MUST be recorded in the plan. This does not
  relax FR-059: nothing from third parties is delivered to applications.

### Key Entities

- **Calendar date**: a year, month and day, with no time and no zone.
- **Time of day**: hours, minutes and optional seconds, with no date and no zone.
- **Moment**: an exact point in time, the same everywhere, shown differently in each zone.
- **Range**: a start and an end of the same type.
- **Format**: how a value is written when it enters, is shown, is typed or leaves.
- **Zone**: UTC, the device's local time or a named place whose clock is followed.
- **Validity**: whether a value can be used and, if not, the specific reason.
- **Picker**: the calendar, the wheels or a replacement supplied by the developer.
- **Theme**: the colors, fonts, spacing and shapes shared by the components.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In the full table of input, display and output formats and zones, 100% of delivered values represent
  the date or moment entered.
- **SC-002**: A date of birth is the same day on devices in all six tested zones, in every output format whose value is
  read back with the same settings.
- **SC-003**: 100% of acceptance scenarios pass in every supported framework before a component is released.
- **SC-004**: An experienced user types a known date in under 5 seconds without using the mouse.
- **SC-005**: At least 90% of test participants choose a date of birth and an appointment time on a phone on their first
  attempt without help.
- **SC-006**: A developer connects a Date Time Input to a server that stores UTC, showing local time, in under 10 minutes
  using only the documentation and without writing conversion code.
- **SC-007**: A calendar replacement works with the default input without changing library code.
- **SC-008**: Every accepted change reports 100% coverage, and automated accessibility checks find zero WCAG 2.2 AA
  violations.
- **SC-009**: Every size budget is met in every supported framework, with zero third-party packages at run time.
- **SC-010**: Opening the calendar and turning the wheels feel immediate, with a response within 100 milliseconds on a
  mid-range phone.
- **SC-011**: The complete test suite passes 20 consecutive runs without an intermittent failure before each release.

## Out of Scope

- A complete schedule or agenda screen, recurring events and reminders.
- Ranges of time without a date, selection of several separate dates, and selection of only a month, year or week.
- Calendars other than the Gregorian calendar.
- Relative text such as "tomorrow" or "in two weeks".
- Holiday lists. The application provides unavailable dates.
- Other components, such as the dropdown with autocomplete, which will have their own specs.

## Assumptions

- "Hour" in the original request means a time of day with hours and minutes, with optional seconds. The maintainer
  later asked for two versions, one typed and one with a dropdown, which became Time Input and Time Select.
- By default, Date Time Input receives and delivers standard text in UTC and shows local time. Date Input uses
  year-month-day text, and Time Input uses 24-hour text.
- Without a configured region, components follow the regional format of the device.
- Phones use wheels by default, while tablets and computers use the calendar.
- "iPhone-style" refers to how the wheels work. Their appearance is designed for LuanUI.
- "Native" and "no third-party code" apply to what is delivered to applications. Tools used only to develop, build
  and test, such as Mitosis, are allowed.
- The supported frameworks are the ones listed in the project constitution, in the current and previous major versions
  of the main browsers and system web views.
- Size budgets are initial targets. The plan must check them against a real build in every framework, and changing one
  requires the maintainer's approval.
- Time zone rules come from the user's device, so their accuracy depends on it being up to date.
- Full coverage shows that all code runs during the tests, not that it is correct. It complements the acceptance
  scenarios and does not replace them.
