/** @jsxImportSource react */
import { type ReactNode, useState } from 'react';
import { Code } from './code';

const frameworks: Record<string, string> = {
  React: `import { DateInput, calendar, clearButton } from '@luanui/react';
import '@luanui/react/theme.css';
import '@luanui/react/date-input.css';
import '@luanui/react/picker.css';
import '@luanui/react/calendar.css';

export function BirthDate() {
  return (
    <DateInput
      picker={calendar()}
      addons={[clearButton()]}
      onChange={({ value }) => console.log(value)}
    />
  );
}`,
  Vue: `<script setup>
import { ref } from 'vue';
import { DateInput, calendar } from '@luanui/vue';

const date = ref(null);
const picker = calendar();
</script>

<template>
  <DateInput v-model="date" :picker="picker" />
</template>`,
  Svelte: `<script>
  import { DateInput, calendar } from '@luanui/svelte';

  const picker = calendar();
  const save = ({ value }) => console.log(value);
</script>

<DateInput {picker} onChange={save} />`,
  Angular: `import { Component } from '@angular/core';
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
}`,
  'Web Components': `<lu-date-input></lu-date-input>

<script type="module">
  import { calendar } from '@luanui/webcomponent';

  const input = document.querySelector('lu-date-input');
  input.picker = calendar();
  input.onChange = ({ value }) => console.log(value);
</script>`,
};

