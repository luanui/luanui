// What the React package gives: the generated code, with render functions that return React content.
import {
  createElement,
  Fragment,
  useState,
  useSyncExternalStore,
  type FunctionComponent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import {
  createTemplates,
  templateArgs,
  type Drawn,
} from '../../../output/react/src/core/templates';
import Chooser from '../../../output/react/src/lookup/lookup';
import Tags from '../../../output/react/src/tag-input/tag-input';

export * from '../../../output/react/src/index';

type Given = Record<string, ((...args: unknown[]) => ReactNode) | undefined>;

const propOf = {
  option: 'renderOption',
  selected: 'renderSelected',
  tag: 'renderTag',
  group: 'renderGroup',
  empty: 'renderEmpty',
} as const;

function createStore() {
  let drawn: Drawn[] = [];
  const listeners = new Set<() => void>();
  const templates = createTemplates((next) => {
    drawn = next;
    listeners.forEach((listener) => listener());
  });
  return {
    render: templates.render,
    read: () => drawn,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

/** Draws apart from the component, so that new places do not render it again. */
function Templates({ store, given }: { store: ReturnType<typeof createStore>; given: Given }) {
  const drawn = useSyncExternalStore(store.subscribe, store.read, store.read);
  return createElement(
    Fragment,
    null,
    drawn.map((place) =>
      createPortal(
        given[propOf[place.template]]?.(...templateArgs(place)),
        place.host,
        String(place.id),
      ),
    ),
  );
}

// Portals keep the context of the application, such as its theme and router.
function withTemplates(Base: FunctionComponent<never>) {
  return function Templated(props: object) {
    const given = props as Given;
    const [store] = useState(createStore);
    const functions = Object.fromEntries(
      Object.entries(store.render).filter(([name]) => given[name]),
    );
    return createElement(
      Fragment,
      null,
      createElement(Base as FunctionComponent<object>, { ...props, ...functions }),
      createElement(Templates, { store, given }),
    );
  };
}

// Marked, so an application that imports one input does not receive the others.
export const Lookup = /* @__PURE__ */ withTemplates(Chooser);
export const TagInput = /* @__PURE__ */ withTemplates(Tags);
