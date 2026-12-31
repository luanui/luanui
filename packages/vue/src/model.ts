// The generator does not create `v-model`, which is how Vue binds a value. See research R9.
import { type Component, defineComponent, h, shallowRef, Teleport } from 'vue';
import { createTemplates, type Drawn } from '../../../output/vue/src/core/templates';
import Date from '../../../output/vue/src/date-input/date-input.vue';
import Range from '../../../output/vue/src/date-range-input/date-range-input.vue';
import type { DateValue } from '../../../output/vue/src/date-input/types';
import Chooser from '../../../output/vue/src/lookup/lookup.vue';
import Attachments from '../../../output/vue/src/attachment-input/attachment-input.vue';
import Masked from '../../../output/vue/src/masked-input/masked-input.vue';
import Numeric from '../../../output/vue/src/number-input/number-input.vue';
import Tags from '../../../output/vue/src/tag-input/tag-input.vue';
import DateTime from '../../../output/vue/src/date-time-input/date-time-input.vue';
import Time from '../../../output/vue/src/time-input/time-input.vue';
import ScheduleBase from '../../../output/vue/src/schedule/schedule.vue';
import SignatureInputBase from '../../../output/vue/src/signature-input/signature-input.vue';
import DataTableBase from '../../../output/vue/src/data-table/data-table.vue';
import TimeRangeBase from '../../../output/vue/src/time-range/time-range.vue';
import ToasterBase from '../../../output/vue/src/toaster/toaster.vue';
import Select from '../../../output/vue/src/time-select/time-select.vue';

/** The slot of a content function has its name without `render`: `renderOption` is `option`. */
const slotOf = (prop: string) => prop.slice('render'.length).toLowerCase();

const withModel = (name: string, Base: Component, made?: typeof createTemplates) =>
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
      // Given by the ones with templates, so the others do not receive their code.
      const templates = made?.((next) => (drawn.value = next));
      return () => {
        // A slot given replaces the function of the same content.
        const functions = Object.entries(templates?.render || {}).filter(
          ([prop]) => slots[slotOf(prop)],
        );
        const base = h(Base, {
          ...attrs,
          ...Object.fromEntries(functions),
          ...(props.modelValue !== undefined && { value: props.modelValue }),
          onValueChange: report,
        });
        if (!made) return base;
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
export const MaskedInput = /* @__PURE__ */ withModel('MaskedInput', Masked);
export const NumberInput = /* @__PURE__ */ withModel('NumberInput', Numeric);
export const AttachmentInput = /* @__PURE__ */ withModel(
  'AttachmentInput',
  Attachments,
  createTemplates,
);
export const Lookup = /* @__PURE__ */ withModel('Lookup', Chooser, createTemplates);
export const TagInput = /* @__PURE__ */ withModel('TagInput', Tags, createTemplates);
export const Toaster = /* @__PURE__ */ withModel('Toaster', ToasterBase, createTemplates);
export const TimeRange = /* @__PURE__ */ withModel('TimeRange', TimeRangeBase);
export const DataTable = /* @__PURE__ */ withModel('DataTable', DataTableBase, createTemplates);
export const SignatureInput = /* @__PURE__ */ withModel('SignatureInput', SignatureInputBase);
export const Schedule = /* @__PURE__ */ withModel('Schedule', ScheduleBase, createTemplates);
