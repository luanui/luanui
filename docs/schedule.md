# Schedule

Appointments in time, by day and week, with a column for each person or room. It shows what the application gives
and tells it when the person wants to book, open or move. It never saves or changes an appointment on its own.

> The packages are not on npm yet. The imports below show how they will be used.

## Use

```jsx
import { Schedule } from '@luanui/react';
import '@luanui/react/theme.css';
import '@luanui/react/schedule.css';

const resources = [
  { id: 'ana', name: 'Ana' },
  { id: 'bruno', name: 'Bruno' },
];

export function Agenda({ appointments, onBook, onEdit, save }) {
  return (
    <Schedule
      date="2027-01-05"
      resources={resources}
      appointments={appointments} // [{ id: 1, start: '2027-01-05T12:00:00Z', end: '2027-01-05T12:30:00Z', resource: 'ana', title: 'Kickoff' }]
      displayZone="America/Sao_Paulo"
      workingHours={{ 2: { start: '08:00', end: '17:00', breaks: [{ start: '12:00', end: '13:00' }] } }}
      movable
      beforeMove={({ appointment, start, end, resource }) => save(appointment.id, { start, end, resource })}
      onSlot={({ start, end, resource }) => onBook(start, end, resource)}
      onOpen={(appointment) => onEdit(appointment)}
    />
  );
}
```

`<lu-schedule>` is the Web Component. Lists and functions are set as properties.

## One example per framework

Every framework needs the two stylesheets above, from its own package. The examples book, move and draw each
appointment. `saveMove` and `book` stand for functions of the application.

### React

