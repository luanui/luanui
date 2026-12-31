/** @jsxImportSource react */
import { useState } from 'react';
import { Schedule } from '../packages/react/src/index';
import type { Appointment, Slot } from '../src/schedule/types';
import { Code } from './code';
import { languages, Table } from './kit';

export const scheduleSections = [
  ['playground', 'Playground'],
  ['use', 'Use'],
  ['options', 'Options'],
  ['events', 'Events'],
  ['keyboard', 'Keyboard'],
];

const resources = [
  { id: 'ana', name: 'Ana Beatriz', shortName: 'Ana' },
  { id: 'bruno', name: 'Bruno Costa', shortName: 'Bruno' },
  { id: 'room', name: 'Meeting room', shortName: 'Room' },
];

const today = new Date().toLocaleDateString('sv-SE');

/** Appointments of today, so there is something to see whenever the page is opened. */
function sample(): Appointment[] {
  const list: [string, string, string, string][] = [
    ['ana', '09:00', '10:00', 'Project kickoff'],
    ['ana', '09:30', '10:00', 'Call with Rita'],
    ['ana', '14:00', '14:10', 'Quick sync'],
    ['bruno', '07:00', '08:30', 'Early delivery'],
    ['bruno', '11:00', '12:00', 'Team meeting'],
    ['room', '10:00', '11:30', 'Design workshop'],
  ];
  return list.map(([resource, start, end, title], id) => ({
    id,
    resource,
    start: `${today}T${start}`,
    end: `${today}T${end}`,
    title,
    fixed: title === 'Team meeting',
  }));
}

const working = { start: '08:00', end: '17:00', breaks: [{ start: '12:00', end: '13:00' }] };
const workingHours = { 1: working, 2: working, 3: working, 4: working, 5: working };

const initial = {
  interval: '30',
  language: 'auto',
  size: 'medium',
  movable: true,
  refuse: false,
  workingHours: true,
  templates: false,
};

