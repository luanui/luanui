// The generator does not create `v-model`, which is how Vue binds a value. See research R9.
import { type Component, defineComponent, h, shallowRef, Teleport } from 'vue';
import { createTemplates, type Drawn } from '../../../output/vue/src/core/templates';
import Date from '../../../output/vue/src/date-input/date-input.vue';
import Range from '../../../output/vue/src/date-range-input/date-range-input.vue';
import type { DateValue } from '../../../output/vue/src/date-input/types';
import Chooser from '../../../output/vue/src/lookup/lookup.vue';
import Tags from '../../../output/vue/src/tag-input/tag-input.vue';
import DateTime from '../../../output/vue/src/date-time-input/date-time-input.vue';
import Time from '../../../output/vue/src/time-input/time-input.vue';
import Select from '../../../output/vue/src/time-select/time-select.vue';

const slotOf: Record<string, Drawn['template']> = {
  renderOption: 'option',
  renderSelected: 'selected',
  renderTag: 'tag',
  renderGroup: 'group',
  renderEmpty: 'empty',
};

const withModel = (name: string, Base: Component, templated = false) =>
  defineComponent({
    name,
    inheritAttrs: false,
    props: { modelValue: { type: null, default: undefined } },
    emits: ['update:modelValue'],
    setup(props, { attrs, emit, slots }) {
      const report = (change: { value: unknown }) => {
        emit('update:modelValue', change.value as DateValue);
        (attrs.onValueChange as ((change: { value: unknown }) => void) | undefined)?.(change);
      };
      const drawn = shallowRef<Drawn[]>([]);
      const templates = templated ? createTemplates((next) => (drawn.value = next)) : undefined;
      return () => {
        // A slot given replaces the function of the same content.
        const functions = Object.entries(templates?.render || {}).filter(
          ([prop]) => slots[slotOf[prop]],
        );
        const base = h(Base, {
          ...attrs,
          ...Object.fromEntries(functions),
          ...(props.modelValue !== undefined && { value: props.modelValue }),
          onValueChange: report,
        });
        if (!templated) return base;
        return [
          base,
          ...drawn.value.map((place) =>
            h(Teleport, { key: place.id, to: place.host }, [slots[place.template]?.(place.props)]),
          ),
        ];
      };
    },
  });

// Marked, so an application that imports one input does not receive the others.
export const DateInput = /* @__PURE__ */ withModel('DateInput', Date);
export const DateTimeInput = /* @__PURE__ */ withModel('DateTimeInput', DateTime);
export const TimeInput = /* @__PURE__ */ withModel('TimeInput', Time);
export const TimeSelect = /* @__PURE__ */ withModel('TimeSelect', Select);
export const DateRangeInput = /* @__PURE__ */ withModel('DateRangeInput', Range);
export const Lookup = /* @__PURE__ */ withModel('Lookup', Chooser, true);
export const TagInput = /* @__PURE__ */ withModel('TagInput', Tags, true);
