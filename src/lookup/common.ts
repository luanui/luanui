// What the controllers of Lookup and Tag Input share: state of the field, focus, form, buttons of
// the application and the sub-search.
import { stillOwed } from '../core/codec';
import { hearReset, isOn } from '../core/field';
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
  /** What the person typed, when the field may show a text of the component. */
  written?(): string;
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
  let classes: string[] = [];
  // Delivered to the application and not written back by it, from the oldest.
  let owed: string[] = [];
  let owedAt = 0;
  const written = () => host.written?.() ?? field.value;

  type Own = () => Pick<ActionContext, 'text' | 'search' | 'close'>;
  const own: Own = () => ({
    text: popup.text() || written(),
    search: (text) => popup.open(text ?? written()),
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
        node.onclick = () => action.run({ ...host.context(), ...act() });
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

  const onReset = (event: Event) => {
    if (event.target !== field.form) return;
    // The browser resets its own fields after this event, unless the application prevents it.
    setTimeout(() => {
      if (!event.defaultPrevented && container.isConnected) host.reset();
    });
  };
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
  container.addEventListener('focusin', onFocusIn);
  container.addEventListener('focusout', onFocusOut);
  const deaf = hearReset(container, onReset);

  return {
    popup,
    isInside: () => inside,
    accessOf: () => accessOf(host.config()),
    /** Called before the application is told of a value. */
    told(key: string, received?: string): void {
      owed = stillOwed(owed, owedAt);
      owedAt = Date.now();
      if (key !== (owed.length ? owed[owed.length - 1] : received)) owed.push(key);
    },
    /**
     * Says whether a value of the application is an old one written back late, by the rule of
     * `createSync`. Without a value, forgets what was delivered.
     */
    late(key?: string): boolean {
      const inside = container.contains((container.getRootNode() as Document).activeElement);
      const fresh = inside && stillOwed(owed, owedAt).includes(key!);
      const at = fresh ? owed.indexOf(key!) : -1;
      owed = at < 0 ? [] : owed.slice(at + 1);
      return !!owed.length;
    },
    texts: () => lookupTexts(host.config().locale, host.config().texts),
    /** Looks for the records of identifiers, first among the ones given. */
    known(ids: unknown[]): (LookupRecord | undefined)[] {
      const access = accessOf(host.config());
      const options = host.config().options || [];
      // Of two records with an identifier, the first one counts.
      const byId = new Map(
        options.map((record) => [keyOf(access.id(record)), record] as const).reverse(),
      );
      return ids.map((id) => byId.get(keyOf(id)));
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
      field.classList.remove(...classes);
      classes = (config.fieldClass || '')
        .split(/\s+/)
        .filter((name) => name && !field.classList.contains(name));
      field.classList.add(...classes);
      if (config.subSearch !== subOwner) {
        sub?.destroy();
        subOwner = config.subSearch;
        sub = subOwner?.attach({
          container,
          field,
          multiple: host.multiple,
          config: host.config,
          search: (query) => searchOf(host.config())(query),
          text: (typed) =>
            popup.text() ||
            (host.config().mode === 'lookup' && !(typed && host.context().record) ? written() : ''),
          choose: host.take,
          actions: (act) => actionButtons('search', act),
          opening: popup.close,
        });
      }
      sub?.update();
      // Nothing stays open over a field that cannot change.
      if (config.disabled || config.readOnly) {
        popup.close();
        sub?.close();
      }
      // Drawn again only when something of them changed, so a button keeps the focus.
      const fresh = actionButtons('field');
      const old = buttons;
      if (fresh.length === old.length && fresh.every((node, at) => node.isEqualNode(old[at]))) {
        // The functions may be new ones.
        old.forEach((node, at) => (node.onclick = fresh[at].onclick));
      } else {
        // Kept first: removing the focused one leaves the component, which comes back here.
        buttons = fresh;
        old.forEach((node) => node.remove());
        container.append(...buttons);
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
      deaf();
      popup.destroy();
      sub?.destroy();
      detachAddons(addons);
      buttons.forEach((node) => node.remove());
    },
  };
}
