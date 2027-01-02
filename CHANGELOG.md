# Changelog

The packages are on npm as `@luanui/<framework>`.

## 0.1.2 (unreleased)

### Fixed

- Signature Input: a browser that darkens pages by itself, as some phones do at night, showed dark ink on dark paper, so
  the signature could not be seen. The paper now stays as it is. The image that is delivered is still transparent.
- Angular: using one component in a form no longer brings the code of the others to the application. A Date Input with
  the calendar adds about 16 KB compressed instead of 30, and a Lookup about 17 KB instead of 42.

## 0.1.1 (2027-01-01)

### Added

- The supported browsers, in the READMEs and on the site.
- Attachment Input: optional `resetKey`. When it changes, the input is emptied and uploads in progress are aborted.
- React: `@luanui/react/formats`, `@luanui/react/pickers` and `@luanui/react/addons` have no `'use client'` mark, so a
  Server Component can call them. The main entry gives the same functions, as before.

### Behavior changes

- With `step` above 1, a time with seconds is refused as `off-interval` by the Time Input, the Time Range and the Time
  Select.
- Without `format` or `locale`, the hints, the values and the names that depend on the region of the device appear just
  after the component is on the page, so that a page rendered on a server matches the browser.
- Angular outputs are typed. An application with `strictTemplates` may now see type errors in its handlers.
- Tab in a Lookup or Tag Input that works as a select goes to the buttons of the list before leaving it.
- `onSearchClose` is called before the change that a choice in the sub-search makes.
- The buttons of each side of a period are named after it, such as "Choose a date: Start", and `PickerState` has a new
  optional `side` field with that name.
- Toast: calls for the same message share it, and it closes only when every one of them has called its `close()`. The
  close button and Escape still close it at once. A handle that was closed no longer updates the message.
- Toast: a message with an action stays until closed, unless it has its own `duration`, and screen readers hear the
  label of the action.
- Date Time and Date Range: the zone shown by `showZone` is part of the description of the fields.
- A value written back late is recognized as such for ten seconds after the last change. Later, a value that the person
  had passed through is shown when the application sets it; only a late empty value is still ignored.
- Signature Input: the focus goes to the drawing area, not to the hidden file input, which screen readers no longer
  offer as a button to choose a file.
- Text being composed by an input method is read once the composition ends, in the date and time fields.
- A time shown by the wheels for a value that is not in the list is `--:--` until a time is chosen.
- A time of `min` or `max` written without the leading zero, such as `9:00`, now applies.
- The days of a period calendar are also named after the side being chosen, the two ends of the period after what they
  are, and `renderDay` is told that both ends are selected.
- On phones and tablets, the list of the Time Select, the Lookup and the Tag Input closes when the page is tapped outside.
- Schedule: the column selector has at least 16 pixels, so that iOS does not zoom the page.
- A Toaster inside a closed dialog or a hidden container shows its messages on the page.

### Fixed

- A value written back late, as after a server, no longer replaces what was typed or chosen since.
- A rule or format function written in the markup that fails no longer makes the component draw forever.
- Dates and times: repeated and skipped hours of a clock change, limits, resets, pasted moments, two-digit years and
  formats or options that change after mount.
- Pickers: keyboard from right to left, focus and months of the calendar, its place in the window, periods chosen with
  `closeOnSelect: false`, wheels whose times arrive late and `onClose` when a field is removed.
- Lookup, Tag Input and sub-search: lists that arrive or change while open, the keyboard cursor, the focus, input
  methods, dependent fields and events that reached the form of the application.
- Attachment Input, Data Table, Schedule, Signature Input, Toast, Masked Input and Number Input: focus, disabled
  `fieldset`, right-to-left pages and values that change from outside.
- Angular forms: reset gives back the defaults of the controls, and validation follows limits that change.
- React type declarations work with the first `@types/react` of React 18, and an application using Vue no longer keeps
  the components it does not import.
- The packages have keywords, a home page and a place to report bugs.
- React 19: the Attachment Input without `upload` did not send the chosen files with the form. This is also in 0.1.0.
- Tag Input: the list says that several records can be chosen.
- Schedule: an appointment is no longer described by the same text as its name.
- Svelte: the components compile in an application that sets `runes: true` for every file.
- A `resolveYear` or a `valueFormat` that fails no longer removes the field or makes it draw forever.
- Dates and times: a new `format` no longer rereads a refused date, a refused value is checked again once the rule
  answers, arrows skip what is unavailable, wheels from right to left and events of the calendar lists that reached the
  form.
- Lookup and Tag Input: text of the sub-search, disabled `fieldset`, endless requests, late choices, clicks lost when
  the tags fold and focus in `renderTag`.
- Masked, Number, Attachment and Signature Inputs: right-to-left pages, cursor and selection, announcements, relative
  addresses with a colon and a disabled `fieldset`.
- Angular forms: a reset button no longer marks the controls dirty, also inside a shadow root.
- Time Range: after a reset gives back a first value that is not a period, a later `null` empties it.
- Data Table: where a click does not focus a checkbox, as in Safari, a `selected` written back late no longer unmarks
  newer choices.
- From right to left, the list of times, the calendar and wheels dialog and the list of the Lookup and the Tag Input
  line up with the right side of the field.
- React: what is typed as the component draws a new value or option is no longer overwritten by the old text.
- Data Table, Schedule and Toast: disabled rows, held keys, media in cells, nested tables, late or older data,
  `duration: Infinity` and focus inside a shadow root.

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
