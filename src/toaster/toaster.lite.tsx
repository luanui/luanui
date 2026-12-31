import { onMount, onUnMount, onUpdate, useMetadata, useRef, useStore } from '@builder.io/mitosis';
import { joinClasses } from '../core/style';
import { mountToaster, unmountToaster, updateToaster } from './toast';
import type { ToasterLink } from './toast';
import type { ToasterProps } from './types';

useMetadata({
  angular: {
    selector: 'lu-toaster',
    nativeAttributes: ['value', 'disabled', 'readOnly', 'required'],
  },
});

export default function Toaster(props: ToasterProps) {
  const container = useRef<HTMLDivElement>(null);

  // State never shares a name with an option, because some targets would mix them.
  const state = useStore({
    link: {} as ToasterLink,
    get rootClasses(): string {
      return joinClasses('lu-toaster', props.rootClass);
    },
    // The controller does everything in the page, so every target behaves the same.
    refresh() {
      updateToaster(state.link, {
        position: props.position,
        limit: props.limit,
        duration: props.duration,
        renderMessage: props.renderMessage,
        locale: props.locale,
        texts: props.texts,
        rootClass: props.rootClass,
      });
    },
  });

  onMount(() => {
    mountToaster(state.link, container);
    state.refresh();
  });

  onUnMount(() => {
    unmountToaster(state.link);
  });

  onUpdate(() => {
    state.refresh();
  }, [
    props.position,
    props.limit,
    props.duration,
    props.renderMessage,
    props.locale,
    props.texts,
    props.rootClass,
  ]);

  return <div ref={container} class={state.rootClasses} />;
}
