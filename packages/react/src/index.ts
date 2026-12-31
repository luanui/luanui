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
import Attachments from '../../../output/react/src/attachment-input/attachment-input';
import Table from '../../../output/react/src/data-table/data-table';
import Agenda from '../../../output/react/src/schedule/schedule';
import Chooser from '../../../output/react/src/lookup/lookup';
import Tags from '../../../output/react/src/tag-input/tag-input';
import Toasts from '../../../output/react/src/toaster/toaster';

export * from '../../../output/react/src/index';

type Given = Record<string, ((...args: unknown[]) => ReactNode) | undefined>;

/** The content function of a template has its name after `render`: `option` is `renderOption`. */
const propOf = (template: string) => `render${template[0].toUpperCase()}${template.slice(1)}`;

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
        given[propOf(place.template)]?.(...templateArgs(place)),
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
export const AttachmentInput = /* @__PURE__ */ withTemplates(Attachments);
export const Toaster = /* @__PURE__ */ withTemplates(Toasts);
export const DataTable = /* @__PURE__ */ withTemplates(Table);
export const Schedule = /* @__PURE__ */ withTemplates(Agenda);
