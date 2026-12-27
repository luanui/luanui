// Snippets of the application inside the places the components create.
import { mount, unmount, type Snippet } from 'svelte';
import { createTemplates, templateArgs } from '../../../output/svelte/src/core/templates';
import Template from './template.svelte';

export interface Snippets {
  option?: Snippet<unknown[]>;
  selected?: Snippet<unknown[]>;
  tag?: Snippet<unknown[]>;
  group?: Snippet<unknown[]>;
  empty?: Snippet<unknown[]>;
}

const snippetOf: Record<string, keyof Snippets> = {
  renderOption: 'option',
  renderSelected: 'selected',
  renderTag: 'tag',
  renderGroup: 'group',
  renderEmpty: 'empty',
};

export function createSnippets(context: Map<unknown, unknown>, snippets: () => Snippets) {
  const mounted = new Map<number, Record<string, unknown>>();
  const templates = createTemplates((drawn) => {
    const ids = new Set(drawn.map((place) => place.id));
    for (const [id, app] of mounted) {
      if (ids.has(id)) continue;
      unmount(app);
      mounted.delete(id);
    }
    for (const place of drawn) {
      if (mounted.has(place.id)) continue;
      const props = { snippet: () => snippets()[place.template], args: templateArgs(place) };
      mounted.set(place.id, mount(Template, { target: place.host, context, props }));
    }
  });
  return {
    /** The functions of the content that has a snippet. */
    functions: () =>
      Object.fromEntries(
        Object.entries(templates.render).filter(([prop]) => snippets()[snippetOf[prop]]),
      ),
    destroy: templates.destroy,
  };
}