The example in [Use](#use), with `renderAppointment` for the content:

```jsx
<Schedule renderAppointment={(appointment) => <b>{appointment.title}</b>} />
```

### Vue

```vue
<script setup>
import { ref } from 'vue';
import { Schedule } from '@luanui/vue';
import { book, saveMove } from './agenda';

const date = ref('2027-01-05');
const resources = [{ id: 'ana', name: 'Ana' }];
const appointments = ref([
  {
    id: 1,
    start: '2027-01-05T12:00:00Z',
    end: '2027-01-05T12:30:00Z',
    resource: 'ana',
    title: 'Kickoff',
  },
]);
</script>

<template>
  <Schedule
    :date="date"
    :resources="resources"
    :appointments="appointments"
    movable
    :before-move="saveMove"
    @date-change="date = $event"
    @slot="book"
  >
    <template #appointment="{ record }">
      <b>{{ record.title }}</b>
    </template>
  </Schedule>
</template>
```

### Svelte

```svelte
<script>
  import { Schedule } from '@luanui/svelte';
  import { book, saveMove } from './agenda';

  let date = $state('2027-01-05');
  const resources = [{ id: 'ana', name: 'Ana' }];
  let appointments = $state.raw([
    {
      id: 1,
      start: '2027-01-05T12:00:00Z',
      end: '2027-01-05T12:30:00Z',
      resource: 'ana',
      title: 'Kickoff',
    },
  ]);
</script>

{#snippet appointment(item)}
  <b>{item.title}</b>
{/snippet}

<Schedule
  {date}
  {resources}
  {appointments}
  movable
  beforeMove={saveMove}
  onDateChange={(next) => (date = next)}
  onSlot={book}
  {appointment}
/>
```

### Angular

```ts
import { Component } from '@angular/core';
import { Schedule, ScheduleAppointment } from '@luanui/angular';
import { book, saveMove } from './agenda';

@Component({
  selector: 'app-agenda',
  imports: [Schedule, ScheduleAppointment],
  template: `<lu-schedule
    [date]="date"
    [resources]="resources"
    [appointments]="appointments"
    [movable]="true"
    [beforeMove]="saveMove"
    (onDateChange)="date = $event"
    (onSlot)="book($event)"
  >
    <ng-template luAppointment let-appointment><b>{{ appointment.title }}</b></ng-template>
  </lu-schedule>`,
})
export class Agenda {
  date = '2027-01-05';
  resources = [{ id: 'ana', name: 'Ana' }];
  appointments = [
    {
      id: 1,
      start: '2027-01-05T12:00:00Z',
      end: '2027-01-05T12:30:00Z',
      resource: 'ana',
      title: 'Kickoff',
    },
  ];
  saveMove = saveMove;
  book = book;
}
```

### Web Components

```html
<lu-schedule date="2027-01-05"></lu-schedule>

<script type="module">
  import '@luanui/webcomponent';
  import { book, saveMove } from './agenda.js';

  const schedule = document.querySelector('lu-schedule');
  schedule.resources = [{ id: 'ana', name: 'Ana' }];
  schedule.appointments = [
    {
      id: 1,
      start: '2027-01-05T12:00:00Z',
      end: '2027-01-05T12:30:00Z',
      resource: 'ana',
      title: 'Kickoff',
    },
  ];
  schedule.movable = true;
  schedule.beforeMove = saveMove;
  schedule.onSlot = book;
  schedule.renderAppointment = (appointment) => {
    const content = document.createElement('b');
    content.textContent = appointment.title;
    return content;
  };
</script>
```

## Options

| Option | Default | Meaning |
|--------|---------|---------|
| `view` | `day` | `day` or `week` |
| `date` | Today | The day shown, as `yyyy-MM-dd` |
| `resources` | None | `{ id, name, shortName }` of each person or room, `shortName` being optional. The columns of the day view |
| `appointments` | None | `{ id, start, end, resource, title, fixed, data }`. `id` must be unique |
| `load` | None | Asks for the appointments of the visible period, instead of `appointments` |
| `dependsOn` | None | The appointments are loaded again when it changes, such as after saving one |
| `startHour`, `endHour` | `8`, `18` | First and last visible hours, from 0 to 24 |
| `interval` | `30` | Minutes of each free time, from 5 to 120 |
| `workingHours` | Everything | By day of the week (0 is Sunday): `{ start, end, breaks }`, as `HH:mm` |
| `firstDay` | Of the region | First day of the week, where 0 is Sunday |
| `displayZone` | `local` | Zone of what is shown: `UTC`, `local` or a name such as `America/Sao_Paulo` |
| `valueZone` | `UTC` | Zone of the moments received without an offset |
| `outputZone` | `UTC` | Zone of the moments delivered |
| `repeatedTime` | `first` | Which time a free time means when the clock shows it twice |
| `showZone` | `false` | Shows the name of the display zone |
| `movable` | `false` | Lets appointments be moved. One with `fixed` stays |
| `beforeMove` | None | Asked before a move. `false`, or a promise of `false`, refuses it |
| `locale` | Of the browser | Region and language |
| `size` | `medium` | `small`, `medium` or `large` |
| `texts` | Built in | Replaces the texts. English, Portuguese and Spanish are built in |
| `rootClass`, `rootStyle` | None | Styles of the whole component |

With `resources`, only the appointments of a listed resource are shown, so leaving one out hides its appointments. An
appointment without a resource is only shown when there are no `resources`.

Without `resources`, the day view has one column. In the week view the columns are the days. With more than one
resource, each appointment also shows the name of its resource, after its title, and the title has priority:

- With room, the name is on the line below the title. A long title is cut with an ellipsis, on up to two lines, so the
  name stays on the card.
- With room for one line only, they share it, both cut with an ellipsis, the title keeping most of it. The time is left
  out, as the position shows it.
- With `renderAppointment`, your content comes first and the name after it, so on a very short appointment the name is
  what gets cut. Leave the name out of your content.

Screen readers and the text shown when the pointer rests on an appointment have the name whole.

A resource may also have a `shortName`, such as `Ana` for `Ana Beatriz Souza`. An appointment of the week view shows
it only where the whole name does not fit its width, and goes back to the name when there is room. Column titles, the list
of columns of a narrow screen, screen readers and the text under the pointer always use `name`.

`onSlot` gives a resource in the week view only when there is exactly one. A free time there names none otherwise, so
to book from the week view, pass one resource at a time, such as the person chosen in a list of yours.

## Loading

`load({ start, end }, { signal })` answers a list, or a promise of one. `start` is the first moment of the first day shown
and `end` the first moment after the last, written in `outputZone`. It is called when the period changes and when
`dependsOn` changes. Only the answer to the last question is used, and `signal` cancels the others. A failure, or an
answer that is not a list, is shown with a way to try again.

Until the appointments of a period arrive, and after a failure, its free times are not announced as free and cannot be
chosen. A reload of the period already on screen, after `dependsOn` changes, keeps it usable until the answer.

## Time

Moments are read and written by the rules of the [Date Time Input](date-time-input.md). `onSlot`, `beforeMove` and
`onMove` also give `zone`, the name of the display zone, such as `America/Sao_Paulo`, so that a server can produce
reports in the time of the person. With `local`, it is the zone of the device.

The column of hours follows the clock of `displayZone`:

- On a day with 23 hours, the skipped time is marked and cannot be chosen.
- On a day with 25 hours, the two readings of the repeated hour are placed at the same height, side by side. An
  appointment that runs from one into the other covers every time the clock showed during it, so it may look longer than
  it is, such as from 1:00 to 2:00 for one from 1:30 to the second 1:15.
- An appointment always says what the clock reads at its start and at its end, on the card, to screen readers and under
  the pointer. A time the clock shows twice also says its offset, as in `1:30 AM GMT-4 to 1:15 AM GMT-5`.
- A free time lasts `interval` minutes, also around a change. Where that reaches an appointment drawn at another height,
  which only happens when `interval` does not fit the change, the time is marked and cannot be booked.

An appointment that crosses midnight appears on both days. One that starts before the first visible hour or ends after
the last is shown as continuing, and one entirely outside them stays at the edge.

Working hours and breaks are only marked. A time outside them can still be chosen, and the application decides.

## Moving

Moving is off unless `movable` is set. An appointment is moved:

- With a mouse or a pen, by dragging it.
- With a finger, by dragging its handle (✥). Elsewhere the finger scrolls the page.
- Without dragging, by activating the handle and then choosing the new time. It works with a keyboard, a screen reader
  or a single tap, also on another day or week.

If the application removes the appointment or makes it fixed while it is being moved, the move is given up and announced.
A drag is also given up when the time or column of the appointment changes under it, when the visible hours change or
when `movable` is turned off. An appointment can only be dropped on a time that is on screen.

`beforeMove` receives `{ appointment, start, end, resource, zone }` and may refuse. While its promise is pending, the
new place is shown and the appointment cannot be moved again. A refusal, or a failure, puts it back. After the move is
accepted, `onMove` is told.

The new place is kept until the application gives something else for that appointment, so update `appointments` with what
was saved. With `load`, save in `beforeMove` and change `dependsOn` to load again: an answer asked for before the move
was accepted does not undo it. A move still waiting is not added to what `load` answers for another `dependsOn`, such as for another unit.

## Templates

The content of each appointment and the title of each resource in the day view can be drawn by the application.

| Framework | Appointment | Title of a column |
|-----------|-------------|-------------------|
| React | `renderAppointment={(appointment) => …}` | `renderResource={(resource) => …}` |
| Vue | Slot `appointment`, with `record` | Slot `resource`, with `record` |
| Svelte | Snippet `appointment(appointment)` | Snippet `resource(resource)` |
| Angular | `<ng-template luAppointment let-appointment>` | `<ng-template luResource let-resource>` |
| Web Components | `renderAppointment`, a function that returns an element or a text | `renderResource`, the same |

An appointment receives the object the application gave, with the new `start`, `end` and `resource` while a move is not
in its data yet. A resource receives its `{ id, name }`.

The height of an appointment follows its length, so content that does not fit is cut. On a narrow card, and in a week
with several resources, the time is shown whole or not at all, as half of it could be misread. The full description is always
given to screen readers and shown when the pointer rests on it. A button or a link inside a template does not open the
appointment. A template that fails leaves the title and the time, or the name of the column, and is told to `onError`.

## Events

| Event | When |
|-------|------|
| `onSlot` | A free time was activated: `{ start, end, resource, zone }` |
| `onOpen` | An appointment was activated, with the appointment |
| `onMove` | A move was accepted: `{ appointment, start, end, resource, zone }` |
| `onDateChange` | The person went to another day, with `yyyy-MM-dd` |
| `onViewChange` | The person chose `day` or `week` |
| `onError` | A function of yours failed, or an appointment could not be read |

## Keyboard

The grid is one stop for Tab.

| Key | Action |
|-----|--------|
| Up, Down | The previous or next free time or appointment of the column |
| Left, Right | The column beside, at the same time |
| Home, End | The first or last of the column |
| Enter, Space | Books the free time, opens the appointment, or moves to the chosen time |
| Tab, on an appointment | Reaches its handle |
| Escape | Gives up a move |

## Narrow screens

Below 36rem of width, one column is shown at a time, with buttons and a list to move between them. The column of a
resource stays on screen when the day or the list of resources changes.

## Style

The variables are `--lu-schedule-slot-height`, `--lu-schedule-lane-width`, `--lu-schedule-accent-color`,
`--lu-schedule-line-color`, `--lu-schedule-background`, `--lu-schedule-appointment-background`,
`--lu-schedule-unavailable-color`, `--lu-schedule-text-color`, `--lu-schedule-font` and `--lu-schedule-radius`. Every
part has a class that starts with `lu-schedule__`.

## Not included

Month and year views, repeating appointments, reminders, rules of conflict and changing the length of an appointment by
dragging.

## Not checked yet

- Use on a real phone and with a screen reader.
- Right-to-left pages: the Left and Right keys are not reversed.
