// Before the library of Angular, which is compiled when the test runs.
import '@angular/compiler';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, test, vi, onTestFinished } from 'vitest';
import { userEvent } from 'vitest/browser';
import * as angularLibrary from '../../output/angular-compiled/packages/angular/src/index.js';
import * as reactLibrary from '../../output/react/src/index';
import * as svelteLibrary from '../../output/svelte/src/index';
import * as vueLibrary from '../../output/vue/src/index';
import * as webLibrary from '../../output/webcomponent/src/index';
import '../../src/styles/theme.css';
import '../../src/styles/toaster.css';
import { mountToaster, toast, unmountToaster, updateToaster } from '../../src/toaster/toast';
import type { ToasterLink } from '../../src/toaster/toast';
import type {
  ToasterProps,
  ToastHandle,
  ToastMessage,
  ToastOptions,
} from '../../src/toaster/types';
import { start as angular } from '../hosts/angular';
import type { Options, Start } from '../hosts/host';
import { start as react } from '../hosts/react';
import { start as svelte } from '../hosts/svelte';
import { start as vue } from '../hosts/vue';
import { start as webcomponent } from '../hosts/webcomponent';
import { settle } from './entry-run';

const all = (selector: string) => Array.from(document.querySelectorAll<HTMLElement>(selector));
const find = <Type extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<Type>(selector)!;
const texts = () => all('.lu-toaster__content').map((node) => node.textContent);
const press = async (selector: string) => {
  await userEvent.click(find(selector));
  await settle();
};

/** Closes what is shown until nothing waits, as the queue lives as long as the application. */
function empty() {
  let button: HTMLElement | null;
  while ((button = document.querySelector('.lu-toaster__close'))) button.click();
}

/** Keeps the pointer away from where the messages appear. */
async function rest() {
  const corner = document.body.appendChild(document.createElement('div'));
  corner.style.cssText = 'position:fixed;top:0;left:0;width:10px;height:10px';
  await userEvent.hover(corner);
  corner.remove();
}

const targets: [string, Start, typeof toast][] = [
  ['react', react, reactLibrary.toast],
  ['vue', vue, vueLibrary.toast],
  ['svelte', svelte, svelteLibrary.toast],
  ['angular', angular, angularLibrary.toast],
  ['webcomponent', webcomponent, webLibrary.toast],
];

describe.each(targets)('a toaster in %s', (_name, start, show) => {
  afterEach(() => {
    empty();
    document.body.replaceChildren();
  });

  test('shows the messages of the application, with its own content', async () => {
    const container = document.body.appendChild(document.createElement('div'));
    const app = await start(container, {} as Options, 'Toaster');
    await settle();
    const saved = show.success('Saved');
    expect(container.querySelector('.lu-toaster__content')!.textContent).toBe('Saved');
    await app.set({
      position: 'top',
      renderMessage: (message: ToastMessage) =>
        Object.assign(document.createElement('b'), { textContent: `> ${message.text}` }),
    } as unknown as Options);
    await settle();
    expect(container.querySelector('b')!.textContent).toBe('> Saved');
    expect(find('.lu-toaster__region').dataset.position).toBe('top');
    saved.update({ text: 'Sent' });
    expect(container.querySelector('b')!.textContent).toBe('> Sent');
    app.remove();
    // Without the component, the message still has a place.
    await settle();
    expect(texts()).toEqual(['Sent']);
    saved.close();
  });
});

