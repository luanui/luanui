<script lang="ts">
  import { DateInput } from '../../output/svelte/src/index';
  import { keepValue, type Options } from './host';

  const { initial }: { initial: Options } = $props();
  // svelte-ignore state_referenced_locally
  let options = $state.raw(initial);

  export function set(next: Options) {
    options = { ...options, ...next };
  }

  const props = $derived(keepValue(options, (value) => set({ value })));
</script>

<DateInput {...props} />
