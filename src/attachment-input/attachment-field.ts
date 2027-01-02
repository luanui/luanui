// The Attachment Input: a list of files around the native file input, their checks and uploads.
import { hearReset, isOn } from '../core/field';
import { applyStyle } from '../core/style';
import { button, element } from '../pickers/dom';
import { attachmentTexts } from './texts';
import type {
  Attachment,
  AttachmentChange,
  AttachmentInputProps,
  AttachmentReason,
  RefusalReason,
  SavedFile,
} from './types';

/** What the component hands to the controller. */
export interface AttachmentConfig extends AttachmentInputProps {
  /** Told the reason, for the forms of Angular. */
  report?: (reason: string) => void;
}

/** Whether a file is of one of the types of `accept`. */
export function isAccepted(file: { name: string; type: string }, accept?: string): boolean {
  const wanted = (accept || '')
    .toLowerCase()
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  return (
    !wanted.length ||
    wanted.some((item) =>
      item.startsWith('.')
        ? name.endsWith(item)
        : item.endsWith('/*')
          ? type.startsWith(item.slice(0, -1))
          : type === item,
    )
  );
}

export function sizeText(bytes: number, locale?: string): string {
  const units = ['byte', 'kilobyte', 'megabyte', 'gigabyte'];
  const at = Math.min(units.length - 1, Math.floor(Math.log2(bytes || 1) / 10));
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: units[at],
    maximumFractionDigits: 1,
  }).format(bytes / 1024 ** at);
}

