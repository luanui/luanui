# Feature Specification: Data Entry Inputs

**Feature Branch**: `003-data-entry-inputs`

**Created**: 2026-12-24

**Status**: Draft

**Input**: User description (translated and condensed): "Add the three suggested inputs to the spec: Masked Input,
Number Input and Attachment Input. Do not implement anything yet."

## Overview

Registration and clinical forms repeat three needs that native elements do not meet well: text with a fixed shape,
numbers with a unit or a currency, and files with a preview and a visible upload.

| Component | Value | Example |
|-----------|-------|---------|
| **Masked Input** | Text without the separators | CPF, CNPJ, phone number, postal code, health card |
| **Number Input** | An exact decimal number | Weight, temperature, price |
| **Attachment Input** | One or more files | Exams, photos, signed documents |

### Why Not the Native Elements

- **Text input**: it can refuse a wrong text, but does not add separators or keep the cursor in place while typing.
- **Number input**: it depends on the browser's language for the decimal separator, may change its value with the mouse
  wheel, reports unreadable text as empty and cannot show a unit or a currency.
- **File input**: it has no preview, progress, removal of a single file or list of files already saved.

### Rules Shared With the Date Inputs

The requirements on accessibility, customization, original and dependency-free code, privacy, quality, language and
documentation in [001-date-time-inputs](../001-date-time-inputs/spec.md) also apply here: FR-045, FR-046, FR-049 to
FR-061, FR-064 to FR-066, FR-068 to FR-070, FR-075 and FR-076. In FR-052, the zone name does not apply.

For FR-076, these components take classes and styles for the field and for the whole component only. Their parts have
fixed class names, which a developer styles from `rootClass`.

### Suggested Delivery

| Sprint | Delivers | Stories |
|--------|----------|---------|
| 1 | Masked Input | US1, US2 |
| 2 | Number Input | US3, US4 |
| 3 | Attachment Input, choosing and checking files | US5 |
| 4 | Attachment Input, sending files and phones | US6, US7 |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Type text with a fixed shape (Priority: P1)

A front desk worker types a CPF from a document. The input adds the dots and the dash, and says when it is wrong.

**Why this priority**: Documents, phone numbers and postal codes appear in almost every registration form.

**Independent Test**: With the shape of a CPF, enter, correct, paste and clear a number using only the keyboard.

**Acceptance Scenarios**:

1. **Given** the shape `000.000.000-00`, **When** the user types "52998224725", **Then** the input shows
   "529.982.247-25" and delivers "52998224725".
2. **Given** a complete text, **When** the user replaces a character in the middle, **Then** the cursor stays where the
   edit was made.
3. **Given** an empty input, **When** the user pastes the text with or without separators, or with spaces around it,
   **Then** the result is the same.
4. **Given** a rule from the application that checks the last digits, **When** the user completes a CPF that fails it,
   **Then** the text is kept and reported as invalid, and no value is delivered.
5. **Given** a text with characters missing, **When** the user leaves the input, **Then** it is reported as incomplete.
6. **Given** a shape that accepts letters and digits, **When** the user types a lowercase letter, **Then** it is accepted
   and shown in uppercase if the developer asked for it.
7. **Given** a character that the position does not accept, **When** the user types it, **Then** it is ignored and nothing
   else changes.

---

### User Story 2 - Accept more than one shape (Priority: P1)

A phone number may have eight or nine digits after the area code. A single field may accept a CPF or a CNPJ.

**Why this priority**: Without it, the most common phone field in Brazil cannot be built with the component.

**Independent Test**: With the two shapes of a Brazilian phone number, type ten digits, then one more, then erase it.

**Acceptance Scenarios**:

1. **Given** the shapes `(00) 0000-0000` and `(00) 00000-0000`, **When** the user types the eleventh digit, **Then** the
   text changes to the second shape without losing the cursor.
2. **Given** the second shape, **When** the user erases one digit, **Then** the text returns to the first.
3. **Given** a complete text in either shape, **When** the user leaves the input, **Then** it is accepted.
4. **Given** a rule from the application, **When** it chooses the shape from what was typed, **Then** its choice is used.

---

### User Story 3 - Enter a measurement (Priority: P1)

A nurse records a weight of 72,5 kg and a temperature of 36,8 °C.

**Why this priority**: A number misread by ten times is a clinical risk. The component must never guess.