describe('messages', () => {
  const links: ToasterLink[] = [];
  const handles: ToastHandle[] = [];
  const show = (given: string | ToastOptions) => {
    const handle = toast(given);
    handles.push(handle);
    return handle;
  };
  function mount(config: ToasterProps = {}) {
    const container = document.body.appendChild(document.createElement('div'));
    const link: ToasterLink = {};
    links.push(link);
    mountToaster(link, container);
    updateToaster(link, config);
    return { container, link };
  }

  beforeEach(rest);
  afterEach(() => {
    vi.useRealTimers();
    handles.splice(0).forEach((handle) => handle.close());
    empty();
    links.splice(0).forEach(unmountToaster);
    document.body.replaceChildren();
  });

  test('appear, are announced without the focus and leave after their time', async () => {
    const field = document.body.appendChild(document.createElement('input'));
    field.focus();
    vi.useFakeTimers();
    mount({ locale: 'en-US' });
    toast.success('Saved', { title: 'Patient' });
    const region = find('.lu-toaster__region');
    expect(region.matches(':popover-open')).toBe(true);
    expect(region.getAttribute('aria-label')).toBe('Messages');
    expect(find('.lu-toaster__message').textContent).toBe('✓Success: PatientSaved×');
    vi.advanceTimersByTime(60);
    expect(find('[role="status"]').textContent).toBe('Success: Patient: Saved');
    vi.advanceTimersByTime(1000);
    expect(find('[role="status"]').textContent).toBe('');
    expect(document.activeElement).toBe(field);
    vi.advanceTimersByTime(4000);
    expect(all('.lu-toaster__message')).toHaveLength(0);
    expect(region.matches(':popover-open')).toBe(false);
  });

  test('keep errors until closed, unless they have their own time', async () => {
    vi.useFakeTimers();
    mount({ locale: 'pt-BR', duration: 100 });
    toast.error('Failed');
    toast.warning('Careful', { duration: 0 });
    toast.info('Note');
    vi.advanceTimersByTime(60);
    expect(find('[role="alert"]').textContent).toBe('Erro: Failed');
    expect(all('[role="status"] div').map((line) => line.textContent)).toEqual([
      'Atenção: Careful',
      'Informação: Note',
    ]);
    vi.advanceTimersByTime(100_000);
    expect(texts()).toEqual(['Failed', 'Careful']);
    toast.error('Briefly', { duration: 10 });
    vi.advanceTimersByTime(10);
    expect(texts()).toEqual(['Failed', 'Careful']);
  });

  test('stop their time while the pointer or the focus is on them', async () => {
    mount();
    // Time and pointer are moved by hand, so a busy computer changes nothing here.
    vi.useFakeTimers();
    show({ text: 'held', duration: 600 });
    const pointer = (type: string) =>
      find('.lu-toaster__message').dispatchEvent(new PointerEvent(type));
    pointer('pointerenter');
    vi.advanceTimersByTime(100_000);
    expect(texts()).toEqual(['held']);
    pointer('pointerleave');
    vi.advanceTimersByTime(3000);
    expect(texts()).toEqual([]);

    show({ text: 'kept', duration: 5000 });
    vi.advanceTimersByTime(2000);
    find('.lu-toaster__close').focus();
    vi.advanceTimersByTime(100_000);
    expect(texts()).toEqual(['kept']);
    find('.lu-toaster__close').blur();
    vi.advanceTimersByTime(2999);
    expect(texts()).toEqual(['kept']);
    vi.advanceTimersByTime(2);
    expect(texts()).toEqual([]);
  });

  test('wait their turn, none lost, and a repeated one is counted', () => {
    mount({ limit: 3 });
    const sent = Array.from({ length: 50 }, (_, at) => `message ${at}`);
    sent.forEach((text) => show(text));
    const seen: string[] = [];
    while (texts().length) {
      expect(texts().length).toBeLessThanOrEqual(3);
      seen.push(texts()[0]!);
      find('.lu-toaster__close').click();
    }
    expect(seen).toEqual(sent);
    show('again');
    show('again');
    show('again');
    expect(texts()).toEqual(['again']);
    expect(find('.lu-toaster__count').textContent).toBe('×3');
  });

  test('can be changed and closed by the application', () => {
    mount();
    const sending = show({ text: 'Sending', duration: 0 });
    sending.update({ text: 'Sent', kind: 'success' });
    expect(texts()).toEqual(['Sent']);
    expect(find('.lu-toaster__message').dataset.kind).toBe('success');
    sending.close();
    sending.update({ text: 'late' });
    sending.close();
    expect(texts()).toEqual([]);
  });

  test('close when every call that shares one has closed it', () => {
    mount();
    const first = show('Saving');
    const second = show('Saving');
    first.close();
    first.close();
    first.update({ text: 'from a closed call' });
    expect(texts()).toEqual(['Saving']);
    second.update({ text: 'Saved' });
    expect(texts()).toEqual(['Saved']);
    second.close();
    expect(texts()).toEqual([]);
    // The next one is a new message, and the button closes it for all.
    const third = show('Saving');
    const fourth = show('Saving');
    find('.lu-toaster__close').click();
    expect(texts()).toEqual([]);
    show('Saving');
    third.close();
    fourth.close();
    expect(texts()).toEqual(['Saving']);
  });

  test('stay while they have an action, which readers are told of', () => {
    vi.useFakeTimers();
    mount({ duration: 100, locale: 'en' });
    const action = { label: 'Undo', run: () => {} };
    show({ text: 'Removed', action });
    show({ text: 'Brief', action, duration: 200 });
    vi.advanceTimersByTime(60);
    expect(all('[role="status"] div')[0].textContent).toBe('Information: Removed: Undo');
    vi.advanceTimersByTime(100_000);
    expect(texts()).toEqual(['Removed']);
  });

  test('offer an action, and give the focus back when they leave', async () => {
    const field = document.body.appendChild(document.createElement('input'));
    // No time, as a busy computer could take longer than it to press the keys.
    mount({ duration: 0 });
    const undo = vi.fn();
    show({ text: 'Removed', action: { label: 'Undo', run: undo } });
    show('second');
    show('third');
    field.focus();
    find('.lu-toaster__action').focus();
    await userEvent.keyboard('{Enter}');
    await settle();
    expect(undo).toHaveBeenCalledTimes(1);
    expect(texts()).toEqual(['second', 'third']);
    // To the next message, then back to where it was.
    expect(document.activeElement).toBe(find('.lu-toaster__close'));
    await userEvent.keyboard('{Escape}');
    expect(texts()).toEqual(['third']);
    await userEvent.keyboard('a{Escape}');
    expect(texts()).toEqual([]);
    expect(document.activeElement).toBe(field);
  });

  test('are seen and used over a modal window', async () => {
    mount();
    const dialog = document.body.appendChild(document.createElement('dialog'));
    dialog.append(document.createElement('input'));
    dialog.showModal();
    show({ text: 'inside', duration: 0 });
    const region = find('.lu-toaster__region');
    expect(region.parentElement).toBe(dialog);
    await press('.lu-toaster__close');
    expect(texts()).toEqual([]);
    expect(region.parentElement).not.toBe(dialog);
    // Escape closes the message, not the window behind it.
    show({ text: 'escaped', duration: 0 });
    find('.lu-toaster__close').focus();
    await userEvent.keyboard('{Escape}');
    expect(texts()).toEqual([]);
    expect(dialog.open).toBe(true);
    dialog.close();

    show({ text: 'before', duration: 0 });
    expect(region.parentElement).not.toBe(dialog);
    dialog.showModal();
    await settle();
    expect(region.parentElement).toBe(dialog);
    expect(region.matches(':popover-open')).toBe(true);
    dialog.close();
    await settle();
    expect(region.parentElement).not.toBe(dialog);
    expect(region.matches(':popover-open')).toBe(true);
    dialog.showModal();
    await settle();
    // The window leaves the page with the messages inside.
    dialog.remove();
    await settle();
    expect(region.isConnected).toBe(true);
    expect(texts()).toEqual(['before']);
  });

  test('are seen and used over a modal window that is in a shadow root', async () => {
    mount();
    const host = document.body.appendChild(document.createElement('div'));
    const shadow = host.attachShadow({ mode: 'open' });
    const dialog = shadow.appendChild(document.createElement('dialog'));
    dialog.style.cssText = 'width:100vw;height:100vh;max-width:none;max-height:none';
    dialog.append(document.createElement('input'));
    dialog.showModal();
    show({ text: 'inside', duration: 0 });
    const region = shadow.querySelector('.lu-toaster__region')!;
    expect(region.parentElement).toBe(dialog);
    const close = shadow.querySelector<HTMLElement>('.lu-toaster__close')!;
    const box = close.getBoundingClientRect();
    // What a person would click there.
    expect(shadow.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)).toBe(close);
    // The focus is kept, also when the message changes.
    close.focus();
    show({ text: 'inside', duration: 0 });
    expect(shadow.activeElement).toBe(shadow.querySelector('.lu-toaster__close'));
    // Closing the window is heard inside the shadow root.
    dialog.close();
    await settle();
    expect(region.parentElement).not.toBe(dialog);
    expect(texts()).toEqual(['inside']);
  });

  test('are shown again when their Toaster is moved in the page', () => {
    const { container } = mount();
    const region = find('.lu-toaster__region');
    const move = () => {
      document.body.append(container);
      region.dispatchEvent(new Event('lu-moved'));
    };
    // With no message there is nothing to show.
    move();
    expect(region.matches(':popover-open')).toBe(false);
    show({ text: 'here', duration: 0 });
    move();
    expect(region.matches(':popover-open')).toBe(true);
  });

  test('move to the Toaster of the page, and leave it with the place made for them', () => {
    show({ text: 'early', duration: 0 });
    expect(find('.lu-toaster__region').parentElement).toBe(document.body);
    const first = mount({ rootClass: 'mine', texts: { close: 'Out' } });
    expect(all('.lu-toaster__region')).toHaveLength(1);
    expect(first.container.querySelector('.mine')).not.toBeNull();
    expect(find('.lu-toaster__close').getAttribute('aria-label')).toBe('Out');
    const second = mount();
    expect(second.container.querySelector('.lu-toaster__message')).not.toBeNull();
    expect(first.container.querySelector('.lu-toaster__message')).toBeNull();
    unmountToaster(second.link);
    unmountToaster(second.link);
    expect(first.container.querySelector('.lu-toaster__message')).not.toBeNull();
    unmountToaster(first.link);
    expect(find('.lu-toaster__region').parentElement).toBe(document.body);
    expect(texts()).toEqual(['early']);
  });

  // A real pointer waits for frames, which come slowly on a busy computer.
  test('stay held, and keep the focus, when they are changed', { timeout: 60_000 }, async () => {
    mount();
    // The frames stay real: a browser tells what is under a still pointer a while after a change.
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    const sending = show({ text: 'Sending', duration: 600 });
    // In its place at once: waiting for it to stop may take longer than the test on a busy computer.
    for (const moving of document.getAnimations()) moving.finish();
    await userEvent.hover(find('.lu-toaster__content'), { force: true });
    sending.update({ text: 'Still sending' });
    for (let frame = 0; frame < 60; frame++) await new Promise(requestAnimationFrame);
    vi.advanceTimersByTime(100_000);
    expect(texts()).toEqual(['Still sending']);
    // A finger that leaves, while the browser still says the message is hovered.
    find('.lu-toaster__message').dispatchEvent(new PointerEvent('pointerleave'));
    vi.advanceTimersByTime(3000);
    expect(texts()).toEqual([]);
    vi.useRealTimers();

    await rest();
    const action = { label: 'Stop', run: () => {} };
    const saving = show({ text: 'Saving', action, duration: 0 });
    find('.lu-toaster__action').focus();
    saving.update({ text: 'Saving 2' });
    expect(document.activeElement).toBe(find('.lu-toaster__action'));
    saving.update({ action: undefined });
    expect(document.activeElement).toBe(find('.lu-toaster__close'));
    saving.update({ text: 'Saved' });
    expect(document.activeElement).toBe(find('.lu-toaster__close'));
  });

  test('do not leave the focus behind, nor take it with the pointer', async () => {
    const field = document.body.appendChild(document.createElement('input'));
    mount({ duration: 0 });
    const first = show('first');
    show('second');
    field.focus();
    find('.lu-toaster__close').focus();
    // Closed by the application while the person is on it.
    first.close();
    expect(document.activeElement).toBe(find('.lu-toaster__close'));
    show('third');
    field.focus();
    // A message held by a focus that a click did not ask for would never leave.
    await press('.lu-toaster__close');
    expect(texts()).toEqual(['third']);
    expect(document.activeElement).toBe(field);
    // Only the buttons leave it there: the rest of a message is clicked as any text.
    await press('.lu-toaster__content');
    expect(document.activeElement).not.toBe(field);
  });

  test('are only the same with the same action and data', () => {
    mount({ limit: 9 });
    const run = () => {};
    show({ text: 'Removed', action: { label: 'Undo', run: () => {} } });
    show({ text: 'Removed', action: { label: 'Undo', run: () => {} } });
    show({ text: 'Failed', action: { label: 'Retry', run } });
    show({ text: 'Failed', action: { label: 'Retry', run } });
    show({ data: 'Ana' });
    show({ data: 'Bia' });
    expect(texts()).toEqual(['Removed', 'Removed', 'Failed', '', '']);
  });

  test('announce an error at once, each message once, and what a template draws', () => {
    vi.useFakeTimers();
    const said = () =>
      all('[role="status"] div, [role="alert"] div').map((line) => line.textContent);
    mount({ limit: 1, locale: 'en' });
    show({ text: 'Saved', duration: 0 });
    toast.error('Failed');
    toast.info('Later');
    // Without words, it is said when the template draws it.
    toast({ kind: 'error', data: 'Bed 3' });
    vi.advanceTimersByTime(60);
    expect(said()).toEqual(['Information: Saved', 'Error: Failed']);
    // Each line is read alone, not with those still there.
    expect(all('.lu-toaster__status').map((node) => node.ariaAtomic)).toEqual(['false', 'false']);
    vi.advanceTimersByTime(1000);
    // Another Toaster, as after a change of route, does not say them again.
    mount({
      limit: 9,
      locale: 'en',
      renderMessage: (message) =>
        Object.assign(document.createElement('b'), { textContent: String(message.data) }),
    });
    vi.advanceTimersByTime(60);
    expect(said()).toEqual(['Information: Later', 'Error: Bed 3']);
    vi.advanceTimersByTime(1000);
    show({ data: 'Ana arrived' });
    vi.advanceTimersByTime(60);
    expect(said()).toEqual(['Information: Ana arrived']);
  });

  test('stay for a time without end, in sight, and follow another template', () => {
    vi.useFakeTimers();
    const window = document.body.appendChild(document.createElement('dialog'));
    const { container, link } = mount({ renderMessage: () => 'one' });
    window.append(container);
    show({ text: 'Saved', duration: Infinity });
    vi.advanceTimersByTime(100_000);
    // The Toaster is in a window that is closed, so the message goes to the page.
    expect(find('.lu-toaster__region').getBoundingClientRect().height).toBeGreaterThan(0);
    updateToaster(link, { renderMessage: () => 'two' });
    expect(texts()).toEqual(['two']);
  });

  test('follow the options of the Toaster from the first one they show', () => {
    vi.useFakeTimers();
    show('early');
    show('too');
    mount({ limit: 1, duration: 0 });
    expect(texts()).toEqual(['early']);
    vi.advanceTimersByTime(100_000);
    expect(texts()).toEqual(['early']);
  });

  test('go into the window on top, and stay on a page that loses their Toaster', async () => {
    const errors = vi.fn();
    window.addEventListener('error', errors);
    const { container } = mount();
    const outer = document.body.appendChild(document.createElement('dialog'));
    const inner = outer.appendChild(document.createElement('dialog'));
    outer.showModal();
    inner.showModal();
    show({ text: 'seen', duration: 0 });
    const region = find('.lu-toaster__region');
    expect(region.parentElement).toBe(inner);
    find('.lu-toaster__close').focus();
    // A window that opens without taking the focus does not take it from the messages either.
    const other = document.body.appendChild(document.createElement('dialog'));
    other.setAttribute('open', '');
    await settle();
    expect(document.activeElement).toBe(find('.lu-toaster__close'));
    other.remove();
    inner.close();
    outer.close();
    await settle();
    // The page of the Toaster is taken away before the component hears of it.
    container.remove();
    await settle();
    expect(region.parentElement).toBe(document.body);
    expect(region.matches(':popover-open')).toBe(true);
    window.removeEventListener('error', errors);
    expect(errors).not.toHaveBeenCalled();
  });

  test('have no accessibility violation', async () => {
    mount();
    show({ text: 'Saved', title: 'Done', action: { label: 'Undo', run: () => {} } });
    toast.error('Failed');
    // Once they have arrived, as they fade in.
    await Promise.all(document.getAnimations().map((animation) => animation.finished));
    const rules = { rules: { region: { enabled: false } } };
    expect((await axe.run(document.body, rules)).violations).toEqual([]);
  });
});

