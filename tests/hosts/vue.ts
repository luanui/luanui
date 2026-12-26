import { createApp, h, nextTick, shallowRef } from 'vue';
import * as library from '../../output/vue/src/index';
import { keepValue, type Options, type Start } from './host';

export const start: Start = (container, initial, component = 'DateInput') => {
  const options = shallowRef(initial);
  const app = createApp({
    render: () =>
      h(
        library[component],
        keepValue(options.value, (value) => {
          options.value = { ...options.value, value };
        }) as object,
      ),
  });
  app.mount(container);
  return {
    async set(next: Options) {
      options.value = { ...options.value, ...next };
      await nextTick();
    },
    remove: () => app.unmount(),
  };
};
