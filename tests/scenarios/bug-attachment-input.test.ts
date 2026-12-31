import { afterEach, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { createApp, h, nextTick, ref } from 'vue';
import { AttachmentInput as VueAttachmentInput } from '../../packages/vue/src/index';
import { photo } from '../../src/attachment-input/photo';
import type { UploadControl } from '../../src/attachment-input/types';
import { inSource, type Screen } from './entry-run';

const file = (name: string, size = 3, type = '') =>
  new File([new Uint8Array(size)], name, { type, lastModified: 1 });

async function choose(screen: Screen, ...files: File[]) {
  await userEvent.upload(screen.field, files);
  await screen.settle();
}
const names = (screen: Screen) =>
  screen.all('.lu-attachment-input__name').map((node) => node.textContent);
const wait = () => new Promise((resolve) => setTimeout(resolve, 100));

function server() {
  const calls: (UploadControl & { done(result: unknown): void })[] = [];
  return {
    calls,
    upload: (_: File, control: UploadControl) =>
      new Promise((done) => {
        calls.push({ ...control, done });
      }),
  };
}

inSource('bugs', 'AttachmentInput', (open) => {
  test('A: a saved file that cannot be removed is not replaced', async () => {
    const screen = await open({ value: [{ id: 1, name: 'signed.pdf', removable: false }] });
    await choose(screen, file('other.pdf'));
    expect(names(screen)).toContain('signed.pdf');
  });

  test('B: a read-only input still sends the files already chosen', async () => {
    const screen = await open({ multiple: true });
    await choose(screen, file('exam.pdf'));
    await screen.set({ readOnly: true });
    const sent = new FormData(screen.form).getAll('entry').map((item) => (item as File).name);
    expect(sent).toEqual(['exam.pdf']);
  });

  test('C: the focus stays when an upload above it ends', async () => {
    const api = server();
    const screen = await open({ multiple: true, upload: api.upload });
    await choose(screen, file('a'), file('b'));
    const cancel = screen.find<HTMLButtonElement>('[aria-label="Cancel: b"]');
    cancel.focus();
    api.calls[0].done('A');
    await screen.settle();
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Cancel: b');
  });

  test('D: removing the place keeps a transparent GIF transparent', async () => {
    // A 1x1 transparent GIF.
    const bytes = Uint8Array.from(
      atob('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'),
      (letter) => letter.charCodeAt(0),
    );
    const given = new File([bytes], 'logo.gif', { type: 'image/gif' });
    const prepared = await photo({ removeLocation: true }).prepare(given);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const context = canvas.getContext('2d')!;
    context.drawImage(await createImageBitmap(prepared.file), 0, 0);
    expect({
      type: prepared.file.type,
      alpha: context.getImageData(0, 0, 1, 1).data[3],
    }).toMatchObject({ alpha: 0 });
  });

  test('F: the button for an existing file follows the language', async () => {
    const real = window.matchMedia.bind(window);
    vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
      query === '(pointer: coarse)' ? ({ matches: true } as MediaQueryList) : real(query),
    );
    const screen = await open({ photo: photo({ camera: true }), locale: 'en-US' });
    await screen.set({ locale: 'pt-BR' });
    expect(screen.find('.lu-attachment-input__existing').textContent).toBe(
      screen.find('.lu-attachment-input__invite').textContent,
    );
  });

  test('H: a turned JPEG is delivered upright', async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 40;
    canvas.height = 20;
    const context = canvas.getContext('2d')!;
    context.fillStyle = 'red';
    context.fillRect(0, 0, 20, 20);
    context.fillStyle = 'blue';
    context.fillRect(20, 0, 20, 20);
    const blob = await new Promise<Blob>((done) =>
      canvas.toBlob((made) => done(made!), 'image/jpeg', 1),
    );
    const jpeg = new Uint8Array(await blob.arrayBuffer());
    // EXIF with orientation 6: turn a quarter to the right.
    const exif = [
      0xff, 0xe1, 0x00, 0x22, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00, 0x4d, 0x4d, 0x00, 0x2a, 0x00,
      0x00, 0x00, 0x08, 0x00, 0x01, 0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01, 0x00, 0x06,
      0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
    ];
    const given = new File(
      [new Uint8Array([...jpeg.slice(0, 2), ...exif, ...jpeg.slice(2)])],
      'turned.jpg',
      { type: 'image/jpeg' },
    );
    for (const options of [{ removeLocation: true }, { maxSide: 20 }]) {
      const prepared = await photo(options).prepare(given);
      const image = await createImageBitmap(prepared.file);
      canvas.width = image.width;
      canvas.height = image.height;
      context.drawImage(image, 0, 0);
      expect(image.height).toBe(image.width * 2);
      expect(context.getImageData(5, 2, 1, 1).data[0]).toBeGreaterThan(200);
      expect(context.getImageData(5, image.height - 3, 1, 1).data[2]).toBeGreaterThan(200);
    }
  });

  test('I: a very large photo is reduced', async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 12000;
    canvas.height = 9000;
    canvas.getContext('2d')!.fillRect(0, 0, 10, 10);
    const blob = await new Promise<Blob>((done) =>
      canvas.toBlob((made) => done(made!), 'image/jpeg'),
    );
    canvas.width = canvas.height = 1;
    const prepared = await photo({ removeLocation: true, maxSide: 2000 }).prepare(
      new File([blob], 'huge.jpg', { type: 'image/jpeg' }),
    );
    const image = await createImageBitmap(prepared.file);
    expect([image.width, image.height]).toEqual([2000, 1500]);
  }, 60000);

  test('J: removing with the keyboard does not report that the input was left', async () => {
    const onBlur = vi.fn();
    const screen = await open({ multiple: true, onBlur });
    await choose(screen, file('a'), file('b'));
    screen.find('[aria-label="Remove: a"]').focus();
    await screen.press('{Enter}');
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Remove: b');
    expect(onBlur).not.toHaveBeenCalled();
  });
});

let destroy = () => {};
afterEach(() => {
  destroy();
  destroy = () => {};
});

test('E: the Vue slot shows what changed in a saved file', async () => {
  const value = ref([{ id: 1, name: 'draft.pdf' }]);
  const app = createApp({
    render: () =>
      h(VueAttachmentInput, { value: value.value } as object, {
        item: ({ record }: { record: { name: string } }) => h('b', record.name),
      }),
  });
  app.mount(document.body.appendChild(document.createElement('div')));
  destroy = () => app.unmount();
  await wait();
  expect(document.querySelector('b')!.textContent).toBe('draft.pdf');
  value.value = [{ id: 1, name: 'signed.pdf' }];
  await nextTick();
  await wait();
  expect(document.querySelector('b')!.textContent).toBe('signed.pdf');
});

test('G: the Web Component draws again with a new renderItem', async () => {
  await import('../../output/webcomponent/src/index');
  const element = document.createElement('lu-attachment-input') as HTMLElement & {
    value: unknown;
    renderItem: (item: { name: string }) => string;
  };
  const label = (prefix: string) => (item: { name: string }) => prefix + item.name;
  element.value = [{ id: 1, name: 'a' }];
  element.renderItem = label('Document: ');
  document.body.append(element);
  destroy = () => element.remove();
  element.renderItem = label('Documento: ');
  await wait();
  expect(element.querySelector('li')!.textContent).toContain('Documento: a');
});
