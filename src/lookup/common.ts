// What the controllers of Lookup and Tag Input share: state of the field, focus, form, buttons of
// the application and the sub-search.
import { isOn } from '../core/field';
import { keyOf, type LookupRecord } from '../core/lookup';
import { detachAddons, syncAddons, type AddonsLink, type PickerState } from '../core/picker';
import { applyStyle } from '../core/style';
import { button } from '../pickers/dom';
import { accessOf, createPopup, searchOf, type PopupHost } from './popup';
import { lookupTexts } from './texts';
import type { ActionContext, ChooserConfig, LookupAction, SubSearchHandle } from './types';

export interface ChooserHost<Config extends ChooserConfig> {
  container: HTMLElement;
  field: HTMLInputElement;
  multiple: boolean;
  config(): Config;
  popup: Omit<PopupHost, 'container' | 'field' | 'config' | 'footer' | 'multiple'>;
  context(): Pick<ActionContext, 'record' | 'choose'>;
  /** The records chosen in the sub-search. */
  take(records: LookupRecord[]): void;
  focus(): void;
  leave(): void;
  reset(): void;
}

/** The text the person typed: an option of a frame, such as `required=""`, is on. */
export function normalize<Config extends ChooserConfig>(config: Config): Config {
  return {
    ...config,
    disabled: isOn(config.disabled),
    readOnly: isOn(config.readOnly),
    required: isOn(config.required),
    invalid: isOn(config.invalid),
  };
}

export function createChooser<Config extends ChooserConfig>(host: ChooserHost<Config>) {
  const { container, field } = host;
  const addons: AddonsLink = {};
  let inside = false;
  let sub: SubSearchHandle | undefined;
  let subOwner: Config['subSearch'];
  let buttons: HTMLElement[] = [];
  let drawn = '';

  type Own = () => Pick<ActionContext, 'text' | 'search' | 'close'>;
  const own: Own = () => ({
    text: popup.text() || field.value,
    search: (text) => popup.open(text ?? field.value),
    close: popup.close,
  });

  function actionButtons(place: 'field' | 'list' | 'search', act = own): HTMLElement[] {
    const config = host.config();
    return (config.actions || [])
      .filter(
        (action: LookupAction) =>
          (action.places || ['field']).includes(place) && !action.hidden?.(host.context().record),
      )
      .map((action: LookupAction) => {
        const node = button('lu-lookup__action', action.label, action.label);
        const { record } = host.context();
        node.disabled = config.disabled! || !!action.disabled?.(record);
        node.addEventListener('mousedown', (event) => event.preventDefault());
        node.addEventListener('click', () => action.run({ ...host.context(), ...act() }));
        return node;
      });
  }

  const popup = createPopup({
    ...host.popup,
    multiple: host.multiple,
    container,
    field,
    config: host.config,
    footer() {
      const nodes = actionButtons('list');
      if (sub?.offered) {
        const config = host.config();
        const { advanced } = lookupTexts(config.locale, config.texts);
        const more = button('lu-lookup__action', advanced, advanced);
        more.addEventListener('mousedown', (event) => event.preventDefault());
        more.addEventListener('click', () => sub!.open(popup.text()));
        nodes.push(more);
      }
      return nodes;
    },
  });

  const onFocusIn = (event: FocusEvent) => {
    if (inside) return;
    inside = true;
    host.focus();
    host.config().onFocus?.(event);
  };
  const onFocusOut = (event: FocusEvent) => {
    const next = event.relatedTarget as Node | null;
    // A dialog of the component keeps the focus inside, even while nothing has it.
    if (!inside || container.contains(next) || container.querySelector('dialog[open]')) return;
    inside = false;
    popup.close();
    host.leave();
    host.config().onBlur?.(event);
  };
  const root = container.getRootNode();
  const onReset = (event: Event) => {
    if (event.target !== field.form) return;
    // The browser resets its own fields after this event, unless the application prevents it.
    setTimeout(() => {
      if (!event.defaultPrevented && container.isConnected) host.reset();
    });
  };
  container.addEventListener('focusin', onFocusIn);
  container.addEventListener('focusout', onFocusOut);
  root.addEventListener('reset', onReset);

  return {
    popup,
    isInside: () => inside,
    accessOf: () => accessOf(host.config()),
    texts: () => lookupTexts(host.config().locale, host.config().texts),
    /** Looks for the records of identifiers, first among the ones given. */
    known(ids: unknown[]): (LookupRecord | undefined)[] {
      const access = accessOf(host.config());
      const options = host.config().options || [];
      return ids.map((id) => options.find((record) => keyOf(access.id(record)) === keyOf(id)));
    },
    /** Applies the options to the field and to what the component adds around it. */
    apply(describedBy: string, placeholder: string): void {
      const config = host.config();
      field.disabled = config.disabled!;
      // A read-only field would be left out of the validation of the form.
      field.readOnly = config.readOnly!;
      field.placeholder = config.placeholder ?? placeholder;
      const described = [config.describedBy, describedBy].filter(Boolean).join(' ');
      if (described) field.setAttribute('aria-describedby', described);
      else field.removeAttribute('aria-describedby');
      field.inputMode = config.mode === 'select' ? 'none' : 'text';
      field.setAttribute('role', 'combobox');
      field.setAttribute('aria-expanded', String(popup.isOpen()));
      field.setAttribute('aria-haspopup', config.mode === 'select' ? 'dialog' : 'listbox');
      container.setAttribute('data-mode', config.mode!);
      container.toggleAttribute('data-disabled', config.disabled!);
      container.toggleAttribute('data-readonly', config.readOnly!);
      applyStyle(container, config.rootStyle);
      applyStyle(field, config.fieldStyle);
      for (const name of (config.fieldClass || '').split(/\s+/).filter(Boolean)) {
        field.classList.add(name);
      }
      if (config.subSearch !== subOwner) {
        sub?.destroy();
        subOwner = config.subSearch;
        sub = subOwner?.attach({
          container,
          field,
          multiple: host.multiple,
          config: host.config,
          search: (query) => searchOf(host.config())(query),
          text: () => popup.text() || (config.mode === 'lookup' ? field.value : ''),
          choose: host.take,
          actions: (act) => actionButtons('search', act),
          opening: popup.close,
        });
      }
      sub?.update();
      // Drawn again only when something of them changed, so a pressed button is not replaced.
      const { record } = host.context();
      const key = JSON.stringify(
        (config.actions || []).map((action) => [
          action.label,
          !!action.disabled?.(record),
          !!action.hidden?.(record),
          config.disabled,
        ]),
      );
      if (key !== drawn) {
        drawn = key;
        buttons.forEach((node) => node.remove());
        buttons = actionButtons('field');
        container.append(...buttons);
      } else {
        // The functions may be new ones.
        const fresh = actionButtons('field');
        buttons.forEach((node, at) => node.replaceWith(fresh[at]));
        buttons = fresh;
      }
      const state: PickerState = {
        value: '',
        filled: false,
        format: '',
        disabled: config.disabled!,
        readOnly: config.readOnly!,
        check: () => null,
      };
      syncAddons(addons, config.addons, container, field, state);
    },
    destroy(): void {
      container.removeEventListener('focusin', onFocusIn);
      container.removeEventListener('focusout', onFocusOut);
      root.removeEventListener('reset', onReset);
      popup.destroy();
      sub?.destroy();
      detachAddons(addons);
      buttons.forEach((node) => node.remove());
    },
  };
}
