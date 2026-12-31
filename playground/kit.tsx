/** @jsxImportSource react */
// What the page of every component has: the playground and the same sections.
import { type FormEvent, type ReactNode, useMemo, useRef, useState } from 'react';
import { displayPattern, displayStyle } from '../output/react/src/index';
import { Code } from './code';

export const languages = ['auto', 'en-US', 'pt-BR', 'es-ES'];
export const dateDisplays = ['typing', 'medium', 'full'];
export const timeDisplays = ['typing', 'short', "HH'h'mm"];
const sizes = ['small', 'medium', 'large'];
const flags = ['required', 'disabled', 'readOnly'] as const;

/** The options of the playground that every component has. */
export const common = {
  language: 'auto',
  size: 'medium',
  display: 'typing',
  clear: true,
  required: false,
  disabled: false,
  readOnly: false,
};
type Common = typeof common;

const styles = ['short', 'medium', 'long', 'full'] as const;
const displayOf = (name: string) => {
  if (name === 'typing') return undefined;
  const style = styles.find((it) => it === name);
  return style ? displayStyle(style) : displayPattern(name);
};

/** State of a playground: its options, what was received and the events. */
export function useDemo<Settings extends Common>(initial: Settings) {
  const [set, setSet] = useState(initial);
  const [received, setReceived] = useState<object | null>(null);
  const [sent, setSent] = useState<object | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const field = useRef<HTMLInputElement | null>(null);
  const display = useMemo(() => displayOf(set.display), [set.display]);

  const note = (line: string) => setLog((lines) => [line, ...lines].slice(0, 6));
  const update = (next: Partial<Settings>) => {
    setSet((current) => ({ ...current, ...next }));
    // What was received is in the previous format.
    if ('output' in next || 'withTime' in next) setReceived(null);
  };

  /** A list of choices. */
  const select = (name: keyof Settings & string, list: readonly string[], label: string = name) => (
    <label key={name}>
      {label}
      <select
        value={String(set[name])}
        onChange={(event) => update({ [name]: event.target.value } as Partial<Settings>)}
      >
        {list.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </label>
  );
  const check = (name: keyof Settings & string) => (
    <label key={name}>
      {name}
      <input
        type="checkbox"
        checked={Boolean(set[name])}
        onChange={(event) => update({ [name]: event.target.checked } as Partial<Settings>)}
      />
    </label>
  );
  const input = (name: keyof Settings & string, type: 'date' | 'time' | 'number') => (
    <label key={name}>
      {name}
      <input
        type={type}
        value={String(set[name])}
        onChange={(event) => update({ [name]: event.target.value } as Partial<Settings>)}
      />
    </label>
  );

  return {
    set,
    log,
    field,
    sent,
    received,
    select,
    check,
    input,
    /** The options of the common controls, for the component. */
    props: {
      locale: set.language === 'auto' ? undefined : set.language,
      size: set.size as 'medium',
      required: set.required,
      disabled: set.disabled,
      readOnly: set.readOnly,
      displayFormat: display,
      fieldRef: (element: HTMLInputElement | null) => {
        field.current = element;
      },
      onChange: (change: { value: unknown }) => note(`onChange ${JSON.stringify(change.value)}`),
      onFocus: () => note('onFocus'),
      onBlur: () => note('onBlur'),
      onError: (error: unknown) => note(`onError ${error}`),
    },
    /** For the components that open something. */
    opens: {
      onOpen: () => note('onOpen'),
      onClose: () => note('onClose'),
    },
    /** Call it from `onValueChange`, with what is worth showing. */
    receive(change: { value: unknown }, shown: object) {
      note(`onValueChange ${JSON.stringify(change.value)}`);
      setReceived(shown);
    },
    /** The lines of code of the common controls. */
    code: [
      set.language !== 'auto' && `locale="${set.language}"`,
      set.display !== 'typing' &&
        (styles.some((it) => it === set.display)
          ? `displayFormat={displayStyle('${set.display}')}`
          : `displayFormat={displayPattern("${set.display}")}`),
      set.size !== 'medium' && `size="${set.size}"`,
      ...flags.map((flag) => set[flag] && flag),
    ],
    submit(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();
      setSent(Object.fromEntries(new FormData(event.currentTarget)));
    },
    forget: () => setSent(null),
    /** The controls every component has. */
    commonControls: (displays: string[]) => (
      <>
        {select('language', languages)}
        {select('display', displays)}
        {select('size', sizes)}
        {check('clear')}
        {flags.map((flag) => check(flag))}
      </>
    ),
  };
}

export function Demo({
  demo,
  component,
  label,
  id,
  code,
  controls,
  children,
}: {
  demo: Pick<
    ReturnType<typeof useDemo<Common>>,
    'submit' | 'forget' | 'field' | 'received' | 'sent' | 'log'
  >;
  component: string;
  label: string;
  id: string;
  /** The lines of the options, without the false ones. */
  code: (string | false | undefined)[];
  controls: ReactNode;
  children: ReactNode;
}) {
  const lines = [...code, 'onChange={({ value }) => save(value)}'].filter(Boolean);
  return (
    <>
      <div className="card demo">
        <div className="stage">
          <form onSubmit={demo.submit} onReset={demo.forget}>
            <label htmlFor={id}>{label}</label>
            {children}
            <div className="actions">
              <button className="button primary">Submit</button>
              <button type="reset" className="button">
                Reset
              </button>
              <button type="button" className="button" onClick={() => demo.field.current?.focus()}>
                Focus
              </button>
            </div>
          </form>
        </div>
        <fieldset className="controls" aria-label="Options">
          {controls}
        </fieldset>
      </div>
      <div className="results">
        <div className="wide">
          <span className="caption">Code</span>
          <Code>{`<${component}\n  ${lines.join('\n  ')}\n/>`}</Code>
        </div>
        <div>
          <span className="caption">Value received by the application</span>
          <pre>
            {demo.received || demo.sent
              ? JSON.stringify({ ...demo.received, ...(demo.sent && { form: demo.sent }) }, null, 2)
              : 'Use the input above'}
          </pre>
        </div>
        <div>
          <span className="caption">Events, newest first</span>
          <pre aria-label="Events">{demo.log.join('\n') || 'Use the input above'}</pre>
        </div>
      </div>
    </>
  );
}

/** Text with `code` between backticks. */
const rich = (text: string) =>
  text.split('`').map((part, index) => (index % 2 ? <code key={index}>{part}</code> : part));

export function Table({ head, rows }: { head: string[]; rows: string[][] }) {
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
          {rows.map((row) => (
            <tr key={row[0]}>
              {row.map((cell, column) => (
                <td key={column} data-label={head[column]}>
                  {rich(cell)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The options every component has, after its own. */
export const commonOptions = [
  ['`locale`', 'of the browser', 'Region and language of the texts.'],
  ['`addons`', 'none', 'Extras, such as `clearButton()`.'],
  ['`size`', '`medium`', '`small`, `medium` or `large`.'],
  ['`disabled`, `readOnly`, `required`, `invalid`', '`false`', 'State of the field.'],
  ['`autoFocus`', '`false`', 'Takes the focus when it appears.'],
  ['`fieldRef`', 'none', 'Receives the field, to focus it from your code.'],
  ['`describedBy`, `placeholder`', 'none', 'Attributes of the field.'],
  ['`messages`', 'built in', 'Replaces the error messages.'],
  ['`rootClass`, `rootStyle`', 'none', 'Styles of the whole component.'],
  ['`fieldClass`, `fieldStyle`', 'none', 'Styles of the field.'],
  [
    '`partStyles()` in `addons`',
    'none',
    'Styles of any other part, by its class, such as `lu-date-input__button`.',
  ],
];
/** For the components with one value. */
export const singleOptions = [
  ['`name`', 'none', 'Name of the value sent by a form.'],
  ['`inputId`', 'none', 'Id of the field, for its label.'],
  ...commonOptions,
];

const eventRows = [
  ['`onValueChange`', 'Each change, while the person types or chooses. Has `value` and `reason`.'],
  ['`onChange`', 'The person finished: left, pressed Enter or chose.'],
  ['`onFocus`, `onBlur`', 'Entered or left the component. Using what it opens is not leaving.'],
  ['`onOpen`, `onClose`', 'The picker or the list opened or closed.'],
  ['`onError`', 'A function of yours failed.'],
];

export interface Usage {
  component: string;
  tag: string;
  /** Name of the example of the application. */
  example: string;
  /** Stylesheets besides the theme. */
  styles: string[];
  /** An extra of the library given to the component, such as `picker={calendar()}`. */
  extra: { option: string; code: string; uses?: string };
  /** Type of the value in TypeScript. */
  type?: string;
  /** The examples, for a component that these do not describe. */
  code?: Record<string, string>;
}

/** The same component in each framework. */
function examples({ component, tag, example, styles: sheets, extra, type = 'string' }: Usage) {
  const { option, code, uses } = extra;
  const named = [component, uses].filter(Boolean).join(', ');
  const imports = ['theme', ...sheets].map((sheet) => `import '@luanui/react/${sheet}.css';`);
  return {
    React: `import { ${named} } from '@luanui/react';
${imports.join('\n')}

export function ${example}() {
  return (
    <${component}
      ${option}={${code}}
      onChange={({ value }) => console.log(value)}
    />
  );
}`,
    Vue: `<script setup>
import { ref } from 'vue';
import { ${named} } from '@luanui/vue';

const value = ref(null);
const ${option} = ${code};
</script>

<template>
  <${component} v-model="value" :${option}="${option}" />
</template>`,
    Svelte: `<script>
  import { ${named} } from '@luanui/svelte';

  const ${option} = ${code};
  const save = ({ value }) => console.log(value);
</script>

<${component} {${option}} onChange={save} />`,
    Angular: `import { Component } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ${[component, `${component}Forms`, uses].filter(Boolean).join(', ')} } from '@luanui/angular';

@Component({
  selector: 'app-${tag.slice(3)}',
  imports: [${component}, ${component}Forms, ReactiveFormsModule],
  template: '<${tag} [formControl]="value" [${option}]="${option}" />',
})
export class ${example} {
  value = new FormControl<${type} | null>(null);
  ${option} = ${code};
}`,
    'Web Components': `<${tag}></${tag}>

<script type="module">
  ${uses ? `import { ${uses} } from '@luanui/webcomponent';` : `import '@luanui/webcomponent';`}

  const input = document.querySelector('${tag}');
  input.${option} = ${code};
  input.onChange = ({ value }) => console.log(value);
</script>`,
  };
}

function Frameworks({ usage }: { usage: Usage }) {
  const [framework, setFramework] = useState('React');
  const all: Record<string, string> = usage.code || examples(usage);
  return (
    <section id="frameworks">
      <h2>Your framework</h2>
      <p>One component, the same options everywhere. This is how it will be used.</p>
      <div className="tabs">
        {Object.keys(all).map((name) => (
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
      <Code>{all[framework]}</Code>
    </section>
  );
}

/** The list of sections of a page, the same for every component. */
export const sectionsOf = (
  extras = 'Pickers and extras',
  more: string[][] = [],
  withFormats = true,
) => [
  ['playground', 'Playground'],
  ['frameworks', 'Your framework'],
  ...more,
  ['options', 'Options'],
  ['events', 'Events'],
  ['pickers', extras],
  ...(withFormats ? [['formats', 'Formats']] : []),
  ['languages', 'Languages'],
  ['keyboard', 'Keyboard'],
];

export function ComponentPage({
  title,
  about,
  demo,
  usage,
  before,
  options,
  opens = true,
  events = [],
  extras,
  formats,
  texts,
  keys,
}: {
  title: string;
  about: string;
  demo: ReactNode;
  usage: Usage;
  /** Sections of this component only, before the options. */
  before?: ReactNode;
  options: string[][];
  /** Whether it has a picker or a list. */
  opens?: boolean;
  /** Events of this component only. */
  events?: string[][];
  extras: { title?: string; about?: string; rows: string[][] };
  formats?: { about: string; rows: string[][] };
  /** What replaces the built-in texts. */
  texts: string;
  keys: string[][];
}) {
  return (
    <>
      <div className="hero">
        <h1>{title}</h1>
        <p>{about}</p>
      </div>
      <section id="playground" aria-label="Playground">
        {demo}
      </section>
      <Frameworks usage={usage} />
      {before}
      <section id="options">
        <h2>Options</h2>
        <Table head={['Option', 'Default', 'What it does']} rows={options} />
      </section>
      <section id="events">
        <h2>Events</h2>
        <Table
          head={['Event', 'When']}
          rows={[...eventRows.filter(([name]) => opens || !name.includes('onOpen')), ...events]}
        />
      </section>
      <section id="pickers">
        <h2>{extras.title || 'Pickers and extras'}</h2>
        <p>
          {rich(extras.about || 'Nothing extra is shipped unless you import it, with its styles.')}
        </p>
        <Table head={['Code', 'Result']} rows={extras.rows} />
      </section>
      {formats && (
        <section id="formats">
          <h2>Formats</h2>
          <p>{rich(formats.about)}</p>
          <Table head={['Format', 'Value']} rows={formats.rows} />
        </section>
      )}
      <section id="languages">
        <h2>Languages</h2>
        <p>
          {rich(
            `English, Portuguese and Spanish are built in. The component follows the browser, \`locale\` chooses another, and English is used when there is no translation. Each text can be replaced with ${texts}.`,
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