function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="card table">
      <table className="doc">
        <thead>
          <tr>
            {head.map((title) => (
              <th key={title}>{title}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>
              {row.map((cell, column) => (
                <td key={column} data-label={head[column]}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Text with `code` between backticks. */
const rich = (text: string) =>
  text.split('`').map((part, index) => (index % 2 ? <code key={index}>{part}</code> : part));
const rows = (list: string[][]) => list.map((row) => row.map(rich));

const options = rows([
  ['`value`', '`yyyy-MM-dd` text', 'The date. Other types need `valueFormat`.'],
  ['`valueFormat`, `outputFormat`', 'ISO text', 'How the date comes in and goes out.'],
  ['`valueZone`, `outputZone`', '`UTC`', 'Time zone of formats that carry a time.'],
  ['`format`', 'of the region', 'Typing pattern, such as `dd/MM/yyyy`.'],
  ['`displayFormat`', 'typing pattern', 'How the date reads while the field is not focused.'],
  ['`locale`', 'of the browser', 'Region of the dates and language of the texts.'],
  ['`min`, `max`', 'none', 'Limits, as `yyyy-MM-dd`.'],
  ['`unavailableWeekdays`', 'none', 'Days of the week to refuse. `0` is Sunday.'],
  ['`isUnavailable`', 'none', 'Function that refuses a date.'],
  ['`resolveYear`', 'none', 'Turns a two-digit year into a full one.'],
  ['`picker`', 'none', '`calendar()`, `wheels()` or your own.'],
  ['`addons`', 'none', 'Extras, such as `clearButton()`.'],
  ['`size`', '`medium`', '`small`, `medium` or `large`.'],
  ['`disabled`, `readOnly`, `required`, `invalid`', '`false`', 'State of the field.'],
  ['`autoFocus`', '`false`', 'Takes the focus when it appears.'],
  ['`fieldRef`', 'none', 'Receives the field, to focus it from your code.'],
  ['`name`', 'none', 'Name of the value sent by a form.'],
  ['`inputId`, `describedBy`, `placeholder`', 'none', 'Attributes of the field.'],
  ['`messages`', 'built in', 'Replaces the error messages.'],
  ['`rootClass`, `rootStyle`', 'none', 'Styles of the whole component.'],
  ['`fieldClass`, `fieldStyle`', 'none', 'Styles of the field.'],
]);

const events = rows([
  ['`onValueChange`', 'Each change, while the person types. Receives `value`, `reason`, `text`.'],
  ['`onChange`', 'The person finished: left, pressed Enter or chose in a picker.'],
  ['`onFocus`, `onBlur`', 'Entered or left the component. Using the picker is not leaving.'],
  ['`onOpen`, `onClose`', 'The picker opened or closed.'],
  ['`onError`', 'A function of yours failed.'],
]);

const pickers = rows([
  ['`calendar()`', 'Calendar below the field.'],
  ['`calendar({ months: 2 })`', 'Two months side by side.'],
  ['`calendar({ typing: false })`', 'Choosing only, without typing.'],
  ['`calendar({ renderDay })`', 'Extra content in each day, such as free slots.'],
  ['`calendar({ renderFooter: dayShortcuts([0, 7, 15]) })`', 'Today and days from today.'],
  ['`wheels()`', 'Wheels, as on phones.'],
  ['`byDevice(wheels(), calendar())`', 'Wheels on phones, calendar elsewhere.'],
  ['`clearButton()`', 'Extra: a button that empties the field.'],
  ['`arrowKeys()`', 'Extra: ↑ ↓ change the day, month or year under the cursor.'],
]);

const formats = rows([
  ['none', '`"2026-12-24"`'],
  ['`jsDate`', '`Date`'],
  ['`timestamp`, `timestampSeconds`', '`1798070400000`, `1798070400`'],
  ['`aspNetDateOnly`', '`"2026-12-24"`'],
  ['`aspNetDateTime`', '`"2026-12-24T00:00:00Z"`'],
  ['`aspNetDateTimeOffset`', '`"2026-12-24T00:00:00+00:00"`'],
  ['`aspNetJson`', '`"/Date(1798070400000)/"`'],
  ['`dotNetTicks`', 'Ticks, as text'],
  ['`dateParts`', '`{ year, month, day }`'],
  ["`patternText('dd/MM/yyyy')`", '`"24/12/2026"`'],
  ['your own', 'An object with `read(value, zone)` and `write(date, zone)`'],
]);

const keys = rows([
  ['Alt + ↓', 'Opens the picker.'],
  ['Enter', 'Finishes the change.'],
  ['Arrows', 'Move by day and by week in the calendar.'],
  ['Home, End', 'First and last day of the week.'],
  ['Page Up, Page Down', 'Previous and next month. With Shift, year.'],
  ['Esc', 'Closes the picker.'],
]);

const theme = `/* Every component */
:root {
  --lu-color-primary: #0a7d5a;
  --lu-radius: 0.25rem;
}

/* Only the Date Input */
.lu-date-input {
  --lu-date-input-background: #f4f4f8;
  --lu-date-input-border-color: #c8c8d8;
}

/* A switch of your application */
<body data-lu-theme="dark">`;

export function GettingStarted() {
  return (
    <section id="start">
      <h2>Getting started</h2>
      <p>
        The packages are not on npm yet. To try LuanUI today, clone the repository and run the
        playground.
      </p>
      <Code>{`git clone https://github.com/luanui/luanui.git
cd luanui
npm install
npm run playground`}</Code>
    </section>
  );
}

export function Theming() {
  return (
    <section id="theming">
      <h2>Theming</h2>
      <p>Light and dark come ready. Everything is a CSS variable, and no stylesheet is required.</p>
      <Code>{theme}</Code>
    </section>
  );
}

export function DateInputDocs() {
  const [framework, setFramework] = useState('React');
  return (
    <>
      <section id="frameworks">
        <h2>Your framework</h2>
        <p>One component, the same options everywhere. This is how it will be used.</p>
        <div className="tabs">
          {Object.keys(frameworks).map((name) => (
            <button
              key={name}
              type="button"
              className="button"
              aria-pressed={name === framework}
              onClick={() => setFramework(name)}
            >
              {name}
            </button>
          ))}
        </div>
        <Code>{frameworks[framework]}</Code>
      </section>

      <section id="options">
        <h2>Options</h2>
        <Table head={['Option', 'Default', 'What it does']} rows={options} />
      </section>

      <section id="events">
        <h2>Events</h2>
        <Table head={['Event', 'When']} rows={events} />
      </section>

      <section id="pickers">
        <h2>Pickers and extras</h2>
        <p>
          {rich(
            'Nothing extra is shipped unless you import it. Each one has its own stylesheet: `picker.css` with `calendar.css` or `wheels.css`.',
          )}
        </p>
        <Table head={['Code', 'Result']} rows={pickers} />
      </section>

      <section id="formats">
        <h2>Formats</h2>
        <p>Choose what your server expects. Here, for 24 December 2026 in UTC.</p>
        <Table head={['Format', 'Value']} rows={formats} />
      </section>

      <section id="languages">
        <h2>Languages</h2>
        <p>
          {rich(
            'English, Portuguese and Spanish are built in. The input follows the browser, `locale` chooses another, and English is used when there is no translation. Each text can be replaced with `messages`, `texts` and `label`.',
          )}
        </p>
      </section>

      <section id="keyboard">
        <h2>Keyboard</h2>
        <Table head={['Key', 'Action']} rows={keys} />
      </section>
    </>
  );
}
