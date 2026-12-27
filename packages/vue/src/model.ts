// The generator does not create `v-model`, which is how Vue binds a value. See research R9.
import { type Component, defineComponent, h } from 'vue';
import Date from '../../../output/vue/src/date-input/date-input.vue';
import Range from '../../../output/vue/src/date-range-input/date-range-input.vue';
import type { DateInputChange, DateValue } from '../../../output/vue/src/date-input/types';
import DateTime from '../../../output/vue/src/date-time-input/date-time-input.vue';
import Time from '../../../output/vue/src/time-input/time-input.vue';
import Select from '../../../output/vue/src/time-select/time-select.vue';

const withModel = (name: string, Base: Component) =>
  defineComponent({
    name,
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

// Marked, so an application that imports one input does not receive the others.
export const DateInput = /* @__PURE__ */ withModel('DateInput', Date);
export const DateTimeInput = /* @__PURE__ */ withModel('DateTimeInput', DateTime);
export const TimeInput = /* @__PURE__ */ withModel('TimeInput', Time);
export const TimeSelect = /* @__PURE__ */ withModel('TimeSelect', Select);
export const DateRangeInput = /* @__PURE__ */ withModel('DateRangeInput', Range);
