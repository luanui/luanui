// Short messages over the screen: a queue of the whole application and the region that shows it.
import { languageOf } from '../core/language';
import { joinClasses } from '../core/style';
import { button, element } from '../pickers/dom';
import type { ToasterProps, ToastHandle, ToastKind, ToastMessage, ToastOptions } from './types';

const texts = {
  en: {
    success: 'Success',
    info: 'Information',
    warning: 'Warning',
    error: 'Error',
    close: 'Close',
    messages: 'Messages',
  },
  pt: {
    success: 'Sucesso',
    info: 'Informação',
    warning: 'Atenção',
    error: 'Erro',
    close: 'Fechar',
    messages: 'Mensagens',
  },
  es: {
    success: 'Éxito',
    info: 'Información',
    warning: 'Aviso',
    error: 'Error',
    close: 'Cerrar',
    messages: 'Mensajes',
  },
};
const signs = { success: '✓', info: 'i', warning: '!', error: '✕' };

// A message is never changed in place: a change makes a new object, which is what redraws it.
let queue: (ToastMessage & { open?: { calls: number } })[] = [];
const views: View[] = [];
/** The place made for messages of an application that has no Toaster. */
let standing: View | undefined;
let count = 0;
let made = 0;
// Messages a screen reader was already told.
const said = new WeakSet<ToastMessage>();

const redraw = () => views.forEach((view) => view.draw());

function change(id: number, next: ToastOptions & { count?: number }): void {
  queue = queue.map((message) => {
    if (message.id !== id) return message;
    const changed = { ...message, ...next };
    // Given as `undefined`, which would be written as a word.
    return { ...changed, text: changed.text || '', kind: changed.kind || message.kind };
  });
  redraw();
}

function close(id: number): void {
  queue = queue.filter((message) => message.id !== id);
  redraw();
}

function stand(): void {
  views.push((standing = createView(document.body)));
}

function show(given: string | ToastOptions, kind?: ToastKind): ToastHandle {
  // A page of the server has nowhere to show it, and serves many people.
  if (typeof document === 'undefined') return { update() {}, close() {} };
  const options = typeof given === 'string' ? { text: given } : given;
  const wanted = { ...options, text: options.text || '', kind: kind || options.kind || 'info' };
  // With no Toaster on the page, the messages still have a place.
  if (!views.length) stand();
  // The same message again is shown once, with how many times it happened. Another action or other
  // data make another message, as each has something of its own to do or to show.
  const same = queue.find(
    (other) =>
      (['kind', 'text', 'title', 'data'] as const).every((key) => other[key] === wanted[key]) &&
      other.action?.label === wanted.action?.label &&
      other.action?.run === wanted.action?.run,
  );
  const id = same ? same.id : ++count;
  // The calls that asked for the message and have not closed it.
  const open = same?.open || { calls: 0 };
  open.calls++;
  if (same) change(id, { ...wanted, count: same.count + 1 });
  else {
    queue.push({ ...wanted, id, count: 1, open });
    redraw();
  }
  let closed = false;
  return {
    update(next) {
      if (!closed) change(id, next);
    },
    close() {
      // The last of them closes it.
      if (!closed && !--open.calls) close(id);
      closed = true;
    },
  };
}

const ofKind = (kind: ToastKind) => (text: string, options?: ToastOptions) =>
  show({ ...options, text }, kind);

/** Shows a message from anywhere in the application. */
export const toast = /* @__PURE__ */ Object.assign((given: string | ToastOptions) => show(given), {
  success: /* @__PURE__ */ ofKind('success'),
  info: /* @__PURE__ */ ofKind('info'),
  warning: /* @__PURE__ */ ofKind('warning'),
  error: /* @__PURE__ */ ofKind('error'),
});

interface Item {
  message: ToastMessage;
  node: HTMLElement;
  /** What, besides the message, changes how it is drawn. */
  look: string;
  /** Time left, or `0` to stay. */
  left: number;
  since: number;
  timer?: ReturnType<typeof setTimeout>;
  held: boolean;
  /** The pointer is on it. A finger leaves it while the browser still says it is hovered. */
  over: boolean;
}

interface View {
  id: number;
  draw(): void;
  update(config: ToasterProps): void;
  destroy(): void;
}

/** What has the focus in the tree of a node, which is not the document inside a shadow root. */
const focusAt = (node: Node) => (node.getRootNode() as Document).activeElement as HTMLElement;

