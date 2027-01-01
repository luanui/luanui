# @luanui/angular

LuanUI components for Angular. A component exists only when it adds what the native element lacks: date and
time inputs, lookup and tags, masked and exact numbers, attachments, signatures, a schedule, a data table and toasts.

```sh
npm install @luanui/angular
```

Import the theme and the styles of each component you use, and `picker.css` with `calendar.css` or `wheels.css` when
a picker is used.

Add `DateInputForms`, or the one of each component, to use `ngModel`, `formControl` or `formControlName`. Put the styles
in the `styles` of `angular.json`.

```ts
import { Component } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { DateInput, DateInputForms, calendar } from '@luanui/angular';

@Component({
  selector: 'app-birth-date',
  imports: [DateInput, DateInputForms, ReactiveFormsModule],
  template: '<lu-date-input [formControl]="date" [picker]="picker" />',
})
export class BirthDate {
  date = new FormControl<string | null>(null);
  picker = calendar();
}
```

## Server rendering

A server does not know the language, region and time zone of the browser. Without `format` or `locale`, the format
shown in an empty date or time field, its value and the names of its parts appear once the component is on the page.
Give both options to have them in what the server renders. The value of a field with date and time also needs
`displayZone`, and the names of the two fields of a period appear once on the page.

## Documentation

Options, events, styles and keyboard use of every component: <https://github.com/luanui/luanui#components>

## License

MIT