describe('messages and what surrounds them', () => {
  const links: ToasterLink[] = [];
  function mount(config: ToasterProps = {}) {
    const link: ToasterLink = {};
    links.push(link);
    mountToaster(link, document.body.appendChild(document.createElement('div')));
    updateToaster(link, config);
    return link;
  }

  beforeEach(rest);
  afterEach(() => {
    empty();
    links.splice(0).forEach(unmountToaster);
    // A message left in the queue by a failing test is drawn again here, to be closed.
    mount({ limit: 99 });
    empty();
    links.splice(0).forEach(unmountToaster);
    document.body.replaceChildren();
  });

  test('a second Enter on the close button does not run the action of the next message', async () => {
    mount({ duration: 0 });
    const run = vi.fn();
    toast('Saved');
    toast({ text: 'Appointment removed', action: { label: 'Undo', run } });
    find('.lu-toaster__close').focus();
    await userEvent.keyboard('{Enter}');
    await settle();
    await userEvent.keyboard('{Enter}');
    await settle();
    expect(run).not.toHaveBeenCalled();
  });

  test('the focus goes back to a field inside a shadow root', async () => {
    mount({ duration: 0 });
    const host = document.body.appendChild(document.createElement('div'));
    const shadow = host.attachShadow({ mode: 'open' });
    const field = shadow.appendChild(document.createElement('input'));
    toast('Saved');
    field.focus();
    find('.lu-toaster__close').focus();
    await userEvent.keyboard('{Escape}');
    await settle();
    expect(shadow.activeElement).toBe(field);

    // The Toaster in the same shadow root as a component with a field of its own.
    const component = shadow.appendChild(document.createElement('div'));
    const own = component
      .attachShadow({ mode: 'open' })
      .appendChild(document.createElement('input'));
    const link: ToasterLink = {};
    links.push(link);
    mountToaster(link, shadow.appendChild(document.createElement('div')));
    updateToaster(link, { duration: 0 });
    toast('Sent');
    document.body.appendChild(document.createElement('input')).focus();
    own.focus();
    shadow.querySelector<HTMLElement>('.lu-toaster__close')!.focus();
    await userEvent.keyboard('{Escape}');
    await settle();
    expect(shadow.activeElement).toBe(component);
  });

  test('messages go over a modal window of a shadow root that opens after them', async () => {
    mount();
    const host = document.body.appendChild(document.createElement('div'));
    const dialog = host
      .attachShadow({ mode: 'open' })
      .appendChild(document.createElement('dialog'));
    dialog.append(document.createElement('input'));
    toast('shown before', { duration: 0 });
    const region = find('.lu-toaster__region');
    dialog.showModal();
    await settle();
    await settle();
    expect(region.parentElement).toBe(dialog);
    dialog.close();
    await settle();
  });

  test('messages go over the modal window of a component added after them', async () => {
    mount();
    toast('shown before', { duration: 0 });
    const region = find('.lu-toaster__region');
    const host = document.createElement('div');
    const dialog = host
      .attachShadow({ mode: 'open' })
      .appendChild(document.createElement('dialog'));
    document.body.append(host);
    dialog.showModal();
    await settle();
    await settle();
    expect(region.parentElement).toBe(dialog);
    dialog.close();
    await settle();
  });

  test('an update with an undefined text does not write "undefined"', () => {
    mount();
    const saving = toast('Saving', { duration: 0 });
    saving.update({ title: 'Done', text: undefined, kind: undefined });
    expect(find('.lu-toaster__content').textContent).not.toContain('undefined');
  });

  test('a template that throws for one message does not stop the others', () => {
    mount({
      renderMessage: (message) => (message.data as { name: string }).name,
    });
    let thrown: unknown;
    // The failure of the template is reported to the page, which must not fail the run.
    const reported = (event: Event) => event.preventDefault();
    window.addEventListener('error', reported);
    onTestFinished(() => window.removeEventListener('error', reported));
    try {
      // Such as one sent by a part of the application that knows nothing of the template.
      toast.error('No data here');
    } catch (error) {
      thrown = error;
    }
    try {
      toast({ data: { name: 'Ana' } });
    } catch (error) {
      thrown = error;
    }
    expect(texts()).toContain('Ana');
    expect(thrown).toBeUndefined();
  });
});
