// A rule written in the markup is new at each update, and an application may draw again when told of
// its failure.
import { createElement, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, test } from 'vitest';
import * as library from '../../output/react/src/index';

test.each([
  ['TimeInput', 'HH:mm', '09:00'],
  ['TimeSelect', 'HH:mm', '09:00'],
  ['DateInput', 'dd/MM/yyyy', '2026-12-24'],
  ['DateTimeInput', 'dd/MM/yyyy HH:mm', '2026-12-24T09:00:00Z'],
  ['DateRangeInput', 'dd/MM/yyyy', { start: '2026-12-24', end: '2026-12-26' }],
])('a rule or a format that fails does not draw the %s forever', async (name, format, value) => {
  const fail = () => {
    throw new Error('hours not loaded');
  };
  // A format written in the markup is new at each update, as a rule is.
  for (const part of ['isUnavailable', 'valueFormat']) {
    const host = document.body.appendChild(document.createElement('div'));
    const root = createRoot(host);
    let told = 0;
    function App() {
      const [, setFailure] = useState(0);
      return createElement(library[name as 'TimeInput'] as (props: object) => never, {
        format,
        value,
        [part]:
          part === 'isUnavailable'
            ? () => fail()
            : { read: fail, readTime: fail, readMoment: fail },
        // Stops by itself, so a loop fails the test instead of hanging it.
        onError: () => {
          if (++told < 30) setFailure(told);
        },
      });
    }
    root.render(createElement(App));
    await new Promise((resolve) => setTimeout(resolve, 300));
    const heard = told;
    root.unmount();
    host.remove();
    expect(heard).toBeGreaterThan(0);
    expect(heard).toBeLessThan(10);
  }
});
