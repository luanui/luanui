import { createElement, StrictMode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { DateInput } from '../../output/react/src/index';
import { keepValue, type Options, type Start } from './host';

export const start: Start = (container, initial) => {
  const root = createRoot(container);
  let options = initial;
  const render = () => {
    const props = keepValue(options, (value) => {
      options = { ...options, value };
      render();
    });
    // The generated component types its events as browser events.
    root.render(createElement(StrictMode, null, createElement(DateInput, props)));
  };
  flushSync(render);
  return {
    set(next: Options) {
      options = { ...options, ...next };
      flushSync(render);
    },
    remove: () => root.unmount(),
  };
};
