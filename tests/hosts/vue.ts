import { createApp, h, nextTick, shallowRef } from 'vue';
import { DateInput } from '../../output/vue/src/index';
import { keepValue, type Options, type Start } from './host';

export const start: Start = (container, initial) => {
  const options = shallowRef(initial);
  const app = createApp({
    render: () =>
      h(
        DateInput,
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
