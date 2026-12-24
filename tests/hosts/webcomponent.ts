import '../../output/webcomponent/src/index';
import { keepValue, type Options, type Start } from './host';

export const start: Start = (container, initial) => {
  const element = document.createElement('lu-date-input') as HTMLElement & Options;
  Object.assign(
    element,
    keepValue(initial, (value) => {
      element.value = value;
    }),
  );
  container.append(element);
  return {
    set: (next: Options) => void Object.assign(element, next),
    remove: () => element.remove(),
  };
};
