// The Signature Input, drawn on by pointers and handled as a person would.
import axe from 'axe-core';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { frameworks } from '../hosts/every';
import type { Options } from '../hosts/host';
import {
  mountSignatureInput,
  unmountSignatureInput,
  updateSignatureInput,
  type SignatureConfig,
  type SignatureInputLink,
} from '../../src/signature-input/signature-field';
import type { SignaturePoint, SignatureValue } from '../../src/signature-input/types';
import '../../src/styles/theme.css';
import '../../src/styles/signature-input.css';

const links: SignatureInputLink[] = [];

afterEach(() => {
  links.splice(0).forEach(unmountSignatureInput);
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

async function settle() {
  for (let round = 0; round < 2; round++) {
    await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
  }
}

function open(options: SignatureConfig = {}) {
  const form = document.createElement('form');
  form.addEventListener('submit', (event) => event.preventDefault());
  const root = document.createElement('div');
  root.className = 'lu-signature-input';
  form.append(root);
  document.body.append(form);
  const link: SignatureInputLink = {};
  links.push(link);
  mountSignatureInput(link, root);
  const events = {
    onValueChange: vi.fn(),
    onChange: vi.fn(),
    onFocus: vi.fn(),
    onBlur: vi.fn(),
    onError: vi.fn(),
    report: vi.fn(),
  };
  let config: SignatureConfig = {
    locale: 'en-US',
    name: 'sign',
    rootStyle: 'width: 300px',
    ...events,
    ...options,
  };
  updateSignatureInput(link, config);
  const find = <Type extends Element = HTMLElement>(name: string) =>
    root.querySelector(`.lu-signature-input__${name}`) as unknown as Type;
  return {
    form,
    root,
    link,
    events,
    canvas: find<HTMLCanvasElement>('canvas'),
    field: find<HTMLInputElement>('field'),
    name: find<HTMLInputElement>('name'),
    saved: find<HTMLImageElement>('saved'),
    /** The invitation on the empty area. */
    hint: () => find('pad').getAttribute('data-hint'),
    status: find('status'),
    actions: find('actions'),
    undo: find<HTMLButtonElement>('undo'),
    clear: find<HTMLButtonElement>('clear'),
    toggle: find<HTMLButtonElement>('toggle'),
    set(next: SignatureConfig) {
      config = { ...config, ...next };
      updateSignatureInput(link, config);
    },
    last: () => events.onValueChange.mock.lastCall?.[0],
    /** What the form would send. */
    sent: (name = 'sign') => new FormData(form).getAll(name),
  };
}

type Screen = ReturnType<typeof open>;

/** A pointer event at a place given in the units of the lines. */
function pointer(
  screen: Screen,
  type: string,
  [x, y]: SignaturePoint,
  { id = 1, button = 0, type: device = 'mouse' } = {},
) {
  const box = screen.canvas.getBoundingClientRect();
  const scale = Math.min(box.width / 600, box.height / 240);
  const event = new PointerEvent(type, {
    pointerId: id,
    pointerType: device,
    button,
    clientX: box.left + (box.width - 600 * scale) / 2 + x * scale,
    clientY: box.top + (box.height - 240 * scale) / 2 + y * scale,
    bubbles: true,
    cancelable: true,
  });
  screen.canvas.dispatchEvent(event);
  return event;
}

function draw(screen: Screen, ...points: SignaturePoint[]) {
  // A pointer made by script cannot be captured.
  vi.spyOn(Element.prototype, 'setPointerCapture').mockImplementation(() => {});
  pointer(screen, 'pointerdown', points[0]);
  points.slice(1).forEach((point) => pointer(screen, 'pointermove', point));
  pointer(screen, 'pointerup', points[points.length - 1]);
}

const LINE: SignaturePoint[] = [
  [100, 120],
  [200, 120],
  [300, 120],
];
const OTHER: SignaturePoint[] = [
  [100, 60],
  [400, 60],
];

/** Whether the image has ink at a place. */
async function inked(address: string, [x, y]: SignaturePoint) {
  const image = new Image();
  image.src = address;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext('2d')!;
  context.drawImage(image, 0, 0);
  return context.getImageData(x * 2, y * 2, 1, 1).data[3] > 0;
}

const accessible = async (screen: Screen) =>
  (await axe.run(screen.form, { rules: { region: { enabled: false } } })).violations;

describe('a signature input', () => {
  test('draws lines and sends them with the form as an image', async () => {
    const screen = open({ required: true });
    expect(screen.form.checkValidity()).toBe(false);
    expect(screen.field.validationMessage).toBe('Sign here.');
    expect(screen.canvas.getAttribute('aria-label')).toBe('Signature: not signed');
    expect(screen.canvas.style.touchAction).toBe('none');
    expect(screen.hint()).toBe('Sign here.');
    expect(screen.events.report).toHaveBeenLastCalledWith('required');

    // A dot and a very short line are not a signature.
    draw(screen, [50, 50]);
    draw(screen, [60, 60], [65, 60]);
    expect(screen.hint()).toBeNull();
    expect(screen.events.onValueChange).not.toHaveBeenCalled();
    expect(screen.form.checkValidity()).toBe(false);
    expect(screen.clear.disabled).toBe(false);

    draw(screen, ...LINE);
    const { value, reason } = screen.last();
    expect([value.method, reason, value.lines]).toEqual(['drawn', null, undefined]);
    expect(value.image).toMatch(/^data:image\/png;base64,/);
    expect(await inked(value.image, [200, 120])).toBe(true);
    expect(await inked(value.image, [50, 50])).toBe(true);
    expect(await inked(value.image, [500, 200])).toBe(false);
    expect(screen.form.checkValidity()).toBe(true);
    expect(screen.events.report).toHaveBeenLastCalledWith('');
    expect(screen.canvas.getAttribute('aria-label')).toBe('Signature: signed');
    const [file] = screen.sent() as File[];
    expect([file.name, file.type]).toEqual(['signature.png', 'image/png']);
    expect(file.size).toBeGreaterThan(100);
    expect(document.activeElement).toBe(screen.canvas);
    expect(screen.events.onFocus).toHaveBeenCalledTimes(1);

    // The person has finished when the component is left.
    expect(screen.events.onChange).not.toHaveBeenCalled();
    screen.canvas.blur();
    expect(screen.events.onChange).toHaveBeenCalledWith(screen.last());
    expect(screen.events.onBlur).toHaveBeenCalledTimes(1);

    screen.set({ minLength: 1000 });
    expect(screen.form.checkValidity()).toBe(false);
    screen.set({ minLength: 0 });
    expect(screen.form.checkValidity()).toBe(true);
    screen.set({ lines: true });
    expect(await accessible(screen)).toEqual([]);
  });

  test('follows one pointer at a time, and drops what the system takes back', () => {
    const screen = open({ lines: true });
    const capture = vi.spyOn(Element.prototype, 'setPointerCapture').mockImplementation(() => {});
    expect(pointer(screen, 'pointerdown', [10, 10], { button: 2 }).defaultPrevented).toBe(false);
    expect(pointer(screen, 'pointerdown', [100, 100]).defaultPrevented).toBe(true);
    expect(capture).toHaveBeenCalledWith(1);
    // Another finger.
    pointer(screen, 'pointerdown', [10, 200], { id: 2 });
    pointer(screen, 'pointermove', [20, 200], { id: 2 });
    pointer(screen, 'pointerup', [20, 200], { id: 2 });
    pointer(screen, 'pointercancel', [20, 200], { id: 2 });
    // Outside the area, the line stays on its border.
    pointer(screen, 'pointermove', [900, -50]);
    pointer(screen, 'lostpointercapture', [900, -50]);
    pointer(screen, 'pointerup', [900, -50]);
    expect(screen.last().value.lines).toEqual([
      [
        [100, 100],
        [600, 0],
      ],
    ]);
    pointer(screen, 'pointerdown', [100, 200]);
    pointer(screen, 'pointermove', [500, 200]);
    pointer(screen, 'pointercancel', [500, 200]);
    pointer(screen, 'pointermove', [500, 100]);
    expect(screen.events.onValueChange).toHaveBeenCalledTimes(1);
  });

  test('undoes the last line and clears, keeping the focus', async () => {
    const screen = open({ lines: true, required: true });
    expect([screen.undo.disabled, screen.clear.disabled]).toEqual([true, true]);
    expect(screen.toggle.hidden).toBe(true);
    draw(screen, ...LINE);
    draw(screen, ...OTHER);
    expect(screen.last().value.lines).toHaveLength(2);
    screen.undo.focus();
    await userEvent.keyboard('{Enter}');
    expect(screen.last().value.lines).toEqual([LINE]);
    expect(await inked(screen.last().value.image, [350, 60])).toBe(false);
    expect(screen.status.textContent).toBe('Signature: signed');
    expect(document.activeElement).toBe(screen.undo);
    await userEvent.keyboard('{Enter}');
    await settle();
    expect(screen.last()).toEqual({ value: null, reason: 'required' });
    expect(document.activeElement).toBe(screen.canvas);
    expect(screen.events.onBlur).not.toHaveBeenCalled();

    draw(screen, ...LINE);
    // As a click in Safari, which gives no focus to buttons.
    screen.canvas.blur();
    screen.clear.click();
    await settle();
    expect(screen.last().value).toBeNull();
    expect(screen.status.textContent).toBe('Signature: not signed');
    expect(screen.hint()).toBe('Sign here.');
    expect(document.activeElement).toBe(screen.canvas);
    // A real click leaves the focus in the component.
    draw(screen, ...LINE);
    draw(screen, ...OTHER);
    const blurred = screen.events.onBlur.mock.calls.length;
    await userEvent.click(screen.undo);
    expect(document.activeElement).toBe(screen.canvas);
    expect(screen.events.onBlur).toHaveBeenCalledTimes(blurred);
  });

  test('shows a saved signature until it is cleared', async () => {
    const source = open();
    draw(source, ...LINE);
    const data: string = source.last().value.image;

    const screen = open({ required: true, value: '/signatures/7.png' });
    expect(screen.saved.hidden).toBe(false);
    expect(screen.saved.getAttribute('src')).toBe('/signatures/7.png');
    expect(screen.form.checkValidity()).toBe(true);
    expect(screen.canvas.getAttribute('aria-label')).toBe('Signature: signed');
    expect(screen.canvas.style.touchAction).toBe('');
    expect(screen.sent('sign-saved')).toEqual(['/signatures/7.png']);
    expect((screen.sent()[0] as File).size).toBe(0);
    // The image is asked for, so a busy server takes a while to say it is not there.
    await vi.waitFor(() => expect(screen.events.onError).toHaveBeenCalled(), { timeout: 10_000 });
    // Drawing does not replace it by accident.
    draw(screen, ...LINE);
    expect(screen.events.onValueChange).not.toHaveBeenCalled();
    expect([screen.undo.disabled, screen.clear.disabled]).toEqual([true, false]);

    screen.clear.click();
    expect(screen.last()).toEqual({ value: null, reason: 'required' });
    expect(screen.saved.hidden).toBe(true);
    expect(screen.sent('sign-saved')).toEqual([]);
    draw(screen, ...LINE);
    expect(screen.last().value.method).toBe('drawn');
    screen.form.reset();
    await settle();
    expect(screen.last()).toEqual({ value: '/signatures/7.png', reason: null });
    expect(screen.events.onChange).toHaveBeenLastCalledWith(screen.last());

    const saved: SignatureValue = { image: data, method: 'typed', name: 'Ana Lima' };
    screen.set({ value: saved });
    expect(screen.saved.getAttribute('src')).toBe(data);
    expect((screen.sent()[0] as File).size).toBeGreaterThan(100);
    expect(screen.sent('sign-typed')).toEqual(['Ana Lima']);
    screen.set({ value: null });
    expect(screen.saved.hidden).toBe(true);
    expect((screen.sent()[0] as File).size).toBe(0);
  });

  test('keeps the lines when the application gives back what it received', async () => {
    const screen = open({ value: null, lines: true });
    draw(screen, ...LINE);
    screen.set({ value: screen.last().value });
    screen.set({ value: structuredClone(screen.last().value) });
    // Only the image, as an application that keeps nothing else.
    screen.set({ value: screen.last().value.image });
    draw(screen, ...OTHER);
    expect(screen.last().value.lines).toHaveLength(2);
    expect(screen.saved.hidden).toBe(true);
    // A form wins over what was drawn.
    screen.link.controller!.write(undefined);
    expect([screen.saved.hidden, screen.clear.disabled]).toEqual([true, true]);
    screen.link.controller!.write('/a.png');
    expect(screen.saved.hidden).toBe(false);
  });

  test('lets the person type their name instead of drawing', async () => {
    const screen = open({ allowTyping: true, required: true, describedBy: 'help' });
    expect(screen.field.validationMessage).toBe('Sign here.');
    expect(screen.name.hidden).toBe(true);
    draw(screen, ...LINE);
    await userEvent.click(screen.toggle);
    expect(screen.toggle.textContent).toBe('Draw instead');
    expect(screen.name.hidden).toBe(false);
    expect(document.activeElement).toBe(screen.name);
    expect(screen.undo.hidden).toBe(true);
    expect(screen.hint()).toBeNull();
    expect(screen.last()).toEqual({ value: null, reason: 'required' });
    expect(screen.name.validationMessage).toBe('Type your name');
    expect(screen.field.validationMessage).toBe('');
    expect(screen.name.getAttribute('aria-describedby')).toBe('help');

    await userEvent.keyboard('Ana Lima ');
    const { value } = screen.last();
    expect([value.method, value.name]).toEqual(['typed', 'Ana Lima']);
    expect(await inked(value.image, [100, 60])).toBe(false);
    expect(screen.form.checkValidity()).toBe(true);
    expect(screen.sent('sign-typed')).toEqual(['Ana Lima']);
    expect((screen.sent()[0] as File).size).toBeGreaterThan(100);
    expect(screen.events.onChange).not.toHaveBeenCalled();
    await userEvent.keyboard('{Enter}');
    expect(screen.events.onChange).toHaveBeenCalledTimes(1);
    // Drawing does nothing in this way, and a long name still fits.
    draw(screen, ...LINE);
    await userEvent.fill(screen.name, 'Maria '.repeat(16));
    expect(await inked(screen.last().value.image, [2, 120])).toBe(false);
    expect(await accessible(screen)).toEqual([]);

    // Each way keeps what was done in it.
    await userEvent.click(screen.toggle);
    expect(screen.last().value.method).toBe('drawn');
    expect(document.activeElement).toBe(screen.canvas);
    await userEvent.click(screen.toggle);
    expect(screen.last().value.method).toBe('typed');
    await userEvent.click(screen.clear);
    expect(screen.name.value).toBe('');
    expect(screen.last().value).toBeNull();
    expect(screen.clear.disabled).toBe(true);
    screen.set({ allowTyping: false });
    expect(screen.name.hidden).toBe(true);
    expect(screen.last().value).toBeNull();
    expect((screen.sent()[0] as File).size).toBeGreaterThan(100);

    screen.set({ allowTyping: true });
    await userEvent.click(screen.toggle);
    screen.form.reset();
    await settle();
    expect(screen.name.hidden).toBe(true);
    expect((screen.sent()[0] as File).size).toBe(0);
  });

  test('changes nothing while disabled or read-only', () => {
    const screen = open({ required: true });
    vi.spyOn(Element.prototype, 'setPointerCapture').mockImplementation(() => {});
    pointer(screen, 'pointerdown', [100, 100]);
    // Disabled in the middle of a line.
    screen.set({ disabled: '' as unknown as boolean });
    pointer(screen, 'pointerup', [300, 100]);
    draw(screen, ...LINE);
    expect(screen.events.onValueChange).not.toHaveBeenCalled();
    expect(screen.form.checkValidity()).toBe(true);
    expect(screen.field.disabled).toBe(true);
    expect(screen.clear.disabled).toBe(true);
    expect(screen.canvas.style.touchAction).toBe('');
    expect(screen.sent()).toEqual([]);

    screen.set({ disabled: false, readOnly: true });
    draw(screen, ...LINE);
    expect(screen.events.onValueChange).not.toHaveBeenCalled();
    expect(screen.form.checkValidity()).toBe(true);
    expect(screen.actions.hidden).toBe(true);
    screen.set({ value: '/a.png' });
    expect(screen.sent('sign-saved')).toEqual(['/a.png']);
    screen.set({ disabled: true });
    expect(screen.sent('sign-saved')).toEqual([]);

    // A disabled fieldset around it does the same as the option.
    screen.set({ disabled: false, readOnly: false, value: null });
    const fieldset = screen.form.appendChild(document.createElement('fieldset'));
    fieldset.disabled = true;
    fieldset.append(screen.root);
    draw(screen, ...LINE);
    expect(screen.events.onValueChange).not.toHaveBeenCalled();
    // Nor does it invite, or keep the page from scrolling under a finger.
    const invitation = () => getComputedStyle(screen.canvas.parentElement!, '::after').content;
    expect(invitation()).toBe('none');
    expect(getComputedStyle(screen.canvas).touchAction).toBe('auto');
    fieldset.disabled = false;
    expect(invitation()).toBe('"Sign here."');
    expect(getComputedStyle(screen.canvas).touchAction).toBe('none');
    draw(screen, ...LINE);
    expect(screen.events.onValueChange).toHaveBeenCalledTimes(1);
  });

  test('uses the label, the language and the styles of the application', async () => {
    const screen = open({ inputId: 'consent', locale: 'pt-BR', required: true, invalid: true });
    expect(screen.field.getAttribute('aria-label')).toBe('Assinatura');
    expect(await accessible(screen)).toEqual([]);
    const label = Object.assign(document.createElement('label'), {
      htmlFor: 'consent',
      textContent: 'Consentimento',
    });
    screen.form.prepend(label);
    screen.set({ rootStyle: { '--lu-signature-ink': 'rgb(200, 0, 0)', width: 200 } });
    expect(screen.root.getAttribute('aria-label')).toBe('Consentimento');
    expect(screen.canvas.getAttribute('aria-label')).toBe('Consentimento: sem assinatura');
    expect(screen.field.hasAttribute('aria-label')).toBe(false);
    expect(screen.field.getAttribute('aria-invalid')).toBe('true');
    expect(screen.root.hasAttribute('data-invalid')).toBe(true);
    expect(screen.field.validationMessage).toBe('Assine aqui.');
    expect(screen.undo.textContent).toBe('Desfazer');
    expect(await accessible(screen)).toEqual([]);

    // A click on the label gives the focus, without the chooser of files.
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    label.dispatchEvent(click);
    await settle();
    expect(document.activeElement).toBe(screen.canvas);
    let opened: boolean | undefined;
    screen.form.addEventListener('click', (event) => (opened = !event.defaultPrevented));
    screen.canvas.blur();
    await userEvent.click(label);
    await settle();
    expect(opened).toBe(false);
    expect(document.activeElement).toBe(screen.canvas);

    screen.set({ texts: { undo: 'Voltar' } });
    expect(screen.undo.textContent).toBe('Voltar');
    screen.set({ locale: 'es', invalid: false });
    expect(screen.clear.textContent).toBe('Borrar');
    expect(screen.field.hasAttribute('aria-invalid')).toBe(false);
  });

  test('draws with a real mouse at any size, and keeps what was drawn', async () => {
    const screen = open({ lines: true });
    const drag = () =>
      userEvent.dragAndDrop(screen.canvas, screen.canvas, {
        sourcePosition: { x: 30, y: 30 },
        targetPosition: { x: 150, y: 60 },
      });
    await drag();
    const { value } = screen.last();
    const [line] = value.lines;
    // The area is 298 pixels wide inside its border, for 600 units.
    expect(Math.abs(line[0][0] - 60)).toBeLessThan(3);
    expect(Math.abs(line[line.length - 1][0] - 302)).toBeLessThan(5);

    // As when a phone is turned: the value stays, and new lines are placed where the pointer is.
    screen.set({ rootStyle: 'width: 450px' });
    expect(screen.sent()).toHaveLength(1);
    await drag();
    const next = screen.last().value.lines;
    expect(next[0]).toEqual(line);
    expect(Math.abs(next[1][0][0] - 40)).toBeLessThan(3);
  });

  test('goes back with a reset, unless it is prevented, and leaves nothing behind', async () => {
    const screen = open();
    draw(screen, ...LINE);
    const other = document.createElement('form');
    document.body.append(other);
    other.reset();
    screen.form.addEventListener('reset', (event) => event.preventDefault(), { once: true });
    screen.form.reset();
    await settle();
    expect(screen.clear.disabled).toBe(false);
    screen.form.reset();
    await settle();
    expect(screen.last()).toEqual({ value: null, reason: null });
    expect(screen.events.onChange).toHaveBeenLastCalledWith(screen.last());

    const calls = screen.events.onValueChange.mock.calls.length;
    screen.form.reset();
    unmountSignatureInput(screen.link);
    await settle();
    expect(screen.events.onValueChange).toHaveBeenCalledTimes(calls);
    expect(screen.root.childElementCount).toBe(0);
    expect(screen.link.controller).toBeUndefined();
    updateSignatureInput(screen.link, {});
    unmountSignatureInput(screen.link);
  });

  test('keeps the signature when the value of the application is late or broken', async () => {
    const screen = open({ value: null, lines: true });
    draw(screen, ...LINE);
    const first = screen.last().value;
    draw(screen, ...OTHER);
    // A slow application gives back the earlier value, also in the middle of a line.
    pointer(screen, 'pointerdown', [100, 200]);
    pointer(screen, 'pointermove', [500, 200]);
    screen.set({ value: first });
    pointer(screen, 'pointerup', [500, 200]);
    expect(screen.last().value.lines).toHaveLength(3);
    expect(screen.saved.hidden).toBe(true);
    // A form that writes the current image back, as after patching all its values.
    screen.link.controller!.write(screen.last().value.image);
    expect(screen.undo.disabled).toBe(false);

    // A damaged address must not leave the file of the earlier signature in the form.
    const broken = 'data:image/png;base64,@@@';
    screen.set({ value: broken });
    expect((screen.sent()[0] as File).size).toBe(0);
    expect(screen.sent('sign-saved')).toEqual([broken]);
    // What the application takes back stays taken back, and may be given again.
    screen.set({ value: null });
    screen.set({ value: first });
    expect(screen.saved.hidden).toBe(false);
  });

  test('is not signed by a finger held still, nor changed by a touch that is not the pen', () => {
    const screen = open({ lines: true, allowTyping: true, required: true });
    // The small movements of a finger that rests are not a line.
    draw(
      screen,
      ...Array.from({ length: 100 }, (_, at): SignaturePoint => [
        100 + (at % 2) * 2,
        100 + ((at >> 1) % 2) * 2,
      ]),
    );
    expect(screen.form.checkValidity()).toBe(false);
    screen.clear.click();

    // The palm rests first, and then the pen signs.
    pointer(screen, 'pointerdown', [500, 200], { type: 'touch' });
    pointer(screen, 'pointermove', [300, 220], { type: 'touch' });
    pointer(screen, 'pointerdown', LINE[0], { id: 2, type: 'pen' });
    pointer(screen, 'pointermove', LINE[2], { id: 2, type: 'pen' });
    pointer(screen, 'pointerup', LINE[2], { id: 2, type: 'pen' });
    pointer(screen, 'pointerup', [300, 220], { type: 'touch' });
    expect(screen.last().value.lines).toEqual([[LINE[0], LINE[2]]]);

    // The hand touches a button while it writes.
    pointer(screen, 'pointerdown', OTHER[0]);
    screen.undo.click();
    screen.clear.click();
    screen.toggle.click();
    pointer(screen, 'pointermove', OTHER[1]);
    pointer(screen, 'pointerup', OTHER[1]);
    expect(screen.last().value.lines).toEqual([[LINE[0], LINE[2]], OTHER]);
    expect(screen.name.hidden).toBe(true);
  });

  test('ends a line released elsewhere, and takes no point from a hidden area', () => {
    const screen = open({ lines: true });
    vi.spyOn(Element.prototype, 'setPointerCapture').mockImplementation(() => {});
    pointer(screen, 'pointerdown', LINE[0]);
    pointer(screen, 'pointermove', LINE[2]);
    screen.root.style.display = 'none';
    pointer(screen, 'pointermove', [300, 200]);
    screen.root.style.display = '';
    // As when the area was moved and the browser let go of the pointer without telling it.
    document.body.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, bubbles: true }));
    expect(screen.last().value.lines).toEqual([[LINE[0], LINE[2]]]);
  });

  test('keeps its ink and its size wherever it is put', () => {
    const screen = open();
    screen.set({ rootStyle: '' });
    // A dialog, as a row or a column of a flex box, is only as wide as what is in it.
    const dialog = document.body.appendChild(document.createElement('dialog'));
    dialog.append(screen.form);
    dialog.showModal();
    expect(screen.canvas.getBoundingClientRect().width).toBeGreaterThan(280);

    // The image stays when the browser loses what was on the canvas, and is drawn again.
    draw(screen, ...LINE);
    const [before] = screen.sent() as File[];
    const context = screen.canvas.getContext('2d')! as CanvasRenderingContext2D;
    // Dark, and not the white of the paper.
    const ink = () => context.getImageData(400, 240, 1, 1).data[0] < 128;
    context.isContextLost = () => true;
    // A lost canvas takes no drawing.
    const lost = vi.spyOn(context, 'stroke').mockImplementation(() => {});
    screen.set({});
    expect((screen.sent()[0] as File).size).toBe(before.size);
    lost.mockRestore();
    context.isContextLost = () => false;
    screen.canvas.dispatchEvent(new Event('contextrestored'));
    expect(ink()).toBe(true);

    // High contrast must not turn the ink into the color of the paper.
    const paper = getComputedStyle(screen.canvas.parentElement!);
    if (CSS.supports('forced-color-adjust', 'none')) {
      expect(paper.getPropertyValue('forced-color-adjust')).toBe('none');
    }
  });

  // A browser that darkens pages by itself changes the background, but not what is on a canvas.
  test('has its paper on the canvas too, but not in the image', async () => {
    const screen = open();
    const context = screen.canvas.getContext('2d')!;
    const corner = () => [...context.getImageData(1000, 400, 1, 1).data];
    expect(corner()).toEqual([255, 255, 255, 255]);
    draw(screen, ...LINE);
    expect(corner()).toEqual([255, 255, 255, 255]);
    const { image } = screen.last().value;
    expect([await inked(image, [200, 120]), await inked(image, [500, 200])]).toEqual([true, false]);
    // Under a saved image, which is as transparent.
    screen.set({ value: image, rootStyle: '--lu-signature-background: rgb(255, 250, 200)' });
    expect(corner()).toEqual([255, 250, 200, 255]);
    expect(getComputedStyle(screen.canvas).colorScheme).toContain('only');
  });

  test('works before any option is given, as a Web Component does', () => {
    const root = document.createElement('div');
    document.body.append(root);
    const link: SignatureInputLink = {};
    links.push(link);
    mountSignatureInput(link, root);
    updateSignatureInput(link, {});
    const screen = { canvas: root.querySelector('canvas')! } as Screen;
    draw(screen, ...LINE);
    const field = root.querySelector<HTMLInputElement>('input[type="file"]')!;
    expect(field.files).toHaveLength(1);
    field.blur();
    expect(field.name).toBe('');
  });
});