/** Addresses of the application that are safe to follow. */
const safe = (url?: string) => !!url && /^(https?:|blob:|\/|\.|[^:/?#]*([/?#]|$))/i.test(url);

/** A file that an input made and gave, or a copy of it, and not a record of the application. */
const ours = (item: Attachment) => item.file instanceof File || item.saved?.id === item.id;

// Unique in the page, as the files of one input may be given to another.
let count = 0;

export function createAttachmentInput(container: HTMLElement, field: HTMLInputElement) {
  let config: AttachmentConfig = {};
  let files: Attachment[] = [];
  // What the application gave last, and what was last delivered to it.
  let received: string | undefined;
  let delivered: Attachment[] | null | undefined;
  let started = false;
  let initial: AttachmentConfig['value'];
  // As a text, which is what an attribute of HTML gives.
  let resetKey = '';
  // An emptying that the application is still to be told of.
  let untold = false;
  // What a form of Angular has just written, which a key given in the same turn does not empty.
  let formed: AttachmentConfig['value'];
  // The lists delivered since `resetKey` last changed, and before it did.
  let told = new Set<string>();
  let stale = new Set<string>();
  let inside = false;
  // Of each file: its preview, what stops its upload, its row, the file as chosen and a pending question.
  const previews = new Map<Attachment, string>();
  const uploads = new Map<Attachment, AbortController>();
  const rows = new Map<
    Attachment,
    { node: HTMLElement; key: string; render: AttachmentConfig['renderItem'] }
  >();
  const originals = new WeakMap<Attachment, File>();
  const asking = new Map<Attachment, Promise<boolean>>();
  let photo: AttachmentConfig['photo'];
  let labelled = '';
  let detach: (() => void) | undefined;

  const invite = element('span', { class: 'lu-attachment-input__invite' });
  const zone = element('div', { class: 'lu-attachment-input__zone' }, invite);
  const list = element('ul', { class: 'lu-attachment-input__list' });
  const custom = element('div', { class: 'lu-attachment-input__custom' });
  const refused = element('div', { class: 'lu-attachment-input__refused', role: 'alert' });
  const status = element('div', { class: 'lu-attachment-input__status', role: 'status' });
  // What the form sends besides the files of the native input.
  const sent = element('span');
  container.append(zone, list, custom, refused, status, sent);
  zone.append(field);
  container.setAttribute('data-lu-root', '');

  const texts = () => attachmentTexts(config.locale, config.texts);
  // A disabled `fieldset` disables the field, but not what is dropped or pasted around it.
  const locked = () => isOn(config.readOnly) || field.matches(':disabled');
  const invitation = () => texts()[isOn(config.multiple) ? 'chooseMany' : 'choose'];
  const announce = (text: string) => (status.textContent = text);

  function reasonOf(): AttachmentReason | '' {
    if (files.some((file) => file.status === 'waiting' || file.status === 'sending')) {
      return 'sending';
    }
    if (files.some((file) => file.status === 'failed')) return 'failed';
    const ready = files.some((file) => file.status === 'ready');
    return isOn(config.required) && !ready ? 'required' : '';
  }

  const kept = () => files.filter((file) => file.status !== 'canceled');

  /** What tells one list of the application from another, even when written anew each time. */
  const keyOf = (value: AttachmentConfig['value']) =>
    value && JSON.stringify(value, ['id', 'name', 'size', 'type', 'url', 'removable']);

  function change(): AttachmentChange {
    const reason = reasonOf();
    return { value: reason ? null : kept(), files: [...files], reason: reason || null };
  }

  const ids = (list?: readonly { id: string | number }[] | null) =>
    list && String(list.map((file) => file.id));

  function emit(): void {
    paint();
    const next = change();
    delivered = next.value;
    if (next.value) told.add(ids(next.value)!);
    config.onValueChange?.(next);
    config.onChange?.(next);
  }

  /** The form sends the new files by the native input, or what the uploads returned. */
  function send(): void {
    const upload = !!config.upload;
    const name = config.name || '';
    const transfer = new DataTransfer();
    // One still being looked at is not yet the file that was accepted.
    if (!upload) {
      files.forEach(
        (file) => file.status === 'ready' && file.file && transfer.items.add(file.file),
      );
    }
    field.files = transfer.files;
    field.name = upload ? '' : name;
    const values = files
      .filter((file) => file.status === 'ready' && (upload || file.saved))
      .map((file) => {
        const result = file.result as { id?: unknown } | undefined;
        return file.saved ? file.saved.id : (result?.id ?? result);
      })
      .filter((value) => typeof value === 'string' || typeof value === 'number');
    sent.replaceChildren(
      ...values.map((value) =>
        element('input', {
          type: 'hidden',
          name: upload || !name ? name : `${name}-saved`,
          value: String(value),
          ...(isOn(config.disabled) && { disabled: '' }),
        }),
      ),
    );
  }

  /** The preview of an image, which is never run as a page. */
  function previewOf(file: Attachment): string {
    if (!file.type.startsWith('image/')) return '';
    if (!file.file) return safe(file.saved!.url) ? file.saved!.url! : '';
    let url = previews.get(file);
    if (!url) previews.set(file, (url = URL.createObjectURL(file.file)));
    return url;
  }

  function release(file: Attachment): void {
    const url = previews.get(file);
    if (url) URL.revokeObjectURL(url);
    previews.delete(file);
    uploads.get(file)?.abort();
    uploads.delete(file);
    rows.delete(file);
  }

  function action(name: string, label: string, file: Attachment, run: () => void) {
    const node = button(`lu-attachment-input__${name}`, `${label}: ${file.name}`, label);
    node.disabled = isOn(config.disabled);
    node.addEventListener('click', run);
    return node;
  }

  /** The content the application draws for a file. */
  const drawn = (file: Attachment) =>
    element(
      'div',
      { class: 'lu-attachment-input__content' },
      config.renderItem!(file, { status: file.status }),
    );

  function row(file: Attachment): HTMLElement {
    const text = texts();
    const extension = file.name.includes('.') ? file.name.split('.').pop()! : '?';
    const url = previewOf(file);
    const face = url
      ? element('img', { class: 'lu-attachment-input__preview', src: url, alt: '' })
      : element(
          'span',
          { class: 'lu-attachment-input__kind', 'aria-hidden': 'true' },
          extension.slice(0, 4),
        );
    const name = element('span', { class: 'lu-attachment-input__name' }, file.name);
    // The other states have a text of the same name.
    const states = { ...text, waiting: text.sending, ready: file.reduced ? text.reduced : '' };
    const facts = [
      file.size === undefined ? '' : sizeText(file.size, config.locale),
      states[file.status],
    ];
    const details = element(
      'span',
      { class: 'lu-attachment-input__details' },
      facts.filter(Boolean).join(' · '),
    );
    const content = config.renderItem
      ? drawn(file)
      : element('div', { class: 'lu-attachment-input__content' }, face, name, details);
    const node = element(
      'li',
      { class: 'lu-attachment-input__item', 'data-status': file.status },
      content,
    );
    const sending = file.status === 'sending';
    if (sending) {
      node.append(element('progress', { max: 1, value: file.progress, 'aria-label': file.name }));
    }
    const address = file.saved?.url;
    if (address && safe(address)) {
      const link = element(
        'a',
        {
          class: 'lu-attachment-input__open',
          href: address,
          target: '_blank',
          rel: 'noopener',
          'aria-label': `${text.open}: ${file.name}`,
        },
        text.open,
      );
      node.append(link);
    }
    if (sending) node.append(action('cancel', text.cancel, file, () => cancel(file)));
    if (file.status === 'failed' || file.status === 'canceled') {
      node.append(action('retry', text.retry, file, () => retry(file)));
    }
    if (!isOn(config.readOnly) && file.saved?.removable !== false) {
      node.append(action('remove', text.remove, file, () => remove(file)));
    }
    return node;
  }

  function draw(): void {
    const text = texts();
    list.setAttribute('aria-label', text.list);
    if (config.renderList) {
      list.replaceChildren();
      rows.clear();
      const content = config.renderList({ files: [...files], remove, retry, cancel });
      // The same node stays where it is, or it would lose the focus.
      if (content === custom.firstChild) return;
      const old = Array.from(custom.childNodes);
      const controls = () => Array.from(custom.querySelectorAll<HTMLElement>('button, a, input'));
      const before = controls();
      const at = before.indexOf((custom.getRootNode() as Document).activeElement as HTMLElement);
      custom.append(content);
      // New content gives the focus to what took its place, before the old one leaves.
      if (at >= 0) controls()[before.length + at]?.focus();
      old.forEach((node) => node.remove());
      return;
    }
    custom.replaceChildren();
    let held: HTMLElement | undefined;
    let was = '';
    const nodes: Element[] = files.map((file) => {
      const key = JSON.stringify([
        file.status,
        file.name,
        file.size,
        file.saved,
        config.locale,
        config.texts,
        isOn(config.disabled),
        isOn(config.readOnly),
        !config.renderItem,
      ]);
      const render = config.renderItem;
      let made = rows.get(file);
      if (made?.key !== key) {
        const focused = made?.node.querySelector(':focus');
        rows.set(file, (made = { node: row(file), key, render }));
        if (focused) {
          held = made.node;
          was = focused.className;
        }
      } else {
        const bar = made.node.querySelector('progress');
        if (bar) bar.value = file.progress;
        // A function written anew at each drawing gives the same content, which then stays.
        if (made.render !== render) {
          made.render = render;
          const content = drawn(file);
          const old = made.node.firstElementChild!;
          if (!old.isEqualNode(content)) old.replaceWith(content);
        }
      }
      return made!.node;
    });
    // Only what changed place is moved, passing over the rows about to leave, so the focus stays
    // where it is.
    let next = list.firstElementChild;
    for (const node of nodes) {
      while (next && !nodes.includes(next)) next = next.nextElementSibling;
      if (node === next) next = next.nextElementSibling;
      else list.insertBefore(node, next);
    }
    // A row drawn again keeps the focus, given before the old one leaves.
    const again = held?.getElementsByClassName(was)[0] || held?.querySelector('button, a');
    (again as HTMLElement | null | undefined)?.focus();
    for (const old of Array.from(list.children)) if (!nodes.includes(old)) old.remove();
  }

  function paint(): void {
    const text = texts();
    invite.textContent = invitation();
    zone.hidden = isOn(config.readOnly);
    const reason = reasonOf();
    const messages = { required: text.required, sending: text.busy, failed: text.unsent };
    // As the native ones, a read-only input is not validated.
    field.setCustomValidity(reason && !isOn(config.readOnly) ? messages[reason] : '');
    // A missing file is only marked when the application or the form says so.
    const wrong = isOn(config.invalid) || reason === 'failed';
    if (wrong) field.setAttribute('aria-invalid', 'true');
    else field.removeAttribute('aria-invalid');
    container.toggleAttribute('data-invalid', wrong);
    container.toggleAttribute('data-disabled', isOn(config.disabled));
    draw();
    send();
    config.report?.(reason);
  }

  function refuse(name: string, reason: RefusalReason, file?: File, message?: string): void {
    const text = message || texts()[reason];
    refused.append(element('div', {}, `${name}: ${text}`));
    config.onRefuse?.({ name, file, reason, message: text });
  }

  function upload(file: Attachment): void {
    if (!config.upload || !file.file) {
      file.status = 'ready';
      return emit();
    }
    const stop = new AbortController();
    uploads.set(file, stop);
    file.status = 'sending';
    file.progress = 0;
    paint();
    const finish = (done: boolean, result: unknown) => {
      if (stop.signal.aborted) return;
      uploads.delete(file);
      file.status = done ? 'ready' : 'failed';
      file.result = done ? result : undefined;
      if (!done) config.onError?.(result);
      announce(`${file.name}: ${done ? texts().added : texts().failed}`);
      emit();
    };
    const fail = (error: unknown) => finish(false, error);
    try {
      config
        .upload(file.file, {
          signal: stop.signal,
          progress(fraction) {
            if (stop.signal.aborted) return;
            file.progress = Math.max(0, Math.min(1, fraction)) || 0;
            draw();
          },
        })
        .then((result) => finish(true, result), fail);
    } catch (error) {
      fail(error);
    }
  }

  // A list of the application may call these late, with a file that has moved on.
  function cancel(file: Attachment): void {
    if (file.status !== 'sending') return;
    uploads.get(file)?.abort();
    uploads.delete(file);
    file.status = 'canceled';
    emit();
  }

  function retry(file: Attachment): void {
    if (!/failed|canceled/.test(file.status) || !files.includes(file)) return;
    // Others may have taken the room a canceled file left.
    const broken = file.status === 'canceled' && ruleBroken(originals.get(file)!, file.size);
    if (broken) return refuse(file.name, broken, file.file);
    upload(file);
    emit();
  }

  function drop(file: Attachment): void {
    release(file);
    files = files.filter((other) => other !== file);
  }

  async function ask(file: Attachment): Promise<boolean> {
    try {
      return (await config.beforeRemove?.(file)) !== false;
    } catch (error) {
      config.onError?.(error);
      return false;
    }
  }

  /** Asks the application, which may refuse the removal, once at a time for each file. */
  function allowed(file: Attachment): Promise<boolean> {
    let answer = asking.get(file);
    if (!answer) asking.set(file, (answer = ask(file).finally(() => asking.delete(file))));
    return answer;
  }

  function remove(file: Attachment): void {
    const at = files.indexOf(file);
    allowed(file).then((yes) => {
      if (!yes || !files.includes(file)) return;
      drop(file);
      refused.replaceChildren();
      announce(`${file.name}: ${texts().removed}`);
      // Chromium reports leaving the component when the focused button is taken away.
      if (list.matches(':focus-within') || custom.matches(':focus-within')) field.focus();
      emit();
      // Also after a pointer, as some browsers never focus what is clicked. Not when the person
      // went to a field while the application was answering.
      const next = list.children[Math.min(at, list.children.length - 1)];
      // In a shadow root, the document only knows of its host.
      const active = (field.getRootNode() as Document).activeElement || document.activeElement;
      if (active === field || !active?.matches('input, textarea, select')) {
        (next?.querySelector<HTMLElement>('button, a') || field).focus();
      }
    });
  }

  /** Whether a file of the list is the one given, compared as both were chosen. */
  const alike = (entry: Attachment, other: File) => {
    const one = originals.get(entry) || entry.file;
    if (!one) return false;
    return config.same
      ? config.same(one, other)
      : one.name === other.name &&
          one.size === other.size &&
          one.lastModified === other.lastModified;
  };

  /** The files that stay beside a new one: without `multiple`, it replaces them. */
  const beside = (self?: Attachment) =>
    isOn(config.multiple) ? kept().filter((other) => other !== self) : [];

  /** A size limit that what would be delivered breaks. */
  function tooLarge(size: number, self?: Attachment): RefusalReason | undefined {
    if (config.maxSize && size > config.maxSize) return 'size';
    const total = beside(self).reduce((sum, other) => sum + (other.size || 0), size);
    if (config.maxTotalSize && total > config.maxTotalSize) return 'total';
    return undefined;
  }

  /** Why a file cannot be taken, before looking at its content. `size` is what would be delivered. */
  function ruleBroken(file: File, size?: number): RefusalReason | undefined {
    if (!file.size) return 'empty';
    if (!isAccepted(file, config.accept)) return 'type';
    const large = size && tooLarge(size);
    if (large === 'size') return large;
    const others = beside();
    if (!isOn(config.allowRepeated) && others.some((other) => alike(other, file)))
      return 'repeated';
    if (large) return large;
    if (config.maxFiles && others.length >= config.maxFiles) return 'count';
    return undefined;
  }

  /** Looks at one file and, when it passes, sends it. */
  async function admit(entry: Attachment, given: File): Promise<void> {
    let file = given;
    try {
      if (config.photo) {
        const prepared = await config.photo.prepare(given);
        file = prepared.file;
        entry.reduced = prepared.reduced;
      }
    } catch (error) {
      config.onError?.(error);
      return turnAway(entry, 'photo', given);
    }
    // Preparing may have changed the size, in either direction.
    const large = tooLarge(file.size, entry);
    if (large) return turnAway(entry, large, given);
    entry.size = file.size;
    try {
      const answer = await config.check?.(file);
      if (answer === false || typeof answer === 'string') {
        return turnAway(entry, 'content', given, answer || undefined);
      }
    } catch (error) {
      config.onError?.(error);
      return turnAway(entry, 'content', given);
    }
    // One file replaces the other, as in the native input, but only once it is accepted.
    const replaced = isOn(config.multiple) ? [] : files.filter((other) => other !== entry);
    if (replaced.some((old) => old.saved?.removable === false)) {
      return turnAway(entry, 'count', given);
    }
    for (const old of replaced) {
      if (!files.includes(entry)) return;
      if (!(await allowed(old))) return turnAway(entry, 'count', given);
      // What the application let go is gone, even if the new file was given up meanwhile.
      if (files.includes(old)) {
        drop(old);
        emit();
      }
    }
    if (!files.includes(entry)) return;
    entry.file = file;
    entry.name = file.name;
    entry.type = file.type;
    if (entry.reduced) announce(`${file.name}: ${texts().reduced}`);
    upload(entry);
  }

  function turnAway(entry: Attachment, reason: RefusalReason, file: File, message?: string): void {
    if (!files.includes(entry)) return;
    drop(entry);
    refuse(file.name, reason, file, message);
    emit();
  }

  function take(given: File[]): void {
    if (locked() || !given.length) return paint();
    refused.replaceChildren();
    let chosen = given;
    if (!isOn(config.multiple)) {
      chosen = given.slice(0, 1);
      given.slice(1).forEach((file) => refuse(file.name, 'count', file));
    }
    const added: [Attachment, File][] = [];
    for (const file of chosen) {
      // With `photo`, what is delivered is only known after the file is prepared.
      const size = config.photo ? undefined : file.size;
      const broken = ruleBroken(file, size);
      if (broken) {
        refuse(file.name, broken, file);
        continue;
      }
      // Without `multiple`, one still being looked at gives way to the new one.
      if (!isOn(config.multiple)) files.filter((other) => other.status === 'waiting').forEach(drop);
      const entry: Attachment = {
        id: `new-${++count}`,
        name: file.name,
        size,
        type: file.type,
        status: 'waiting',
        progress: 0,
        file,
      };
      originals.set(entry, file);
      files.push(entry);
      added.push([entry, file]);
    }
    // All at once, or only the last would be heard.
    announce(added.map(([, file]) => `${file.name}: ${texts().added}`).join('. '));
    emit();
    added.forEach(([entry, file]) => admit(entry, file));
  }

  /** A value of the application: the files it has. */
  function set(value: AttachmentConfig['value']): void {
    const given = value || [];
    // What was delivered may come back as copies, such as the state objects of Vue and Svelte.
    // A record of the application, whatever its fields, is not taken for one.
    // The application giving back what it received changes nothing. A `null` that is not such an
    // echo empties everything, also what was canceled.
    const echoed = given.map((item) => ours(item as Attachment) && item.id);
    if (value !== null && String(echoed) === String(kept().map((file) => file.id))) return;
    const before = files;
    files = given.map((item) => {
      const mine = ours(item as Attachment);
      const known = before.find((file) => (mine || file.saved) && file.id === item.id);
      if (mine) return known || (item as Attachment);
      const saved = item as SavedFile;
      const { id, name, size, type = '' } = saved;
      // Its description may have changed, such as the address or whether it can be removed.
      return Object.assign(known || ({ status: 'ready', progress: 1 } as Attachment), {
        id,
        name,
        size,
        type,
        saved,
      });
    });
    // An empty value clears everything. Otherwise what was not yet sent is not lost.
    for (const file of before) {
      if (files.includes(file)) continue;
      if (file.status !== 'ready' && given.length) files.push(file);
      else release(file);
    }
  }

  const removed = new AbortController();
  const listening = { signal: removed.signal };
  const on = (target: EventTarget, type: string, run: (event: Event) => void) =>
    target.addEventListener(type, run, listening);

  on(field, 'change', () => take(Array.from(field.files!)));
  // Its label would still open the chooser of a read-only input.
  on(field, 'click', (event) => locked() && event.preventDefault());
  on(container, 'paste', (event) => {
    const data = (event as ClipboardEvent).clipboardData;
    const pasted = Array.from(data?.files || []);
    // Text pasted into a field that the application draws stays a paste of text.
    const typing = (event.target as Element).closest(
      'textarea, input:not([type=file]), [contenteditable]',
    );
    if (!pasted.length || (typing && data!.types.includes('text/plain'))) return;
    event.preventDefault();
    take(pasted);
  });
  for (const type of ['dragover', 'dragenter']) {
    on(container, type, (event) => {
      // A dragged text or link is not offered a place.
      if (locked() || !(event as DragEvent).dataTransfer?.types.includes('Files')) return;
      event.preventDefault();
      container.setAttribute('data-dragging', '');
    });
  }
  on(container, 'dragleave', (event) => {
    if (!container.contains((event as DragEvent).relatedTarget as Node)) {
      container.removeAttribute('data-dragging');
    }
  });
  on(container, 'drop', (event) => {
    event.preventDefault();
    container.removeAttribute('data-dragging');
    if (locked()) return;
    const data = (event as DragEvent).dataTransfer!;
    const folders = new Set(
      Array.from(data.items)
        .map((item) => item.webkitGetAsEntry?.())
        .filter((entry) => entry?.isDirectory)
        .map((entry) => entry!.name),
    );
    const dropped = Array.from(data.files);
    refused.replaceChildren();
    take(dropped.filter((file) => !folders.has(file.name)));
    folders.forEach((name) => refuse(name, 'folder'));
  });
  on(container, 'focusin', (event) => {
    if (inside) return;
    inside = true;
    config.onFocus?.(event as FocusEvent);
  });
  on(container, 'focusout', (event) => {
    if (!inside || container.contains((event as FocusEvent).relatedTarget as Node)) return;
    inside = false;
    config.onBlur?.(event as FocusEvent);
  });
  const deaf = hearReset(container, (event) => {
    if (event.target !== field.form) return;
    setTimeout(() => {
      if (event.defaultPrevented || !container.isConnected) return;
      [...files].forEach(drop);
      set(initial);
      refused.replaceChildren();
      emit();
    });
  });
  removed.signal.addEventListener('abort', deaf);

  return {
    write(value: AttachmentConfig['value']): void {
      received = keyOf(value) ?? 'null';
      // A reset of the form writes its default before the input resets itself.
      initial = formed = value;
      // Forgotten once the framework has given the options of this turn.
      setTimeout(() => setTimeout(() => (formed = undefined)));
      set(value);
      paint();
    },
    update(next: AttachmentConfig): void {
      config = next;
      field.multiple = isOn(next.multiple);
      field.accept = next.accept || '';
      // Not when read-only: a disabled input would not send the files already chosen.
      field.disabled = isOn(next.disabled);
      if (next.describedBy) field.setAttribute('aria-describedby', next.describedBy);
      else field.removeAttribute('aria-describedby');
      // Not `required`: the input is empty with saved or already sent files.
      field.setAttribute('aria-required', String(isOn(next.required)));
      applyStyle(container, next.rootStyle);
      const label = invitation();
      // Added again in another language, for the text of its button.
      if (next.photo !== photo || label !== labelled) {
        detach?.();
        photo = next.photo;
        labelled = label;
        detach = photo?.attach({ container, field, zone, label, take });
      }
      if (!started) {
        initial = next.value;
        resetKey = String(next.resetKey ?? '');
      }
      started = true;
      // Another key empties the input, also of what was canceled or is on its way.
      const key = String(next.resetKey ?? '');
      const emptied = key !== resetKey;
      const had = emptied && ids(change().value);
      if (emptied) {
        resetKey = key;
        stale = told;
        told = new Set();
        [...files].forEach(drop);
        refused.replaceChildren();
      }
      const incoming = next.value === undefined ? undefined : (keyOf(next.value) ?? 'null');
      // The application giving back what it received changes nothing.
      // Nor does a list from before the key changed, written back late, bring its files again.
      const list = next.value as Attachment[] | null | undefined;
      const late = !!list?.length && list.every(ours) && stale.has(ids(list)!);
      const news = incoming !== undefined && incoming !== received && next.value !== delivered;
      const given = news && !late;
      if (given) set(next.value);
      else if (emptied && formed !== undefined) set(formed);
      received = incoming;
      paint();
      // Told as any change, unless the application gives the new list itself: also right after the
      // key, as the Web Component receives one property at a time.
      if (given) untold = false;
      else if (emptied && formed === undefined && had !== ids(change().value)) {
        untold = true;
        // After the framework has finished giving the options.
        queueMicrotask(() => untold && !removed.signal.aborted && emit());
      }
    },
    destroy(): void {
      removed.abort();
      detach?.();
      files.forEach(release);
      files = [];
      [zone, list, custom, refused, status, sent].forEach((node) => node.remove());
    },
  };
}

export interface AttachmentInputLink {
  controller?: ReturnType<typeof createAttachmentInput>;
}

// The component reaches its controller through these: some targets lose the type of the link.
export function mountAttachmentInput(
  link: AttachmentInputLink,
  container: HTMLElement,
  field: HTMLInputElement,
): void {
  link.controller = createAttachmentInput(container, field);
}

export function updateAttachmentInput(link: AttachmentInputLink, config: AttachmentConfig): void {
  link.controller?.update(config);
}

export function unmountAttachmentInput(link: AttachmentInputLink): void {
  link.controller?.destroy();
  link.controller = undefined;
}