**Independent Test**: With the Brazilian and the American regions, enter, correct, paste and clear decimal numbers.

**Acceptance Scenarios**:

1. **Given** the Brazilian region and the unit "kg", **When** the user types "72,5", **Then** the input shows the number
   with its unit and delivers 72.5.
2. **Given** the decimal separator of the numeric keypad, **When** it differs from the region's, **Then** typing it once
   works as the region's separator.
3. **Given** one decimal place allowed, **When** the user types a second one, **Then** it is not accepted, and the number
   is never rounded.
4. **Given** a pasted text such as "1.234" that may be read in two ways, **When** the region does not resolve it, **Then**
   it is reported as ambiguous and no value is delivered.
5. **Given** a maximum of 300, **When** the user types 725, **Then** the text is kept and reported as above the maximum.
6. **Given** a focused input, **When** the user turns the mouse wheel, **Then** the page scrolls and the number does not
   change.
7. **Given** a unit, **When** a screen reader reads the input, **Then** the unit is announced with it.
8. **Given** an empty input, **When** the form is sent, **Then** the value is empty and never zero.
9. **Given** the Brazilian region, **When** the user types by hand a number that can be read in more than one way, such
   as "1.500" in a price, **Then** what was typed is kept and reported as ambiguous, and no value is delivered until the
   user corrects it.
10. **Given** something that does not fit a number, such as "72 5", "120/80" or "36,8" in the entry that starts from the
    cents, **When** it is typed or pasted, **Then** it is not dropped: the text is kept and reported, and no value is
    delivered.

---

### User Story 4 - Enter an amount of money (Priority: P2)

A clerk enters the price of an appointment, R$ 1.234,56.

**Why this priority**: It uses the same component as measurements, with a currency and thousands separators.

**Independent Test**: Enter the same amount in Brazilian reais, US dollars and Japanese yen.

**Acceptance Scenarios**:

1. **Given** Brazilian reais, **When** the user types "1234,56", **Then** the input shows "R$ 1.234,56" after leaving and
   delivers exactly 1234.56.
2. **Given** the entry that starts from the cents, chosen by the developer, **When** the user types "123456", **Then** the
   input shows "R$ 1.234,56" as they type.
3. **Given** a currency without cents, **When** the input is displayed, **Then** it does not accept decimal places.
4. **Given** a minimum of zero, **When** the user types a minus sign, **Then** it is not accepted: the text is reported and no
   value is delivered.
5. **Given** an amount with more digits than a common number can hold exactly, **When** it is entered, **Then** the
   delivered text has every digit.

---

### User Story 5 - Choose and check files (Priority: P2)

A front desk worker attaches two exams and a photo, notices a wrong file and removes it.

**Why this priority**: It is useful without any upload, because the files can be sent with the form.

**Independent Test**: Choose, drop, preview, refuse and remove files, then send the form.

**Acceptance Scenarios**:

1. **Given** an empty input, **When** the user chooses files, drops them or pastes an image, **Then** each is listed with
   its name and size.
2. **Given** an image, **When** it is listed, **Then** a small preview is shown. Other files show their type.
3. **Given** accepted types, a maximum size and a maximum quantity, **When** a file breaks a rule, **Then** it is refused
   with its name and the reason, and the other files are kept.
4. **Given** listed files, **When** the user removes one with the keyboard or the pointer, **Then** the removal is
   announced and focus moves to a neighboring file.
5. **Given** a file whose content does not match its extension, **When** it is chosen, **Then** the application can check
   it and refuse it.
6. **Given** a file already chosen, **When** the user chooses it again, **Then** the developer's rule decides whether it is
   repeated, and by default it is not.
7. **Given** a form without an upload function, **When** it is sent, **Then** the files go with it, as in a native input.

---

### User Story 6 - Follow the upload (Priority: P2)

A professional sends a large exam over a slow connection and keeps filling in the form.

**Why this priority**: Large files on slow connections are the common case, and a silent failure loses a document.

**Independent Test**: With a simulated server, send files that succeed, fail, take long and are canceled.

**Acceptance Scenarios**:

1. **Given** an upload function from the application, **When** files are chosen, **Then** each shows its progress and can
   be canceled.
