import '../../output/webcomponent/src/index';
import { keepValue, type Options, type Start } from './host';

export const start: Start = (container, initial, component = 'DateInput') => {
  const tag = component === 'DateInput' ? 'lu-date-input' : 'lu-date-time-input';
  const element = document.createElement(tag) as HTMLElement & Options;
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