function Playground() {
  const [set, setSet] = useState(initial);
  const [appointments, setAppointments] = useState(sample);
  const [log, setLog] = useState<string[]>([]);
  const note = (name: string, value: unknown) =>
    setLog((lines) => [`${name} ${JSON.stringify(value)}`, ...lines].slice(0, 6));

  const select = (name: 'interval' | 'language' | 'size', list: string[]) => (
    <label>
      {name}
      <select
        value={set[name]}
        onChange={(event) => setSet({ ...set, [name]: event.target.value })}
      >
        {list.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </label>
  );
  const check = (name: 'movable' | 'refuse' | 'workingHours' | 'templates') => (
    <label>
      {name}
      <input
        type="checkbox"
        checked={set[name]}
        onChange={(event) => setSet({ ...set, [name]: event.target.checked })}
      />
    </label>
  );

  const code = [
    'resources={resources}',
    'appointments={appointments}',
    set.interval !== '30' && `interval={${set.interval}}`,
    set.workingHours && 'workingHours={workingHours}',
    set.movable && 'movable',
    set.movable && set.refuse && 'beforeMove={() => false}',
    set.movable && 'onMove={(move) => update(move)}',
    set.templates && 'renderAppointment={(appointment) => <Card appointment={appointment} />}',
    set.language !== 'auto' && `locale="${set.language}"`,
    set.size !== 'medium' && `size="${set.size}"`,
  ].filter(Boolean);

  return (
    <>
      <div className="card demo below">
        <div className="stage">
          <Schedule
            resources={resources}
            appointments={appointments}
            interval={Number(set.interval)}
            workingHours={set.workingHours ? workingHours : undefined}
            // The moments of the sample have no offset, so they are times of this device.
            valueZone="local"
            outputZone="local"
            movable={set.movable}
            locale={set.language === 'auto' ? undefined : set.language}
            size={set.size as 'medium'}
            {...(set.templates && {
              renderAppointment: (appointment: Appointment) => (
                <>
                  <strong>{appointment.title}</strong> <small>Online</small>
                </>
              ),
              renderResource: (resource: { name: string }) => <em>{resource.name}</em>,
            })}
            beforeMove={() => !set.refuse}
            onMove={({ appointment, start, end, resource, zone }) => {
              note('onMove', { title: appointment.title, start, end, resource, zone });
              setAppointments((list) =>
                list.map((other) =>
                  other.id === appointment.id ? { ...other, start, end, resource } : other,
                ),
              );
            }}
            onSlot={(slot: Slot) => {
              note('onSlot', slot);
              setAppointments((list) => [
                ...list,
                { ...slot, id: list.length, title: 'New booking' },
              ]);
            }}
            onOpen={(appointment) => note('onOpen', appointment.title)}
            onDateChange={(date) => note('onDateChange', date)}
            onViewChange={(view) => note('onViewChange', view)}
            onError={(error) => note('onError', String(error))}
          />
        </div>
        <fieldset className="controls" aria-label="Options">
          {select('interval', ['15', '30', '60'])}
          {select('language', languages)}
          {select('size', ['small', 'medium', 'large'])}
          {check('workingHours')}
          {check('movable')}
          {check('refuse')}
          {check('templates')}
        </fieldset>
      </div>
      <div className="results">
        <div>
          <span className="caption">Code</span>
          <Code>{`<Schedule\n  ${code.join('\n  ')}\n/>`}</Code>
        </div>
        <div>
          <span className="caption">Events, newest first</span>
          <pre aria-label="Events">{log.join('\n') || 'Use the schedule above'}</pre>
        </div>
      </div>
    </>
  );
}

const example = `import { Schedule } from '@luanui/react';
import '@luanui/react/theme.css';
import '@luanui/react/schedule.css';

<Schedule
  resources={[{ id: 'ana', name: 'Ana' }]}
  load={({ start, end }, { signal }) => findAppointments(start, end, signal)}
  displayZone="America/Sao_Paulo"
  onSlot={({ start, end, resource }) => book(start, end, resource)}
  onOpen={(appointment) => edit(appointment)}
/>`;

const options = [
  ['`view`', '`day`', '`day` or `week`.'],
  ['`date`', 'today', 'The day shown, as `yyyy-MM-dd`.'],
  ['`resources`', 'none', 'People or rooms: the columns of the day view.'],
  ['`appointments`', 'none', '`id`, `start`, `end`, `resource`, `title` and `fixed`.'],
  ['`load`, `dependsOn`', 'none', 'Asks for the visible period, and again when it changes.'],
  ['`startHour`, `endHour`', '`8`, `18`', 'Visible hours.'],
  ['`interval`', '`30`', 'Minutes of each free time.'],
  ['`workingHours`', 'everything', 'Hours and breaks of each day of the week.'],
  ['`firstDay`', 'of the region', 'First day of the week.'],
  ['`displayZone`, `valueZone`, `outputZone`', '`local`, `UTC`, `UTC`', 'As in the date inputs.'],
  ['`repeatedTime`, `showZone`', '`first`, `false`', 'Clock changes, and the name of the zone.'],
  ['`movable`', '`false`', 'Lets appointments be moved, by dragging or without it.'],
  ['`beforeMove`', 'none', '`false`, or a promise of `false`, refuses a move.'],
  ['`renderAppointment`, `renderResource`', 'text', 'Templates.'],
  ['`locale`, `texts`', 'of the browser', 'Language and texts.'],
  ['`size`', '`medium`', '`small`, `medium` or `large`.'],
  ['`rootClass`, `rootStyle`', 'none', 'Styles of the whole component.'],
];

const events = [
  ['`onSlot`', 'A free time was activated: `start`, `end`, `resource` and `zone`.'],
  ['`onOpen`', 'An appointment was activated.'],
  ['`onMove`', 'A move was accepted: `appointment`, `start`, `end`, `resource` and `zone`.'],
  ['`onDateChange`, `onViewChange`', 'The person went to another period.'],
  ['`onError`', 'A function of yours failed, or an appointment could not be read.'],
];

const keys = [
  ['↑, ↓', 'The previous or next time of the column.'],
  ['←, →', 'The column beside.'],
  ['Home, End', 'The first or last of the column.'],
  ['Enter, Space', 'Books, opens or moves.'],
  ['Tab on an appointment', 'Reaches its handle, which moves without dragging.'],
  ['Escape', 'Gives up a move.'],
];

export function SchedulePage() {
  return (
    <>
      <div className="hero">
        <h1>Schedule</h1>
        <p>Meetings and bookings by day and week, with a column for each person or room.</p>
      </div>
      <section id="playground" aria-label="Playground">
        <Playground />
      </section>
      <section id="use">
        <h2>Use</h2>
        <p>It shows what the application gives and tells it what the person wants to do.</p>
        <Code>{example}</Code>
      </section>
      <section id="options">
        <h2>Options</h2>
        <Table head={['Option', 'Default', 'What it does']} rows={options} />
      </section>
      <section id="events">
        <h2>Events</h2>
        <Table head={['Event', 'When']} rows={events} />
      </section>
      <section id="keyboard">
        <h2>Keyboard</h2>
        <Table head={['Key', 'Action']} rows={keys} />
      </section>
    </>
  );
}
