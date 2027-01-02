/** @jsxImportSource react */
import { useState } from 'react';
import { Code } from './code';
import { frameworks } from './snippets';

/** The versions of the READMEs: a change here goes there too. */
const browsers = [
  ['Chrome', '123+'],
  ['Edge', '123+'],
  ['Firefox', '125+'],
  ['Safari', '26+'],
  ['Safari on iOS', '26+'],
  ['Chrome on Android', '123+'],
];

export function BrowserSupport() {
  return (
    <section id="browsers">
      <h2 id="browsers-title">Browser support</h2>
      <div className="card">
        <table className="browsers" aria-labelledby="browsers-title">
          <thead>
            <tr>
              {browsers.map(([name]) => (
                <th key={name} scope="col">
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              {browsers.map(([name, version]) => (
                <td key={name}>{version}</td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="note">
        Tested with the Chromium, Firefox and WebKit engines: Edge and Chrome on Android use
        Chromium, Safari was tested through WebKit, and phones were only emulated. Older versions
        are not tested and may lack colors or fail, though some may work (Safari 18 in particular:
        everything passed in WebKit 18.2 except attaching files and signing, which could not be
        verified).
      </p>
    </section>
  );
}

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