2. **Given** a failed upload, **When** the user chooses to try again, **Then** only that file is sent.
3. **Given** uploads in progress, **When** the user sends the form, **Then** the input reports that it is not ready.
4. **Given** files already saved, **When** the screen opens, **Then** they are listed with the new ones and can be opened
   or removed according to the application's rules.
5. **Given** a saved file, **When** the user removes it, **Then** the application is told and can ask for confirmation or
   refuse.
6. **Given** an input removed from the screen, **When** there are uploads in progress, **Then** the application is told that
   it can cancel them.

---

### User Story 7 - Photograph a document (Priority: P3)

A patient sends a photo of a document from a phone.

**Why this priority**: Phones already offer the camera in the native file chooser. This makes it direct and checks quality.

**Independent Test**: On an iPhone and an Android phone, take a photo, review it, replace it and send it.

**Acceptance Scenarios**:

1. **Given** a phone and the camera option chosen by the developer, **When** the user activates the input, **Then** the
   camera opens directly, and choosing an existing file is still possible.
2. **Given** a photo with location data, **When** the developer asks for its removal, **Then** the delivered file does not
   contain it.
3. **Given** a maximum image size chosen by the developer, **When** a larger photo is taken, **Then** it is reduced, and the
   user is told that it was.

---

### Edge Cases

- **Digits of other scripts or full-width digits**: they are ignored in the same way as in Date Input.
- **Separators that the user types**: in Masked Input they are accepted when they are in the right place and ignored
  elsewhere. In Number Input a text that does not have a single reading is kept and reported.
- **Saved text that does not fit the shape**: it is shown as it is, reported as unreadable and never cut.
- **Leading zeros**: they are kept in Masked Input and have no meaning in Number Input.
- **Negative zero, "1e5" and "Infinity"**: they are not accepted as numbers.
- **Value changed by the application during typing**: the new value is shown and no change event is emitted.
- **Region changed while in use**: the number stays the same and only its appearance changes.
- **Empty file, folder or very long file name**: empty files are reported, folders are refused and names are shown in full
  to screen readers.
- **Images and documents that contain code**: previews never execute them.
- **Connection lost during an upload**: it is reported as a failure, and the file stays in the list.

## Requirements *(mandatory)*

### Functional Requirements

#### Masked Input

- **FR-001**: The library MUST provide Masked Input, Number Input and Attachment Input, with the same behavior in every
  supported framework.
- **FR-002**: Developers MUST be able to define a shape with positions for digits, letters or both, and fixed characters.
- **FR-003**: Developers MUST be able to provide several shapes, chosen by length or by their own rule.
- **FR-004**: Typing, erasing and pasting MUST follow the same principles as Date Input: separators are added as needed,
  the cursor stays in place and characters that do not fit are ignored.
- **FR-005**: The value MUST be delivered without fixed characters by default, and developers MUST be able to receive it with
  them.
- **FR-006**: Developers MUST be able to provide a rule that accepts or refuses a complete text, with its own message.
- **FR-007**: Masked Input MUST NOT include rules or shapes for specific documents or countries. The documentation MUST have
  complete examples for CPF, CNPJ with letters, Brazilian phone numbers and postal codes.
- **FR-008**: Developers MUST be able to hide part of the text while the input is not focused, for sensitive documents,
  also while it is incomplete or refused.

#### Number Input

- **FR-009**: Numbers MUST be typed and shown with the separators of the configured region, or of the device by default.
- **FR-010**: The value MUST be delivered as exact decimal text by default, such as "1234.56". Developers MUST be able to
  receive a number instead.
- **FR-011**: Developers MUST be able to set the minimum, the maximum, the number of decimal places, whether negative numbers
  are accepted, and a unit or a currency.
- **FR-012**: The input MUST NOT round, limit or change a typed number without the user's action.
- **FR-013**: Text that can be read in more than one way MUST be reported and never guessed.
- **FR-014**: The mouse wheel MUST NOT change the number. The arrow keys MUST change it only when the developer sets a step.
- **FR-015**: Thousands separators MUST be optional and MUST NOT disturb the cursor while typing.
- **FR-016**: Developers MUST be able to choose the entry that starts from the smallest decimal place.
- **FR-017**: The unit or currency MUST be visible, announced and never part of the delivered value.

#### Attachment Input

- **FR-018**: Users MUST be able to choose files with the system's chooser, by dropping them and by pasting images. Every
  action MUST also be possible with the keyboard.
