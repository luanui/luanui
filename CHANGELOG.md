# Changelog

The packages are on npm as `@luanui/<framework>`.

## 0.1.0

### Added

- Masked Input, Number Input and Attachment Input, in the five frameworks: fixed shapes, exact decimals in the way of
  each region, and files with rules, uploads, camera, removal of the place of a photo and reduction of images.
- Toast, Schedule, Signature Input, Time Range and Data Table, in the five frameworks: messages from anywhere, day and
  week views with booking and moving, signatures drawn or typed, a period within a day, and records in columns with
  sorting, pages and selection.
- Date Input for React, Vue, Svelte, Angular and Web Components, with typing, limits and validation messages.
- Value and output formats, with time zones and formats of your own.
- Display format used while the field is not focused.
- Calendar, wheels for phones and a choice between them by device, each one optional.
- Clear button, arrow keys and shortcuts of days, each one optional.
- English, Portuguese and Spanish, following the language of the browser.
- Light and dark theme, sizes and style options.
- `v-model` in Vue, and `ngModel` and reactive forms in Angular.
- A site with documentation and a live demo.
- Support for React 18 and 19 and for Angular 21 and 22.
- Each Web Component can be imported alone, such as `@luanui/webcomponent/masked-input`, with its types, and so can
  the extras, such as `@luanui/webcomponent/pickers` and `@luanui/webcomponent/toast`. An element that is moved in the
  page keeps what was typed, drawn and chosen.
- Date Time Input, in the five frameworks: a moment in UTC or in a zone, shown and typed in another, with the
  calendar, the wheels, the extras and the formats of the Date Input.
- Time Input, in the five frameworks: a time of day with limits that may cross midnight, an interval, the clear
  button, the arrow keys and formats of its own.
- Time Select, in the five frameworks: times generated or given, unavailable ones shown or hidden, found by their
  digits, with content of your own, and a single wheel.
- Date Range Input, in the five frameworks: a period as dates or as dates with time, with length limits, unavailable
  days, a calendar that marks the period and wheels.
- A page for each component on the site, with the same playground, events and sections.
- `timeSlots()`: the time of a Date Time Input, or of a period with time, chosen from a list that follows the day.
  No time is selected for the person.
- `patternDateTime()`, a text format of your own pattern for a date with a time.
- `partStyles()`, classes and styles for any visible part of one input.
- Lookup, in the five frameworks: one record of a list or of the server of the application, as a select with a search
  field or as an input that searches while typing, with details, groups, parts, full screen on phones and `v-model`,
  `ngModel` and reactive forms.
- Tag Input, in the five frameworks: several records or words as tags, with limits, pasted lists and keyboard removal.
  On phones its search is left with a Done button.
- `subSearch()`: a larger search for both, with filters, steps, places to open and areas that can be replaced.
- Templates of the items, the chosen record, the tags, the group titles and nothing found: render functions in React,
  slots in Vue, `ng-template` in Angular, snippets in Svelte and functions in Web Components.
- Names of the months and days of the week of your own, in the `texts` of a picker.
- Formats of your own and display functions receive the settings in use.
- `listLabel` of the Time Select, the name of its list.

### Changed

- `renderHeader` of the calendar takes the place of its header instead of adding to it.

### Fixed

- Turning one wheel no longer pulls back another one that is still moving.
- Confirming the wheels takes what they show, even before they stop.
- The site fits screens 320 pixels wide.
- A typed value refused by a limit is checked again when the limit changes.
- With large text, the input gets narrower with its parent instead of being cut off.
- The time of the calendar has its own area, with a field like the lists above it and a filled confirm button.
- The site is at https://luanui.github.io/, and the previous addresses lead to it.
- In React, a Date Time Input that starts with a value shows its clear button.
- The time and the confirm button of the calendar stay in sight on a phone lying down.
- The site has addresses without `#`, shows wheels on phones fits them with large text and shows its tables without cutting on phones.
