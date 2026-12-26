// The generator does not create `v-model`, which is how Vue binds a value. See research R9.
import { defineComponent, h } from 'vue';
import Base from '../../../output/vue/src/date-input/date-input.vue';
import type { DateInputChange, DateValue } from '../../../output/vue/src/date-input/types';

export const DateInput = defineComponent({
  name: 'DateInput',
  inheritAttrs: false,
  props: { modelValue: { type: null, default: undefined } },
  emits: ['update:modelValue'],
  setup(props, { attrs, emit }) {
    const report = (change: DateInputChange) => {
      emit('update:modelValue', change.value as DateValue);
      (attrs.onValueChange as ((change: DateInputChange) => void) | undefined)?.(change);
    };
    return () =>
      h(Base, {
        ...attrs,
        ...(props.modelValue !== undefined && { value: props.modelValue }),
        onValueChange: report,
      });
  },
});
