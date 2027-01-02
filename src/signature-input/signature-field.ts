// The Signature Input: lines drawn on a canvas, or a typed name, taken to forms by a file input.
import { stillOwed } from '../core/codec';
import { createReport } from '../core/entry';
import { hearReset, isOn } from '../core/field';
import { applyStyle } from '../core/style';
import { element } from '../pickers/dom';
import { signatureTexts } from './texts';
import type {
  SignatureInputChange,
  SignatureInputProps,
  SignatureLine,
  SignaturePoint,
  SignatureValue,
} from './types';

/** What the component hands to the controller. */
export interface SignatureConfig extends SignatureInputProps {
  /** Told the reason, for the forms of Angular. */
  report?: (reason: string) => void;
}

// The space of the lines, which keeps one proportion so that no change of size distorts them.
const WIDTH = 600;
const HEIGHT = 240;
/** Pixels of the image for each unit, to stay sharp when printed. */
const DENSITY = 2;
const PNG = 'data:image/png;base64,';

type Given = SignatureValue | string | null;

const imageOf = (value: unknown): string | undefined =>
  typeof value === 'string' ? value : (value as SignatureValue | null | undefined)?.image;

/** A damaged address has no file, and must not leave an earlier one in the form. */
function fileOf(address: string): File | undefined {
  try {
    const bytes = Uint8Array.from(atob(address.slice(PNG.length)), (letter) =>
      letter.charCodeAt(0),
    );
    return new File([bytes], 'signature.png', { type: 'image/png' });
  } catch {
    return undefined;
  }
}

/** Stands for an address, which may be very long, when only its identity matters. */
function mark(address: string): number {
  let sum = 0;
  for (let at = 0; at < address.length; at++) sum = (sum * 31 + address.charCodeAt(at)) | 0;
  return sum;
}

const attribute = (node: Element, name: string, value?: string) =>
  value ? node.setAttribute(name, value) : node.removeAttribute(name);