- **FR-019**: Developers MUST be able to limit the types, the size of each file, the total size and the quantity.
- **FR-020**: Each refused file MUST be reported with its name and a specific reason.
- **FR-021**: Files MUST be listed with name, size, state, and a preview for images. Developers MUST be able to customize
  each item and replace the entire list.
- **FR-022**: The component MUST NOT send files on its own. It MUST use a function from the application that receives the file,
  a way to report progress and a way to know about cancellation.
- **FR-023**: Without that function, files MUST take part in the form as in a native file input.
- **FR-024**: Files already saved MUST be accepted as descriptions, with an identifier, a name, and an optional size and
  address.
- **FR-024a**: When the value of the optional `resetKey` changes after the component is on the page, it MUST be emptied
  as with an empty value, canceled and failed files included, uploads in progress MUST be aborted, and the application
  MUST be told when the delivered value changes. A list delivered before the change and written back late MUST NOT bring
  its files back.
- **FR-025**: Previews MUST be released from memory when a file is removed or the component leaves the screen.
- **FR-026**: Previews MUST NOT execute content from files.
- **FR-027**: Developers MUST be able to ask for the camera on phones, the removal of location data and the reduction of
  images. All three MUST be off by default, and an application that does not use them MUST NOT receive their code.

#### Common

- **FR-028**: The reason for each problem MUST be specific, delivered to the application and replaceable as a message.
- **FR-029**: While the content is not valid, the value delivered MUST be empty and accompanied by the reason.
- **FR-030**: Components MUST stay within these budgets, measured as compressed code plus styles, excluding the framework:

  | What the application uses | Budget |
  |---------------------------|--------|
  | Masked Input | 8.5 KB |
  | Number Input | 10.5 KB |
  | Attachment Input | 10.5 KB |
  | Camera options, in addition to the above | 2.5 KB |
  | All three components, without the camera options | 20.5 KB |

  The first targets (5, 5, 8 and 14 KB) were raised after measuring, as their assumption allowed: see the plan.
  The Attachment Input was raised by 0.5 KB for `resetKey` in 0.1.1.

### Key Entities

- **Shape**: an ordered list of positions, each with the characters it accepts, and the fixed characters between them.
- **Masked text**: what the user typed, with or without the fixed characters.
- **Decimal number**: an exact number, with a sign, whole digits and decimal digits.
- **Unit**: the text that gives meaning to a number, such as "kg" or a currency.
- **Attachment**: a new or saved file, with a name, size, type and state: waiting, sending, ready, failed or canceled.
- **Refusal**: a file that was not accepted, with the reason.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In a table of at least 200 numbers in five regions, every delivered value is exactly the number typed, or a
  reported problem. None is wrong.
- **SC-002**: An experienced user types a CPF in under 5 seconds without using the mouse.
- **SC-003**: At least 95% of test participants enter a weight with a decimal place correctly on their first attempt.
- **SC-004**: At least 90% of test participants attach, check and replace a document on a phone without help.
- **SC-005**: In a test with 100 uploads and random failures, every failure is shown and no file is lost from the list.
- **SC-006**: A developer builds a CPF field with its rule in under 10 minutes using only the documentation.
- **SC-007**: 100% of acceptance scenarios pass in every supported framework before a component is released, with 100%
  coverage and every size budget met.

## Out of Scope

- Ready-made rules for documents, and consulting public services such as postal codes or tax registries.
- Conversion between units or currencies, and calculations typed in the input.
- Two numbers in one input, such as blood pressure. Two Number Inputs solve it at first.
- Storage, antivirus checks and permissions of files, which belong to the application's server.
- Editing, cropping or drawing on images, scanning text from them, and viewing medical image formats.
- Sending a large file in parts and resuming it later. The application's function may do it.

## Assumptions

- "Measure" and "money" became a single Number Input, because they differ only in unit, separators and form of entry.
- The editing rules created for Date Input are the starting point for Masked Input. The plan must check whether they can be
  shared without increasing the size of Date Input.
- Exact decimal text is the default because common numbers cannot represent every cent.
- Hiding part of a document on the screen is a courtesy. It does not protect the value, which stays in the page.
- Limits checked by the component help the user. The server must check them again.
- Size budgets are initial targets, to be checked in the plan of this feature.