describe.each(frameworks)('a signature input in %s', (_name, start) => {
  test('shows a saved signature, sends it and tells when it is erased', async () => {
    const form = document.body.appendChild(document.createElement('form'));
    const container = form.appendChild(document.createElement('div'));
    const onValueChange = vi.fn();
    const image =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
    const app = await start(
      container,
      { locale: 'en-US', name: 'sign', value: '/saved.png', onValueChange } as unknown as Options,
      'SignatureInput',
    );
    await settle();
    const saved = () => container.querySelector<HTMLImageElement>('.lu-signature-input__saved')!;
    expect(saved().getAttribute('src')).toBe('/saved.png');
    expect(new FormData(form).getAll('sign-saved')).toEqual(['/saved.png']);
    await app.set({ value: { image, method: 'drawn' } } as unknown as Options);
    await settle();
    expect(saved().getAttribute('src')).toBe(image);
    await userEvent.click(container.querySelector('.lu-signature-input__clear')!);
    expect(onValueChange).toHaveBeenLastCalledWith(expect.objectContaining({ value: null }));
    app.remove();
    form.remove();
  });
});

describe('values of its own written back late, and options that arrive again', () => {
  const told = (screen: Screen) =>
    screen.events.onValueChange.mock.calls.map(([change]) => change.value);

  test('keeps the new drawing when an earlier clear is written back', () => {
    const screen = open({ value: null });
    draw(screen, ...OTHER);
    screen.clear.click();
    draw(screen, ...LINE);
    // A slow application gives back, in order, everything it was told.
    told(screen).forEach((value) => screen.set({ value }));
    expect(told(screen)[1]).toBeNull();
    expect(screen.clear.disabled).toBe(false);
    expect(screen.saved.hidden).toBe(true);
  });

  test('keeps the typed name when an earlier empty one is written back', async () => {
    const screen = open({ value: null, allowTyping: true });
    await userEvent.click(screen.toggle);
    await userEvent.fill(screen.name, 'A');
    await userEvent.fill(screen.name, '');
    await userEvent.fill(screen.name, 'Bia');
    const [first, cleared] = told(screen);
    screen.set({ value: first });
    screen.set({ value: cleared });
    expect(screen.name.value).toBe('Bia');
  });

  test('is cleared by an empty value given from outside, after a clear of its own', () => {
    const screen = open({ value: null });
    draw(screen, ...OTHER);
    screen.clear.click();
    draw(screen, ...LINE);
    (document.activeElement as HTMLElement).blur();
    screen.set({ value: told(screen).at(-1) });
    screen.set({ value: null });
    expect(screen.clear.disabled).toBe(true);
  });

  test('takes an earlier image of its own as new after a while, and never erases', () => {
    const screen = open({ value: null });
    draw(screen, ...OTHER);
    screen.clear.click();
    draw(screen, ...LINE);
    const [first, , last] = told(screen);
    const now = Date.now();
    vi.spyOn(Date, 'now').mockReturnValue(now + 11_000);
    // The image on screen keeps its lines, and an empty value does not erase them.
    screen.set({ value: last });
    screen.set({ value: null });
    expect([screen.saved.hidden, screen.undo.disabled]).toEqual([true, false]);
    screen.set({ value: first });
    expect(screen.saved.hidden).toBe(false);
  });

  test('does not show the invitation over the first line', () => {
    const screen = open();
    vi.spyOn(Element.prototype, 'setPointerCapture').mockImplementation(() => {});
    pointer(screen, 'pointerdown', LINE[0]);
    pointer(screen, 'pointermove', LINE[2]);
    expect(screen.hint()).toBeNull();
    // As React does on each render of the parent, such as one caused by `onFocus`.
    screen.set({ onFocus: () => {} });
    expect(screen.hint()).toBeNull();
  });
});

