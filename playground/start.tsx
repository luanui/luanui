/** @jsxImportSource react */
import { useState } from 'react';
import { Code } from './code';
import { frameworks } from './snippets';

/** How to install a package and use it, one framework at a time. */
export function GettingStarted() {
  const [chosen, setChosen] = useState(frameworks[0]);
  const { id, name, needs, where, styles, file, example } = chosen;
  const packageName = `@luanui/${id}`;
  return (
    <section id="start" className="start">
      <h2>Getting started</h2>
      <p>
        There is one package for each framework. Choose yours; the examples are the same field, a
        delivery date with a calendar.
      </p>
      <div className="tabs" role="group" aria-label="Framework">
        {frameworks.map((framework) => (
          <button
            key={framework.id}
            type="button"
            className="button"
            aria-pressed={framework === chosen}
            onClick={() => setChosen(framework)}
          >
            {framework.name}
          </button>
        ))}
      </div>
      <p aria-live="polite">{needs}</p>

      <h3>1. Install</h3>
      <Code key={`install-${id}`} label="install command">{`npm install ${packageName}`}</Code>

      <h3>2. Import the styles</h3>
      <p>{where}</p>
      <Code key={`styles-${id}`} label="style imports">
        {styles}
      </Code>

      <h3>3. Use a component</h3>
      <p>
        <code>{file}</code>
      </p>
      <Code key={`example-${id}`} label={`${name} example`}>
        {example}
      </Code>

      <ul className="links">
        <li>
          <a href={`https://www.npmjs.com/package/${packageName}`}>{packageName} on npm</a>
        </li>
        <li>
          <a href="https://github.com/luanui/luanui/tree/main/docs">Component docs</a>
        </li>
        <li>
          <a href="https://github.com/luanui/luanui">Source on GitHub</a>
        </li>
      </ul>
      <p className="packages">
        All packages:{' '}
        {frameworks.map((framework) => (
          <a key={framework.id} href={`https://www.npmjs.com/package/@luanui/${framework.id}`}>
            @luanui/{framework.id}
          </a>
        ))}
      </p>
    </section>
  );
}
