/** @jsxImportSource react */
import { useMemo, useState } from 'react';
import { calendar, clearButton, DateInput, dayShortcuts } from '../output/react/src/index';
import { categories } from './components';
import { Theming } from './docs';
import { pathOf } from './paths';
import { BrowserSupport, GettingStarted } from './start';

const principles = [
  ['One source', 'The same options, events and behavior in every framework.'],
  ['Accessible', 'Designed for keyboards and screen readers, aiming at WCAG 2.2 AA.'],
  ['Only what is missing', 'If a native element does the job, use the native element.'],
  ['Lightweight', 'A size budget for every component, and no third-party code at run time.'],
  ['Yours to style', 'Change everything, one area or a single input, or start with no styles.'],
  ['Private', 'No tracking and no external requests, so it works offline.'],
];

function Preview() {
  const [value, setValue] = useState<string | null>('2026-12-24');
  const picker = useMemo(() => calendar({ renderFooter: dayShortcuts([0, 7, 30]) }), []);
  const addons = useMemo(() => [clearButton()], []);
  return (
    <div className="card preview">
      <label htmlFor="preview">Delivery date</label>
      <DateInput
        inputId="preview"
        value={value}
        picker={picker}
        addons={addons}
        onValueChange={(change) => setValue(change.value)}
      />
      <output htmlFor="preview">
        Your application receives <code>{JSON.stringify(value)}</code>
      </output>
    </div>
  );
}

export function Home() {
  return (
    <>
      <div className="hero split">
        <div>
          <p className="eyebrow">Open source UI library</p>
          <h1>
            Write once, <em>use in any framework</em>
          </h1>
          <p className="lead">
            Components for Angular, React, Vue, Svelte and Web Components, built from a single
            source.
          </p>
          <div className="actions">
            <a className="button primary" href={pathOf()} data-section="start">
              Get started
            </a>
            <a className="button" href={pathOf('date-input')}>
              Try the Date Input
            </a>
          </div>
          <ul className="badges">
            {['React', 'Angular', 'Vue', 'Svelte', 'Web Components'].map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </div>
        <Preview />
      </div>

      <GettingStarted />
      <BrowserSupport />

      <section id="components">
        <h2>Components</h2>
        {categories.map((category) => (
          <div key={category.name}>
            <h3>{category.name}</h3>
            <div className="grid">
              {category.components.map(({ name, path, about }) => {
                const content = (
                  <>
                    <strong>{name}</strong>
                    <span>{about}</span>
                    <span className={path ? 'status ready' : 'status'}>
                      {path ? 'Available' : 'Planned'}
                    </span>
                  </>
                );
                return path ? (
                  <a key={name} className="card tile" href={pathOf(path)}>
                    {content}
                  </a>
                ) : (
                  <div key={name} className="card tile">
                    {content}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </section>

      <section id="principles">
        <h2>Why LuanUI</h2>
        <div className="grid">
          {principles.map(([title, text]) => (
            <div key={title} className="card tile">
              <strong>{title}</strong>
              <span>{text}</span>
            </div>
          ))}
        </div>
      </section>

      <Theming />
    </>
  );
}