function createView(container: HTMLElement): View {
  let config: ToasterProps = {};
  const items = new Map<number, Item>();
  const list = element('ol', { class: 'lu-toaster__list' });
  // Not atomic, or a new line would have those still there read again.
  const speaking = { class: 'lu-toaster__status', 'aria-atomic': 'false' };
  const polite = element('div', { ...speaking, role: 'status' });
  const urgent = element('div', { ...speaking, role: 'alert' });
  const region = element(
    'section',
    { popover: 'manual', 'data-lu-root': '' },
    list,
    polite,
    urgent,
  );
  container.append(region);
  // A pointer leaves the focus where it is: a message that received it would never leave.
  region.addEventListener('mousedown', (event) => {
    if ((event.target as Element).closest('button')) event.preventDefault();
  });
  // Moved in the page with the component, the messages are no longer shown.
  region.addEventListener('lu-moved', () => items.size && place(true));
  // Where the focus was before it came to a message.
  let before: HTMLElement | null = null;
  // What lost the focus last. Events name only the host of what is in a shadow root.
  let left: HTMLElement | undefined;
  const leaving = (event: Event) => (left = event.composedPath()[0] as HTMLElement);

  const labels = () => ({ ...texts[languageOf(config.locale)], ...config.texts });

  /** A window opened as modal covers the page, so the messages go inside it. */
  function place(again?: boolean): void {
    // From the last, as a window inside another covers it.
    const open = modals(document.querySelectorAll('*')).reverse();
    const top = open.find((dialog) => dialog.contains(focusAt(dialog))) || open[0];
    // The component may be off the page, such as one a framework removes or keeps for later, or
    // not shown, such as in a closed window.
    const home = top || (container.getClientRects().length ? container : document.body);
    const focused = focusAt(region);
    const inside = region.contains(focused);
    // Shown again, so it comes above what has just opened.
    if (again && region.matches(':popover-open')) region.hidePopover();
    if (again || region.parentElement !== home) home.append(region);
    if (!region.matches(':popover-open')) region.showPopover();
    // Moving takes the focus away.
    if (inside) focused.focus();
    // The body does not tell what happens inside a shadow root.
    watch(region.getRootNode());
  }

  /** The modal windows among some elements. Open shadow roots are gone into, and watched. */
  const modals = (nodes: Iterable<Element>): Element[] =>
    Array.from(nodes, (node) => {
      const shadow = node.shadowRoot;
      if (!shadow) return node.matches('dialog:modal') ? [node] : [];
      watch(shadow);
      return modals(shadow.querySelectorAll('*'));
    }).flat();

  /** Whether what came to the page brings a modal window, or a shadow root to watch. */
  const brings = (node: Node) =>
    node instanceof Element && !!modals([node, ...node.querySelectorAll('*')]).length;

  // Windows that open or close while there are messages.
  const windows = new MutationObserver((changes) => {
    const toggled = changes.some((record) =>
      record.type === 'attributes'
        ? record.target instanceof HTMLDialogElement
        : Array.from(record.addedNodes).some(brings),
    );
    if (toggled || !region.isConnected) place(true);
  });

  const watch = (root: Node) => {
    // Also what leaves the focus inside a shadow root, which the document does not hear of.
    root.addEventListener('focusout', leaving, true);
    windows.observe(root === document ? document.body : root, {
      subtree: true,
      childList: true,
      attributeFilter: ['open'],
    });
  };

  function run(item: Item): void {
    if (!item.left || item.held || item.timer) return;
    item.since = Date.now();
    // A longer time, such as `Infinity`, would end at once.
    item.timer = setTimeout(() => close(item.message.id), Math.min(item.left, 2e9));
  }

  function pause(item: Item): void {
    if (!item.timer) return;
    clearTimeout(item.timer);
    item.timer = undefined;
    item.left = Math.max(1000, item.left - (Date.now() - item.since));
  }

  function build(message: ToastMessage): HTMLElement {
    const label = labels();
    const content = element('div', { class: 'lu-toaster__content' });
    let own: Node | string | undefined;
    try {
      own = config.renderMessage?.(message);
    } catch (error) {
      // The plain message is shown, and the ones after it still come.
      reportError(error);
    }
    if (own !== undefined) content.append(own);
    else {
      if (message.title) content.append(element('strong', {}, message.title));
      content.append(element('span', {}, message.text));
    }
    const dismisser = button('lu-toaster__close', label.close, '×');
    dismisser.addEventListener('click', () => close(message.id));
    const node = element(
      'li',
      { class: 'lu-toaster__message', 'data-kind': message.kind },
      element('span', { class: 'lu-toaster__sign', 'aria-hidden': 'true' }, signs[message.kind]),
      element('span', { class: 'lu-toaster__kind' }, `${label[message.kind]}: `),
      content,
    );
    if (message.count > 1) {
      node.append(element('span', { class: 'lu-toaster__count' }, `×${message.count}`));
    }
    const { action } = message;
    if (action) {
      const act = button('lu-toaster__action', action.label, action.label);
      act.addEventListener('click', () => {
        close(message.id);
        action.run();
      });
      node.append(act);
    }
    node.append(dismisser);
    // The time stops while the pointer or the focus is on the message.
    const hold = (over?: boolean) => {
      const item = items.get(message.id);
      if (item?.node !== node) return;
      item.over = over ?? item.over;
      item.held = item.over || node.contains(focusAt(node));
      if (item.held) pause(item);
      else run(item);
    };
    node.addEventListener('pointerenter', () => hold(true));
    node.addEventListener('pointerleave', () => hold(false));
    node.addEventListener('focusin', (event) => {
      const from = event.relatedTarget as HTMLElement | null;
      if (from && !region.contains(from)) before = (from.shadowRoot && left) || from;
      hold();
    });
    // The focus is between the two elements while it moves.
    node.addEventListener('focusout', () => setTimeout(() => hold()));
    node.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      // A window behind stays open.
      event.preventDefault();
      event.stopPropagation();
      close(message.id);
    });
    return node;
  }

  /** Adds a line to a region that readers follow. Lines do not replace one another. */
  function say(message: ToastMessage, node?: HTMLElement): void {
    const speaker = message.kind === 'error' ? urgent : polite;
    // A moment later, so the region is known to the reader before it changes.
    setTimeout(() => {
      // Once each, so another Toaster does not repeat it. One that cannot be heard is left.
      if (said.has(message) || !region.matches(':popover-open')) return;
      said.add(message);
      // What a template draws is read when the application gave no words.
      const drawn = !message.title && node?.querySelector('.lu-toaster__content')!.textContent;
      const { title, text, action } = message;
      const words = [labels()[message.kind], title, text || drawn, action?.label];
      const line = element('div', {}, words.filter(Boolean).join(': '));
      speaker.append(line);
      setTimeout(() => line.remove(), 1000);
    }, 50);
  }

  const view: View = {
    id: ++made,
    draw(): void {
      // Only the last Toaster of the page shows the messages.
      const active = views[views.length - 1] === view;
      const visible = active ? queue.slice(0, Number(config.limit) || 3) : [];
      region.className = joinClasses('lu-toaster__region', config.rootClass);
      region.setAttribute('aria-label', labels().messages);
      region.setAttribute('data-position', config.position || 'bottom-end');
      // Where a message with the focus was, to give the focus to the one that takes its place.
      let gone = -1;
      for (const [id, item] of items) {
        if (visible.some((message) => message.id === id)) continue;
        if (item.node.contains(focusAt(item.node))) {
          gone = Array.from(list.children).indexOf(item.node);
        }
        clearTimeout(item.timer);
        item.node.remove();
        items.delete(id);
      }
      for (const message of visible) {
        const look = JSON.stringify([config.locale, config.texts, String(config.renderMessage)]);
        const old = items.get(message.id);
        if (old?.message === message && old.look === look) continue;
        // An error, and a message with something to do, stay unless they have their own time.
        const stays = message.kind === 'error' || message.action;
        const left = message.duration ?? (stays ? 0 : Number(config.duration ?? 5000));
        const node = build(message);
        const focused = focusAt(region);
        const inside = old?.node.contains(focused);
        clearTimeout(old?.timer);
        if (old) old.node.replaceWith(node);
        else list.append(node);
        const over = !!old?.over && node.matches(':hover');
        const item = { message, node, look, left, since: 0, held: over, over };
        items.set(message.id, item);
        run(item);
        // The focus stays on the same button of the message drawn again.
        if (inside) {
          const act = focused.matches('.lu-toaster__action') && node.querySelector('button');
          (act || node.querySelector<HTMLElement>('.lu-toaster__close')!).focus();
        }
        say(message, node);
      }
      if (gone >= 0) {
        const next = list.children[Math.min(gone, list.children.length - 1)];
        // Never an action, which a key pressed twice would run.
        (next?.querySelector<HTMLElement>('.lu-toaster__close') || before)?.focus();
      }
      // Errors are said at once, even while they wait their turn.
      for (const message of active ? queue : []) {
        if (message.kind !== 'error' || items.has(message.id)) continue;
        if (message.title || message.text) say(message);
      }
      if (!visible.length) {
        windows.disconnect();
        if (region.matches(':popover-open')) region.hidePopover();
        if (region.parentElement !== container) container.append(region);
        return;
      }
      watch(document);
      place();
    },
    update(next) {
      config = next;
      // All of them, as the earlier ones give up the messages to the last.
      redraw();
    },
    destroy() {
      windows.disconnect();
      document.removeEventListener('focusout', leaving, true);
      items.forEach((item) => clearTimeout(item.timer));
      items.clear();
      region.remove();
    },
  };
  return view;
}

export interface ToasterLink {
  /** A number, as some frameworks wrap the objects they keep. */
  view?: number;
}

// The component reaches its region through these: some targets lose the type of the link.
export function mountToaster(link: ToasterLink, container: HTMLElement): void {
  // The place made without a Toaster gives way to it.
  if (standing) {
    views.splice(views.indexOf(standing), 1)[0].destroy();
    standing = undefined;
  }
  const view = createView(container);
  views.push(view);
  link.view = view.id;
  // Nothing is drawn before its options are given, or the limit and the time would be others.
}

export function updateToaster(link: ToasterLink, config: ToasterProps): void {
  views.find((view) => view.id === link.view)?.update(config);
}

export function unmountToaster(link: ToasterLink): void {
  const at = views.findIndex((view) => view.id === link.view);
  if (at < 0) return;
  views.splice(at, 1)[0].destroy();
  link.view = undefined;
  if (queue.length && !views.length) stand();
  redraw();
}
