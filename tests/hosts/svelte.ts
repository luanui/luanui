import { flushSync, mount, unmount } from 'svelte';
import type { Options, Start } from './host';
import SvelteApp from './svelte-app.svelte';

export const start: Start = (container, initial, component = 'DateInput') => {
  const app = mount(SvelteApp, { target: container, props: { initial, component } }) as {
    set(next: Options): void;
  };
  flushSync();
  return {
    set(next: Options) {
      app.set(next);
      flushSync();
    },
    remove: () => void unmount(app),
  };
};