export function createSignatureInput(container: HTMLElement) {
  let config: SignatureConfig = {};
  let lines: SignatureLine[] = [];
  // The line being drawn, and the pointer that draws it.
  let stroke: { pointer: number; touch: boolean; line: SignatureLine } | null = null;
  let typed = '';
  let typing = false;
  // A signature the application gave, and the one made here.
  let saved: Given = null;
  let made: SignatureValue | null = null;
  let inside = false;
  // What the application gave last: the address of the image, or an empty text.
  let received: string | undefined;
  // Delivered since the application last gave a value, in order: one of them coming back late is
  // not new. An empty text is a signature taken away.
  let told: number[] = [];
  let toldAt = 0;
  // The value it began with, for the reset of the form.
  let initial: unknown;
  let started = false;
  // What the image was made of, not to make the same one again.
  let composed = '';

  const part = (name: string) => `lu-signature-input__${name}`;
  const canvas = element('canvas', {
    class: part('canvas'),
    role: 'img',
    width: WIDTH * DENSITY,
    height: HEIGHT * DENSITY,
  });
  const picture = element('img', { class: part('saved'), alt: '' });
  // It carries the image into the form, and is where the browser points when it is missing. It is
  // not read out as a button to choose a file: the canvas takes the focus.
  const field = element('input', {
    class: part('field'),
    type: 'file',
    tabindex: -1,
    'aria-hidden': 'true',
  });
  const nameField = element('input', {
    class: part('name'),
    type: 'text',
    autocomplete: 'off',
  });
  const undo = element('button', { type: 'button', class: part('undo') });
  const clear = element('button', { type: 'button', class: part('clear') });
  const toggle = element('button', { type: 'button', class: part('toggle') });
  const actions = element('div', { class: part('actions') }, undo, clear, toggle);
  const status = element('span', { class: part('status'), role: 'status' });
  const sent = element('input', { type: 'hidden' });
  const pad = element('div', { class: part('pad') }, canvas, picture, field);
  container.append(pad, nameField, actions, status, sent);
  container.setAttribute('role', 'group');
  // Unseen, and never in the way of the finger, even without the stylesheet.
  field.style.cssText = 'opacity:0;pointer-events:none';
  const context = canvas.getContext('2d')!;

  const report = createReport<SignatureInputChange>(() => config);
  const texts = () => signatureTexts(config.locale, config.texts);
  const locked = () => isOn(config.disabled) || isOn(config.readOnly);
  const drawable = () => !locked() && !saved && !typing;
  const current = (): Given => saved ?? made;
  const reasonOf = () => (isOn(config.required) && !locked() && !current() ? 'required' : null);
  const change = (): SignatureInputChange => ({ value: current(), reason: reasonOf() });
  const focusTarget = () => (typing ? nameField : canvas);

  /** A dot or a very short line is not a signature. */
  function longEnough(): boolean {
    let length = 0;
    for (const line of lines) {
      // The small movements of a finger that rests do not add up to a line.
      let [fromX, fromY] = line[0];
      for (const [x, y] of line) {
        const step = Math.hypot(x - fromX, y - fromY);
        if (step > 8) {
          length += step;
          [fromX, fromY] = [x, y];
        }
      }
    }
    return lines.length > 0 && length >= (config.minLength ?? 60);
  }

  function draw(paper = true): void {
    context.setTransform(DENSITY, 0, 0, DENSITY, 0, 0);
    context.clearRect(0, 0, WIDTH, HEIGHT);
    // Some browsers darken a page by themselves, its background but not what is on a canvas: dark ink
    // on dark paper. So the paper is on the canvas too, except in the image that is delivered.
    if (paper) {
      context.fillStyle = getComputedStyle(pad).backgroundColor;
      context.fillRect(0, 0, WIDTH, HEIGHT);
    }
    if (saved) return;
    const style = getComputedStyle(canvas);
    context.strokeStyle = context.fillStyle = style.color;
    if (typing) {
      const name = typed.trim();
      const size = (pixels: number) => (context.font = `italic ${pixels}px ${style.fontFamily}`);
      size(72);
      // A long name is written smaller, to fit.
      size(Math.min(72, (72 * (WIDTH - 40)) / context.measureText(name).width));
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(name, WIDTH / 2, HEIGHT / 2);
      return;
    }
    context.lineWidth = parseFloat(style.getPropertyValue('--lu-signature-line-width')) || 3;
    context.lineCap = context.lineJoin = 'round';
    for (const line of stroke ? [...lines, stroke.line] : lines) trace(line);
  }

  /** Paints a line from one of its points on, or whole. */
  function trace(line: SignatureLine, first = 1): void {
    const middle = (at: number): SignaturePoint => [
      (line[at - 1][0] + line[at][0]) / 2,
      (line[at - 1][1] + line[at][1]) / 2,
    ];
    context.beginPath();
    context.moveTo(...(first > 1 ? middle(first - 1) : line[0]));
    for (let at = first; at < line.length; at++) {
      context.quadraticCurveTo(...line[at - 1], ...middle(at));
    }
    const [x, y] = line[line.length - 1];
    // A line with no length would not be painted, and a dot is one.
    context.lineTo(x + 0.01, y);
    context.stroke();
  }

  /** All that changes what is on the canvas or what is delivered of it. */
  function source(): string {
    const style = getComputedStyle(canvas);
    return JSON.stringify([
      typing,
      typed,
      // The width changes when the font of a typed name arrives.
      typing && context.measureText(typed).width,
      lines,
      config.minLength,
      config.lines,
      style.color,
      style.fontFamily,
      style.getPropertyValue('--lu-signature-line-width'),
    ]);
  }

  /** Makes the value of what is on the canvas. */
  function compose(): void {
    composed = source();
    const name = typed.trim();
    made = null;
    if (typing ? !name : !longEnough()) return;
    draw(false);
    const image = canvas.toDataURL();
    draw();
    if (typing) made = { image, method: 'typed', name };
    else {
      made = { image, method: 'drawn' };
      if (isOn(config.lines)) made.lines = structuredClone(lines);
    }
  }

  /** The form sends a new image as a file, and a saved address or a typed name beside it. */
  function send(): void {
    const value = current();
    const image = imageOf(value) || '';
    const file = image.startsWith(PNG) ? fileOf(image) : undefined;
    const transfer = new DataTransfer();
    if (file) transfer.items.add(file);
    field.files = transfer.files;
    field.name = config.name || '';
    const name = (value as SignatureValue | null)?.name;
    const extra = image && !file ? ['saved', image] : file && name ? ['typed', name] : null;
    sent.name = config.name && extra ? `${config.name}-${extra[0]}` : '';
    sent.value = extra ? extra[1] : '';
    sent.disabled = field.disabled;
  }

  function paint(): void {
    const text = texts();
    const value = current();
    const disabled = isOn(config.disabled);
    const readOnly = isOn(config.readOnly);
    const reason = reasonOf();
    const invalid = isOn(config.invalid) ? 'true' : undefined;

    attribute(field, 'id', config.inputId);
    field.disabled = nameField.disabled = disabled;
    nameField.readOnly = readOnly;
    nameField.required = typing && isOn(config.required);
    // The message goes to what the person can act on.
    field.setCustomValidity(reason && !typing ? text.required : '');
    nameField.setCustomValidity(reason && typing ? text.type : '');
    for (const node of [canvas, field, nameField]) attribute(node, 'aria-invalid', invalid);
    for (const node of [container, canvas, field, nameField]) {
      attribute(node, 'aria-describedby', config.describedBy);
    }

    const label = field.labels![0]?.textContent!.trim() || text.signature;
    attribute(field, 'aria-label', field.labels!.length ? undefined : text.signature);
    container.setAttribute('aria-label', label);
    canvas.setAttribute('aria-label', `${label}: ${value ? text.signed : text.empty}`);
    // The page must not scroll under a finger that draws, and may everywhere else.
    canvas.style.touchAction = drawable() && !field.matches(':disabled') ? 'none' : '';
    // A click would focus it also while disabled.
    attribute(canvas, 'tabindex', field.matches(':disabled') ? undefined : '-1');
    // A `fieldset` disables without telling what is in it.
    let box = container.closest('fieldset');
    for (; box; box = box.parentElement!.closest('fieldset')) {
      watch.observe(box, { attributeFilter: ['disabled'] });
    }

    container.toggleAttribute('data-invalid', !!invalid);
    container.toggleAttribute('data-disabled', disabled);

    const address = saved ? imageOf(saved)! : '';
    // Writing the same address would load the image again.
    if (!address) picture.removeAttribute('src');
    else if (picture.getAttribute('src') !== address) picture.src = address;
    picture.hidden = !saved;
    const blank = drawable() && !lines.length && !stroke;
    attribute(pad, 'data-hint', blank ? text.required : undefined);

    nameField.hidden = !typing;
    nameField.setAttribute('aria-label', text.type);
    nameField.placeholder = text.type;
    // Writing the same text would move the cursor.
    if (nameField.value !== typed) nameField.value = typed;

    actions.hidden = readOnly;
    undo.textContent = text.undo;
    undo.hidden = typing;
    undo.disabled = disabled || !lines.length;
    clear.textContent = text.clear;
    clear.disabled = disabled || !(saved || (typing ? typed : lines.length));
    toggle.textContent = typing ? text.draw : text.type;
    toggle.hidden = !isOn(config.allowTyping);
    toggle.disabled = disabled || !!saved;

    send();
    config.report?.(reason || '');
  }

  /** Takes a value of the application, or of the form. */
  function set(value: unknown): void {
    const image = imageOf(value);
    report.forget();
    told.length = 0;
    saved = image ? (value as Given) : null;
    lines = [];
    stroke = null;
    made = null;
    typed = '';
    if (saved) typing = false;
  }

  /** A change made by the person. */
  function edit(run: () => unknown): void {
    const before = imageOf(current());
    run();
    draw();
    compose();
    paint();
    const after = imageOf(current());
    if (after === before) return;
    told = stillOwed(told, toldAt);
    toldAt = Date.now();
    told.push(mark(after || ''));
    report.change(change());
  }

  /** A change made with a button, after which the focus stays in the component. */
  function press(node: HTMLButtonElement, run: () => void): void {
    // The hand that signs may touch a button.
    if (stroke) return;
    edit(run);
    // What is left is announced.
    status.textContent = canvas.getAttribute('aria-label');
    // A button that becomes disabled loses the focus, and some browsers never give it one.
    if (!inside || node.disabled) focusTarget().focus();
  }

  const watch = new MutationObserver(() => paint());
  const removed = new AbortController();
  removed.signal.addEventListener('abort', () => watch.disconnect());
  function on<Name extends keyof HTMLElementEventMap>(
    target: EventTarget,
    type: Name,
    run: (event: HTMLElementEventMap[Name]) => void,
  ): void {
    target.addEventListener(type, run as EventListener, { signal: removed.signal });
  }

  function pointOf(event: PointerEvent): SignaturePoint {
    // The canvas keeps its proportion in any box, with space left at the sides. The places are
    // those of the canvas itself, also when something around it is rotated.
    const { clientWidth, clientHeight } = canvas;
    const scale = Math.min(clientWidth / WIDTH, clientHeight / HEIGHT);
    const place = (position: number, space: number, units: number) => {
      const at = (position - (space - units * scale) / 2) / scale;
      return Math.round(Math.max(0, Math.min(units, at)));
    };
    return [place(event.offsetX, clientWidth, WIDTH), place(event.offsetY, clientHeight, HEIGHT)];
  }

  on(canvas, 'pointerdown', (event) => {
    // A disabled `fieldset` disables the field, but a canvas knows nothing of it.
    if (event.button !== 0 || !drawable() || field.matches(':disabled')) return;
    // Another finger or the palm does not disturb the line. A pen takes the place of a touch,
    // which may be the palm that rested first.
    if (stroke && !(stroke.touch && event.pointerType === 'pen')) return;
    event.preventDefault();
    // So that leaving the component is noticed.
    canvas.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    const touch = event.pointerType === 'touch';
    stroke = { pointer: event.pointerId, touch, line: [pointOf(event)] };
    canvas.setPointerCapture(event.pointerId);
    pad.removeAttribute('data-hint');
    draw();
  });
  on(canvas, 'pointermove', (event) => {
    // A hidden area has no places to take points from.
    if (stroke?.pointer !== event.pointerId || !canvas.clientWidth) return;
    stroke.line.push(pointOf(event));
    // Only the end of the line, as painting all of them again is slow.
    trace(stroke.line, stroke.line.length - 1);
  });
  const finish = (event: PointerEvent) => {
    if (stroke?.pointer !== event.pointerId) return;
    const { line } = stroke;
    stroke = null;
    // The system may take the pointer, as for a palm: what it drew is not kept.
    edit(() => event.type === 'pointercancel' || lines.push(line));
  };
  // A finger held still would open the menu of the system, which takes the pointer and the line.
  on(canvas, 'contextmenu', (event) => stroke && event.preventDefault());
  // On the window too: a release is heard even if the browser let go of the pointer silently.
  on(window, 'pointerup', finish);
  on(window, 'pointercancel', finish);
  on(canvas, 'lostpointercapture', finish);
  // The browser may throw away what is on a canvas, and give it back empty.
  on(canvas, 'contextrestored', () => draw());

  on(undo, 'click', () => press(undo, () => lines.pop()));
  on(clear, 'click', () =>
    press(clear, () => {
      if (typing) typed = '';
      else lines = [];
      stroke = null;
      saved = null;
    }),
  );
  on(toggle, 'click', () => {
    if (stroke) return;
    edit(() => (typing = !typing));
    focusTarget().focus();
  });
  // Clicking a button does not take the focus from where it is in the component.
  on(actions, 'mousedown', (event) => event.preventDefault());
  on(nameField, 'input', () => edit(() => (typed = nameField.value)));
  on(nameField, 'keydown', (event) => {
    if (event.key === 'Enter') report.commit();
  });
  // A click on the label must not open the chooser of files.
  on(field, 'click', (event) => {
    event.preventDefault();
    // Later: WebKit gives the focus to the field after this.
    setTimeout(() => focusTarget().focus());
  });
  on(picture, 'error', (event) => config.onError?.(event));
  on(container, 'focusin', (event) => {
    if (inside) return;
    inside = true;
    config.onFocus?.(event);
  });
  on(container, 'focusout', (event) => {
    if (!inside || container.contains(event.relatedTarget as Node)) return;
    inside = false;
    report.commit();
    config.onBlur?.(event);
  });
  const deaf = hearReset(container, (event) => {
    if (event.target !== field.form) return;
    // The browser resets its own fields after this event, unless the application prevents it.
    setTimeout(() => {
      if (event.defaultPrevented || removed.signal.aborted) return;
      typing = false;
      set(initial);
      draw();
      paint();
      report.change(change());
      report.commit();
    });
  });
  removed.signal.addEventListener('abort', deaf);

  return {
    write(value: unknown): void {
      received = imageOf(value) || '';
      // A reset of the form writes its default before the field resets itself.
      initial = value;
      // The image on screen written back keeps its lines.
      if (!received || received !== imageOf(current())) set(value);
      draw();
      paint();
    },
    update(next: SignatureConfig): void {
      config = next;
      if (!isOn(next.allowTyping)) typing = false;
      if (!started) initial = next.value;
      started = true;
      const given = next.value === undefined ? undefined : imageOf(next.value) || '';
      if (given !== received) {
        received = given;
        // Giving back what was received changes nothing, not even a line too short to count. From
        // outside the component, an empty value is the application clearing, not a late echo.
        const root = container.getRootNode() as Document;
        told = stillOwed(told, toldAt);
        const at = told.indexOf(mark(given || ''));
        const echo =
          given !== undefined && at >= 0 && (!!given || container.contains(root.activeElement));
        // The older ones will not come anymore.
        if (echo) told.splice(0, at + 1);
        const news = !echo && given !== (imageOf(current()) || '');
        if (given !== undefined && news) set(next.value);
      }
      if (!drawable()) stroke = null;
      applyStyle(container, next.rootStyle);
      draw();
      // The options may change what is a signature, and what is delivered of it.
      // A canvas that lost its content would give an empty image as the signature.
      if (!saved && !stroke && !context.isContextLost?.() && source() !== composed) compose();
      paint();
    },
    destroy(): void {
      removed.abort();
      [pad, nameField, actions, status, sent].forEach((node) => node.remove());
    },
  };
}

export interface SignatureInputLink {
  controller?: ReturnType<typeof createSignatureInput>;
}

// The component reaches its controller through these: some targets lose the type of the link.
export function mountSignatureInput(link: SignatureInputLink, container: HTMLElement): void {
  link.controller = createSignatureInput(container);
}

export function updateSignatureInput(link: SignatureInputLink, config: SignatureConfig): void {
  link.controller?.update(config);
}

export function unmountSignatureInput(link: SignatureInputLink): void {
  link.controller?.destroy();
  link.controller = undefined;
}
