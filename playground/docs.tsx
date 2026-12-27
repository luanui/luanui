/** @jsxImportSource react */
// The sections of the overview.
import { Code } from './code';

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