describe('around the signature', () => {
  test('lets a finger scroll over an area that a fieldset disables', async () => {
    const screen = open();
    const outer = document.body.appendChild(document.createElement('fieldset'));
    outer.appendChild(document.createElement('fieldset')).append(screen.form);
    screen.set({});
    expect(screen.canvas.style.touchAction).toBe('none');
    outer.disabled = true;
    await settle();
    expect(screen.canvas.style.touchAction).toBe('');
    // Nor can a click focus it.
    expect(screen.canvas.hasAttribute('tabindex')).toBe(false);
    outer.disabled = false;
    await settle();
    expect(screen.canvas.style.touchAction).toBe('none');
  });

  test('gives the focus to the canvas, not to what chooses files', async () => {
    const screen = open({ required: true, describedBy: 'hint' });
    expect(screen.field.getAttribute('aria-hidden')).toBe('true');
    expect(screen.canvas.getAttribute('aria-describedby')).toBe('hint');
    // Drawing shows no outline.
    await userEvent.click(screen.canvas);
    expect(document.activeElement).toBe(screen.canvas);
    expect(screen.canvas.matches(':focus-visible')).toBe(false);
    // By the keyboard, the outline is that of the area.
    draw(screen, ...LINE);
    screen.clear.focus();
    await userEvent.keyboard('{Enter}');
    expect(document.activeElement).toBe(screen.canvas);
    const outline = (node: Element) => getComputedStyle(node).outlineStyle;
    expect([outline(screen.canvas.parentElement!), outline(screen.canvas)]).toEqual([
      'solid',
      'none',
    ]);
    // The browser still points at the field when the signature is missing.
    screen.set({ invalid: true });
    expect(screen.canvas.getAttribute('aria-invalid')).toBe('true');
    expect(screen.form.reportValidity()).toBe(false);
    expect(document.activeElement).toBe(screen.field);
    expect(await accessible(screen)).toEqual([]);
    // Once, as the focus never left the component.
    expect(screen.events.onFocus).toHaveBeenCalledTimes(1);
  });

  test('keeps the menu of a long press away from a line being drawn', () => {
    const screen = open();
    vi.spyOn(Element.prototype, 'setPointerCapture').mockImplementation(() => {});
    const menu = () =>
      !screen.canvas.dispatchEvent(new Event('contextmenu', { bubbles: true, cancelable: true }));
    expect(menu()).toBe(false);
    pointer(screen, 'pointerdown', LINE[0], { type: 'touch' });
    expect(menu()).toBe(true);
  });

  test('places the points where the pointer is, also inside something rotated', () => {
    const screen = open({ lines: true });
    vi.spyOn(Element.prototype, 'setPointerCapture').mockImplementation(() => {});
    screen.root.style.transform = 'rotate(90deg)';
    const box = screen.canvas.getBoundingClientRect();
    const scale = screen.canvas.clientWidth / 600;
    // A quarter turn: what goes to the right on the canvas goes down on the page.
    const at = (type: string, x: number, y: number) =>
      screen.canvas.dispatchEvent(
        new PointerEvent(type, {
          pointerId: 1,
          clientX: box.left + box.width / 2 - (y - 120) * scale,
          clientY: box.top + box.height / 2 + (x - 300) * scale,
          bubbles: true,
        }),
      );
    at('pointerdown', 100, 60);
    at('pointermove', 500, 60);
    at('pointerup', 500, 60);
    const [line] = screen.last().value.lines;
    for (const [got, wanted] of [
      [line[0], [100, 60]],
      [line[1], [500, 60]],
    ]) {
      expect(Math.abs(got[0] - wanted[0])).toBeLessThan(5);
      expect(Math.abs(got[1] - wanted[1])).toBeLessThan(5);
    }
  });
});
