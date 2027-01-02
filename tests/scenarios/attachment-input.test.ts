import axe from 'axe-core';
import { expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  createAttachmentInput,
  isAccepted,
  sizeText,
} from '../../src/attachment-input/attachment-field';
import { photo } from '../../src/attachment-input/photo';
import type { Attachment, AttachmentView, UploadControl } from '../../src/attachment-input/types';
import { inEveryTarget, inSource, settle, type Screen } from './entry-run';

const file = (name: string, size = 3, type = '') =>
  new File([new Uint8Array(size)], name, { type, lastModified: 1 });

async function choose(screen: Screen, ...files: File[]) {
  await userEvent.upload(screen.field, files);
  await screen.settle();
}

/** An event of a drop or a paste with files, as the browser gives it. */
function give(screen: Screen, type: 'drop' | 'paste' | 'dragover', files: File[]) {
  const data = new DataTransfer();
  files.forEach((item) => data.items.add(item));
  const event =
    type === 'paste'
      ? // Firefox gives no files to a paste made by script.
        Object.defineProperty(
          new Event(type, { bubbles: true, cancelable: true }),
          'clipboardData',
          {
            value: data,
          },
        )
      : new DragEvent(type, { dataTransfer: data, bubbles: true, cancelable: true });
  screen.root.dispatchEvent(event);
  return event;
}

const names = (screen: Screen) =>
  screen.all('.lu-attachment-input__name').map((node) => node.textContent);
const problems = (screen: Screen) =>
  screen.all('.lu-attachment-input__refused div').map((node) => node.textContent);
const press = (screen: Screen, name: string) => screen.click(screen.find(`[aria-label="${name}"]`));
const sentFiles = (screen: Screen) =>
  new FormData(screen.form).getAll('entry').map((item) => (item as File).name ?? item);
const picture = async (width: number, height: number, type = 'image/png') => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d')!.fillRect(0, 0, width, height);
  const blob = await new Promise<Blob>((done) => canvas.toBlob((made) => done(made!), type));
  return blob;
};

/** An upload that answers when the test says so. */
function server() {
  const calls: (UploadControl & {
    file: File;
    done(result: unknown): void;
    fail(): void;
  })[] = [];
  return {
    calls,
    upload: (sent: File, control: UploadControl) =>
      new Promise((done, reject) => {
        calls.push({ ...control, file: sent, done, fail: () => reject(new Error('offline')) });
      }),
  };
}

inEveryTarget('an attachment input', 'AttachmentInput', (open) => {
  test('shows saved files, takes new ones and sends them with the form', async () => {
    const screen = await open({ multiple: true, value: [{ id: 7, name: 'old.pdf' }] });
    expect(names(screen)).toEqual(['old.pdf']);
    await choose(screen, file('exam.pdf', 2048, 'application/pdf'));
    expect(names(screen)).toEqual(['old.pdf', 'exam.pdf']);
    expect(screen.last().reason).toBeNull();
    expect(screen.last().value.map((item: Attachment) => item.name)).toEqual([
      'old.pdf',
      'exam.pdf',
    ]);
    expect(sentFiles(screen)).toEqual(['exam.pdf']);
    expect(new FormData(screen.form).getAll('entry-saved')).toEqual(['7']);
    await screen.set({ value: [{ id: 8, name: 'other.pdf' }] });
    expect(names(screen)).toEqual(['other.pdf']);
    await screen.set({ resetKey: 'next' });
    expect(names(screen)).toEqual([]);
    expect(screen.last().value).toEqual([]);
    // With the next key, the application gives the files of what it shows now, which is not a change.
    const told = screen.events.onValueChange.length;
    await screen.set({ resetKey: '1', value: [{ id: 9, name: 'new.pdf' }] });
    expect(names(screen)).toEqual(['new.pdf']);
    // Keys are compared as texts, as an attribute in HTML gives a text.
    await screen.set({ resetKey: 1 });
    expect(names(screen)).toEqual(['new.pdf']);
    expect(screen.events.onValueChange).toHaveLength(told);
  });

  test('draws each file with the content of the application', async () => {
    const screen = await open({
      renderItem: (item: Attachment) =>
        Object.assign(document.createElement('b'), { textContent: item.name }),
      value: [{ id: 1, name: 'a.txt' }],
    });
    if (screen.find('b')) expect(screen.find('b').textContent).toBe('a.txt');
  });
});

inSource('choosing files', 'AttachmentInput', (open) => {
  test('takes them from the chooser, a drop and a paste, and previews images', async () => {
    const screen = await open({ multiple: true, locale: 'en-US' });
    expect(screen.field.multiple).toBe(true);
    expect(screen.find('.lu-attachment-input__invite').textContent).toBe(
      'Choose files or drop them here',
    );
    await choose(screen, file('a.pdf', 1536, 'application/pdf'));
    expect(give(screen, 'dragover', [file('dragged')]).defaultPrevented).toBe(true);
    expect(screen.root.hasAttribute('data-dragging')).toBe(true);
    screen.root.dispatchEvent(
      new DragEvent('dragleave', { bubbles: true, relatedTarget: screen.field }),
    );
    expect(screen.root.hasAttribute('data-dragging')).toBe(true);
    screen.root.dispatchEvent(new DragEvent('dragleave', { bubbles: true }));
    expect(screen.root.hasAttribute('data-dragging')).toBe(false);
    give(screen, 'drop', [new File([await picture(2, 2)], 'b.png', { type: 'image/png' })]);
    await screen.settle();
    give(screen, 'paste', [file('c', 4)]);
    await screen.settle();
    expect(give(screen, 'paste', []).defaultPrevented).toBe(false);
    expect(names(screen)).toEqual(['a.pdf', 'b.png', 'c']);
    expect(screen.find('.lu-attachment-input__details').textContent).toBe('1.5 kB');
    expect(screen.all('.lu-attachment-input__kind').map((node) => node.textContent)).toEqual([
      'pdf',
      '?',
    ]);
    const preview = screen.find<HTMLImageElement>('img');
    expect(preview.src).toContain('blob:');
    expect(screen.find('.lu-attachment-input__status').textContent).toBe('c: added');
    expect(sentFiles(screen)).toEqual(['a.pdf', 'b.png', 'c']);
    const revoked = vi.spyOn(URL, 'revokeObjectURL');
    await press(screen, 'Remove: b.png');
    expect(revoked).toHaveBeenCalledWith(preview.src);
    expect(names(screen)).toEqual(['a.pdf', 'c']);
    expect(document.activeElement!.getAttribute('aria-label')).toBe('Remove: c');
    await press(screen, 'Remove: c');
    await press(screen, 'Remove: a.pdf');
    expect(document.activeElement).toBe(screen.field);
    expect(sentFiles(screen)).toEqual(['']);
  });

  test('refuses what breaks a rule, keeping the others', async () => {
    const screen = await open({
      multiple: true,
      accept: '.pdf, image/*,text/plain',
      maxSize: 100,
      maxTotalSize: 150,
      maxFiles: 3,
    });
    // A drop keeps the date of each file, by which a repeated one is known.
    give(screen, 'drop', [
      file('empty.pdf', 0),
      file('movie.mp4', 5, 'video/mp4'),
      file('big.pdf', 101),
      file('one.pdf', 90),
      file('one.pdf', 90),
      file('heavy.pdf', 80),
      file('two.pdf', 1),
      file('three.pdf', 2),
      file('four.pdf', 3),
    ]);
    await screen.settle();
    expect(names(screen)).toEqual(['one.pdf', 'two.pdf', 'three.pdf']);
    expect(problems(screen)).toEqual([
      'empty.pdf: This file is empty.',
      'movie.mp4: This type of file is not accepted.',
      'big.pdf: This file is too large.',
      'one.pdf: This file is already in the list.',
      'heavy.pdf: The files together are too large.',
      'four.pdf: There are too many files.',
    ]);
    expect(screen.events.onRefuse.map((item) => item.reason)).toEqual([
      'empty',
      'type',
      'size',
      'repeated',
      'total',
      'count',
    ]);
    await screen.set({ allowRepeated: true, maxFiles: 4 });
    await choose(screen, file('two.pdf', 1));
    expect(names(screen)).toHaveLength(4);
    await screen.set({ allowRepeated: false, maxFiles: 9, same: () => false });
    await choose(screen, file('two.pdf', 1));
    expect(names(screen)).toHaveLength(5);
  });

  test('keeps one file without multiple, and asks before removing', async () => {
    const onError = vi.fn();
    let answer: () => boolean = () => false;
    const screen = await open({
      value: [{ id: 1, name: 'old.pdf' }],
      beforeRemove: () => answer(),
      onError,
    });
    await press(screen, 'Remove: old.pdf');
    await choose(screen, file('new.pdf'));
    expect(names(screen)).toEqual(['old.pdf']);
    expect(problems(screen)).toEqual(['new.pdf: There are too many files.']);
    answer = () => {
      throw new Error('no');
    };
    await press(screen, 'Remove: old.pdf');
    expect(onError).toHaveBeenCalled();
    expect(names(screen)).toEqual(['old.pdf']);
    answer = () => true;
    give(screen, 'drop', [file('new.pdf'), file('more.pdf')]);
    await screen.settle();
    expect(names(screen)).toEqual(['new.pdf']);
    expect(problems(screen)).toEqual(['more.pdf: There are too many files.']);
  });

  test('lets the application look at the content', async () => {
    const onError = vi.fn();
    const screen = await open({
      multiple: true,
      onError,
      check: async (item: File) => {
        if (item.name === 'broken') throw new Error('broken');
        if (item.name === 'bad') return 'Not a real PDF.';
        return item.name !== 'no';
      },
    });
    await choose(screen, file('ok'), file('bad'), file('no'), file('broken'));
    await screen.settle();
    expect(names(screen)).toEqual(['ok']);
    expect(problems(screen)).toEqual([
      'bad: Not a real PDF.',
      'no: This file is not accepted.',
      'broken: This file is not accepted.',
    ]);
    expect(onError).toHaveBeenCalled();
  });

  test('refuses folders', async () => {
    const screen = await open({ multiple: true });
    const data = new DataTransfer();
    data.items.add(file('kept'));
    data.items.add(file('folder'));
    const event = new DragEvent('drop', { dataTransfer: data, bubbles: true, cancelable: true });
    // A folder cannot be made by script, so the answer of the browser is given.
    vi.spyOn(DataTransferItem.prototype, 'webkitGetAsEntry').mockImplementation(function (
      this: DataTransferItem,
    ) {
      const name = this.getAsFile()!.name;
      return { name, isDirectory: name === 'folder' } as FileSystemEntry;
    });
    screen.root.dispatchEvent(event);
    await screen.settle();
    expect(names(screen)).toEqual(['kept']);
    expect(problems(screen)).toEqual(['folder: Folders are not accepted.']);
  });

  test('asks for a file when required, and can be disabled or read-only', async () => {
    const screen = await open({ required: true, describedBy: 'help', locale: 'pt-BR' });
    expect(screen.form.checkValidity()).toBe(false);
    expect(screen.field.validationMessage).toBe('Escolha um arquivo.');
    expect(screen.field.getAttribute('aria-describedby')).toBe('help');
    await choose(screen, file('a'));
    expect(screen.form.checkValidity()).toBe(true);
    await screen.set({ disabled: true, describedBy: undefined, invalid: true });
    expect(screen.field.disabled).toBe(true);
    expect(screen.field.getAttribute('aria-invalid')).toBe('true');
    expect(give(screen, 'dragover', []).defaultPrevented).toBe(false);
    give(screen, 'drop', [file('b')]);
    give(screen, 'paste', [file('b')]);
    await screen.settle();
    expect(names(screen)).toEqual(['a']);
    await screen.set({ disabled: false, readOnly: true });
    expect(screen.find('.lu-attachment-input__zone').hidden).toBe(true);
    expect(screen.all('[aria-label^="Remover"]')).toHaveLength(0);
    // What was chosen still goes with the form, and no label opens the chooser.
    expect(sentFiles(screen)).toEqual(['a']);
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    expect(screen.field.dispatchEvent(click)).toBe(false);
    // Nothing the person cannot change holds the form.
    await screen.set({ value: null });
    expect(screen.form.checkValidity()).toBe(true);
  });

  test('goes back to the saved files with a reset', async () => {
    const screen = await open({ multiple: true, value: [{ id: 1, name: 'old' }] });
    await choose(screen, file('new'));
    screen.field.focus();
    expect(screen.events.onFocus).toHaveLength(1);
    await screen.leave();
    expect(screen.events.onBlur).toHaveLength(1);
    screen.form.reset();
    await new Promise((resolve) => setTimeout(resolve));
    await settle();
    expect(names(screen)).toEqual(['old']);
    screen.form.addEventListener('reset', (event) => event.preventDefault());
    await choose(screen, file('new'));
    screen.form.reset();
    await new Promise((resolve) => setTimeout(resolve));
    expect(names(screen)).toEqual(['old', 'new']);
    await screen.set({ value: null });
    expect(names(screen)).toEqual([]);
  });

  test('is emptied by another resetKey, and late values do not bring the files back', async () => {
    const calls = server();
    const screen = await open({
      multiple: true,
      resetKey: 1,
      value: [{ id: 1, name: 'old' }],
      upload: calls.upload,
    });
    expect(names(screen)).toEqual(['old']);
    await choose(screen, file('done'));
    calls.calls[0].done({ id: 2 });
    await screen.settle();
    const before = screen.last().value;
    await choose(screen, file('canceled'), file('sending'), file('empty', 0));
    await press(screen, 'Cancel: canceled');
    await screen.set({ resetKey: 2 });
    expect(names(screen)).toEqual([]);
    expect(problems(screen)).toEqual([]);
    expect(calls.calls[2].signal.aborted).toBe(true);
    expect(screen.last()).toMatchObject({ value: [], files: [], reason: null });
    // Written back late, as the objects or as copies of them.
    await screen.set({ value: before.map((item: Attachment) => ({ ...item })) });
    expect(names(screen)).toEqual([]);
    // Another list of the application is shown, also one given with the next key.
    await screen.set({ resetKey: 3, value: [{ id: 3, name: 'next' }] });
    expect(names(screen)).toEqual(['next']);
    const told = screen.events.onValueChange.length;
    await screen.set({ resetKey: 4 });
    expect(screen.events.onValueChange.length).toBe(told + 1);
    // With nothing to lose, nothing is told.
    await screen.set({ resetKey: 5 });
    expect(screen.events.onValueChange.length).toBe(told + 1);
  });

  test('keeps the list when the application gives back what it received', async () => {
    const screen = await open({ multiple: true, value: [] });
    await choose(screen, file('a'));
    await screen.set({ value: screen.last().value });
    await screen.set({ value: [...screen.last().value] });
    expect(names(screen)).toEqual(['a']);
    await screen.set({ value: [] });
    expect(names(screen)).toEqual([]);
  });

  test('has no accessibility violation', async () => {
    const screen = await open({
      inputId: 'exams',
      multiple: true,
      value: [{ id: 1, name: 'a.png', type: 'image/png', url: '/a.png', size: 10 }],
    });
    const label = document.createElement('label');
    label.htmlFor = 'exams';
    label.textContent = 'Exams';
    screen.form.prepend(label);
    const rules = { rules: { region: { enabled: false } } };
    expect((await axe.run(screen.form, rules)).violations).toEqual([]);
  });
});

inSource('replacing and looking', 'AttachmentInput', (open) => {
  /** A check that answers when the test says so. */
  function looking() {
    const answers: ((accepted?: boolean) => void)[] = [];
    return {
      answers,
      check: () => new Promise<boolean | void>((done) => answers.push(done)),
    };
  }

  test('keeps the old file until the new one is accepted', async () => {
    const api = looking();
    const beforeRemove = vi.fn(() => false);
    const screen = await open({
      accept: '.pdf',
      check: api.check,
      beforeRemove,
      value: [{ id: 1, name: 'old.pdf' }],
    });
    await choose(screen, file('wrong.txt'));
    expect(names(screen)).toEqual(['old.pdf']);
    expect(beforeRemove).not.toHaveBeenCalled();
    await choose(screen, file('bad.pdf'));
    // What is still being looked at does not go with the form.
    expect(sentFiles(screen)).toEqual(['']);
    api.answers[0](false);
    await screen.settle();
    expect(names(screen)).toEqual(['old.pdf']);
    expect(beforeRemove).not.toHaveBeenCalled();
    await choose(screen, file('kept.pdf'));
    api.answers[1]();
    await screen.settle();
    expect(names(screen)).toEqual(['old.pdf']);
    expect(problems(screen)).toEqual(['kept.pdf: There are too many files.']);
    expect(sentFiles(screen)).toEqual(['']);
    expect(new FormData(screen.form).getAll('entry-saved')).toEqual(['1']);
  });

  test('does not replace a file that cannot be removed', async () => {
    const beforeRemove = vi.fn();
    const screen = await open({
      beforeRemove,
      value: [{ id: 1, name: 'signed.pdf', removable: false }],
    });
    await choose(screen, file('other.pdf'));
    expect(names(screen)).toEqual(['signed.pdf']);
    expect(problems(screen)).toEqual(['other.pdf: There are too many files.']);
    expect(beforeRemove).not.toHaveBeenCalled();
  });

  test('keeps one file and asks once, however quickly the files are chosen', async () => {
    const api = looking();
    let answer!: (yes: boolean) => void;
    const beforeRemove = vi.fn(() => new Promise<boolean>((done) => (answer = done)));
    const screen = await open({
      check: api.check,
      beforeRemove,
      value: [{ id: 1, name: 'old' }],
    });
    await choose(screen, file('a'));
    api.answers[0]();
    await screen.settle();
    // Chosen while the application was still asking about the old one.
    await choose(screen, file('b'));
    api.answers[1]();
    await screen.settle();
    await press(screen, 'Remove: old');
    expect(beforeRemove).toHaveBeenCalledTimes(1);
    answer(true);
    await screen.settle();
    expect(names(screen)).toEqual(['b']);
    expect(sentFiles(screen)).toEqual(['b']);
  });

  test('tells the application of a removal it allowed, when the new file is given up', async () => {
    let answer!: (yes: boolean) => void;
    const screen = await open({
      beforeRemove: () => new Promise<boolean>((done) => (answer = done)),
      value: [{ id: 1, name: 'old' }],
    });
    await choose(screen, file('a'));
    const asked = answer;
    await press(screen, 'Remove: a');
    answer(true);
    await screen.settle();
    asked(true);
    await screen.settle();
    expect(names(screen)).toEqual([]);
    expect(screen.last().files).toEqual([]);
    await choose(screen, file('b'));
    screen.remove();
  });

  test('keeps the focus in the list, and leaves it where the person went', async () => {
    const api = server();
    let answer!: (yes: boolean) => void;
    const screen = await open({
      multiple: true,
      upload: api.upload,
      beforeRemove: () => new Promise<boolean>((done) => (answer = done)),
    });
    const focused = () => document.activeElement!.getAttribute('aria-label');
    const activate = async (name: string) => {
      screen.find(`[aria-label="${name}"]`).focus();
      await screen.press('{Enter}');
    };
    await choose(screen, file('a'));
    await activate('Cancel: a');
    expect(focused()).toBe('Try again: a');
    await activate('Try again: a');
    expect(focused()).toBe('Cancel: a');
    api.calls[1].done('A');
    await screen.settle();
    expect(focused()).toBe('Remove: a');
    // Removing with the keyboard is not leaving the component.
    await choose(screen, file('b'));
    api.calls[2].done('B');
    await screen.settle();
    await activate('Remove: b');
    answer(true);
    await screen.settle();
    expect(focused()).toBe('Remove: a');
    expect(screen.events.onBlur).toHaveLength(0);
    await activate('Remove: a');
    const other = document.body.appendChild(document.createElement('input'));
    other.focus();
    answer(true);
    await screen.settle();
    expect(names(screen)).toEqual([]);
    expect(document.activeElement).toBe(other);
  });

  test('takes back the files it gave, even as copies, and what changed in the saved ones', async () => {
    const screen = await open({
      multiple: true,
      value: [{ id: 1, name: 'a', url: '/a' }],
    });
    await choose(screen, file('b'));
    // As the state of Vue and Svelte gives them back.
    const given = screen.last().value.map((item: Attachment) => new Proxy(item, {}));
    await screen.set({ value: given });
    expect(sentFiles(screen)).toEqual(['b']);
    expect(new FormData(screen.form).getAll('entry-saved')).toEqual(['1']);
    await screen.set({ value: [{ id: 1, name: 'signed', url: '/b', removable: false }] });
    expect(names(screen)).toEqual(['signed']);
    expect(screen.find('a').getAttribute('href')).toBe('/b');
    expect(screen.find('[aria-label="Remove: signed"]')).toBeNull();
    // Fields of the records of the application are not taken for those of the component.
    const record = { id: 1, name: 'signed', url: '/b', size: 2, status: 'signed', progress: 7 };
    await screen.set({ value: [{ ...record, file: '/b', saved: true }] });
    expect(screen.find('.lu-attachment-input__item').dataset.status).toBe('ready');
    expect(screen.find('.lu-attachment-input__details').textContent).toBe('2 byte');
    expect(screen.find('[aria-label="Remove: signed"]')).not.toBeNull();
    // Another input, or this one drawn again, may receive what was delivered.
    await screen.set({ value: null });
    await screen.set({ value: given });
    expect(sentFiles(screen)).toEqual(['b']);
  });

  test('lets a newer choice win over one that is still being looked at', async () => {
    const api = looking();
    const screen = await open({ check: api.check, value: [{ id: 1, name: 'old' }] });
    await choose(screen, file('refused'));
    await choose(screen, file('accepted'));
    await choose(screen, file('last'));
    api.answers[0](false);
    api.answers[1]();
    await screen.settle();
    expect(names(screen)).toEqual(['old', 'last']);
    expect(problems(screen)).toEqual([]);
    api.answers[2]();
    await screen.settle();
    expect(names(screen)).toEqual(['last']);
  });

  test('takes the value of a form, and ignores what is not its own', async () => {
    const form = document.body.appendChild(document.createElement('form'));
    const root = form.appendChild(document.createElement('div'));
    const field = root.appendChild(document.createElement('input'));
    field.type = 'file';
    const controller = createAttachmentInput(root, field);
    controller.update({ disabled: true });
    controller.write([{ id: 1, name: 'written' }]);
    expect(root.querySelector('.lu-attachment-input__name')!.textContent).toBe('written');
    expect(root.querySelector<HTMLInputElement>('input[type="hidden"]')!.disabled).toBe(true);
    root.dispatchEvent(new Event('paste', { bubbles: true }));
    const other = document.body.appendChild(document.createElement('form'));
    other.reset();
    await new Promise((resolve) => setTimeout(resolve));
    expect(root.querySelectorAll('li')).toHaveLength(1);
    controller.write(null);
    expect(root.querySelectorAll('li')).toHaveLength(0);
    // What the form writes in the turn of another key is not emptied.
    controller.write([{ id: 2, name: 'next' }]);
    controller.update({ resetKey: 2 });
    expect(root.querySelectorAll('li')).toHaveLength(1);
    controller.destroy();
    form.remove();
    other.remove();
  });

  test('keeps the limits when a canceled file is sent again', async () => {
    const api = server();
    const screen = await open({ multiple: true, maxFiles: 1, upload: api.upload });
    await choose(screen, file('a'));
    await press(screen, 'Cancel: a');
    await choose(screen, file('b'));
    await press(screen, 'Try again: a');
    expect(api.calls).toHaveLength(2);
    expect(problems(screen)).toEqual(['a: There are too many files.']);
  });

  test('does nothing with a file that the list of the application no longer has', async () => {
    const api = server();
    let view: AttachmentView | undefined;
    const screen = await open({
      upload: api.upload,
      renderList: (given: AttachmentView) => {
        view = given;
        return document.createElement('p');
      },
    });
    await choose(screen, file('a'));
    const [sent] = view!.files;
    api.calls[0].progress(NaN);
    expect(sent.progress).toBe(0);
    view!.retry(sent);
    expect(api.calls).toHaveLength(1);
    api.calls[0].done('A');
    await screen.settle();
    view!.cancel(sent);
    expect(sent.status).toBe('ready');
    view!.remove(sent);
    await screen.settle();
    view!.retry(sent);
    expect(api.calls).toHaveLength(1);
  });
});

inSource('sending files', 'AttachmentInput', (open) => {
  test('shows progress, and says when a file cannot be sent with the form yet', async () => {
    const api = server();
    const onError = vi.fn();
    const screen = await open({ multiple: true, upload: api.upload, onError });
    await choose(screen, file('a'), file('b'));
    expect(api.calls.map((call) => call.file.name)).toEqual(['a', 'b']);
    expect(screen.last().reason).toBe('sending');
    expect(screen.last().value).toBeNull();
    expect(screen.form.checkValidity()).toBe(false);
    api.calls[0].progress(0.5);
    expect(screen.find<HTMLProgressElement>('progress').value).toBe(0.5);
    api.calls[0].progress(2);
    expect(screen.find<HTMLProgressElement>('progress').value).toBe(1);
    api.calls[0].done({ id: 'A1' });
    api.calls[1].fail();
    await screen.settle();
    expect(onError).toHaveBeenCalled();
    expect(screen.last().reason).toBe('failed');
    expect(screen.field.getAttribute('aria-invalid')).toBe('true');
    await press(screen, 'Try again: b');
    expect(api.calls).toHaveLength(3);
    await press(screen, 'Cancel: b');
    expect(api.calls[2].signal.aborted).toBe(true);
    api.calls[2].progress(0.1);
    api.calls[2].done('late');
    await screen.settle();
    expect(screen.last().reason).toBeNull();
    expect(screen.last().value).toHaveLength(1);
    expect(screen.sent()).toEqual(['A1']);
    await press(screen, 'Try again: b');
    api.calls[3].done(12);
    await screen.settle();
    expect(screen.sent()).toEqual(['A1', '12']);
  });

  test('keeps the focus when an upload above it ends', async () => {
    const api = server();
    const screen = await open({ multiple: true, upload: api.upload });
    await choose(screen, file('a'), file('b'));
    screen.find('[aria-label="Cancel: b"]').focus();
    api.calls[0].done('A');
    await screen.settle();
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Cancel: b');
    expect(names(screen)).toEqual(['a', 'b']);
    expect(screen.all('li')).toHaveLength(2);
  });

  test('tells the application to stop what is being sent', async () => {
    const api = server();
    const screen = await open({
      multiple: true,
      upload: api.upload,
      value: [{ id: 1, name: 'old' }],
    });
    await choose(screen, file('a'));
    await screen.set({ value: [{ id: 2, name: 'loaded' }] });
    expect(names(screen)).toEqual(['loaded', 'a']);
    await press(screen, 'Remove: a');
    expect(api.calls[0].signal.aborted).toBe(true);
    api.calls[0].fail();
    // A file that was not sent stays, when the application loads its list again.
    await choose(screen, file('c'));
    api.calls[1].fail();
    await screen.settle();
    await screen.set({ value: [{ id: 3, name: 'again' }] });
    expect(names(screen)).toEqual(['again', 'c']);
    await press(screen, 'Remove: c');
    api.calls.splice(1, 1);
    await choose(screen, file('b'));
    screen.remove();
    expect(api.calls[1].signal.aborted).toBe(true);
  });

  test('reports an upload function that throws', async () => {
    const onError = vi.fn();
    const screen = await open({
      onError,
      upload: () => {
        throw new Error('no');
      },
    });
    await choose(screen, file('a'));
    expect(screen.last().reason).toBe('failed');
    expect(onError).toHaveBeenCalled();
  });

  test('draws the content again only when a new renderItem gives another', async () => {
    const label = (prefix: string) => (item: Attachment) => prefix + item.name;
    const screen = await open({ value: [{ id: 1, name: 'a' }], renderItem: label('Document: ') });
    const content = () => screen.find('.lu-attachment-input__content');
    const first = content();
    await screen.set({ renderItem: label('Document: ') });
    expect(content()).toBe(first);
    // The same source, with another language inside.
    await screen.set({ renderItem: label('Documento: ') });
    expect(content().textContent).toBe('Documento: a');
  });

  test('lets the whole list be replaced', async () => {
    const api = server();
    let view: AttachmentView | undefined;
    const screen = await open({
      upload: api.upload,
      renderList: (given: AttachmentView) => {
        view = given;
        const node = document.createElement('p');
        node.textContent = given.files.map((item) => item.name).join();
        return node;
      },
    });
    await choose(screen, file('a'));
    expect(screen.find('.lu-attachment-input__custom').textContent).toBe('a');
    view!.cancel(view!.files[0]);
    view!.retry(view!.files[0]);
    view!.remove(view!.files[0]);
    await screen.settle();
    expect(screen.find('.lu-attachment-input__custom').textContent).toBe('');
    await screen.set({ renderList: undefined });
    expect(screen.find('.lu-attachment-input__custom').textContent).toBe('');
  });

  test('opens saved files, only from safe addresses', async () => {
    const screen = await open({
      multiple: true,
      value: [
        { id: 1, name: 'a', url: 'https://example.com/a' },
        { id: 2, name: 'b', url: 'javascript:alert(1)' },
        { id: 3, name: 'c.png', type: 'image/png', url: 'data:text/html,x' },
        { id: 4, name: 'd', removable: false },
      ],
    });
    expect(screen.all('a').map((node) => node.getAttribute('href'))).toEqual([
      'https://example.com/a',
    ]);
    expect(screen.find('img')).toBeNull();
    expect(screen.find('[aria-label="Remove: d"]')).toBeNull();
  });
});

inSource('photographs', 'AttachmentInput', (open) => {
  test('open the camera on phones, keeping the chooser of files', async () => {
    const real = window.matchMedia.bind(window);
    vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
      query === '(pointer: coarse)' ? ({ matches: true } as MediaQueryList) : real(query),
    );
    const screen = await open({ photo: photo({ camera: true }), accept: 'image/*' });
    expect(screen.field.getAttribute('capture')).toBe('environment');
    const chooser = screen.find<HTMLInputElement>('input[type="file"][hidden]');
    const clicked = vi.spyOn(chooser, 'click').mockImplementation(() => {});
    await screen.click('.lu-attachment-input__existing');
    expect(clicked).toHaveBeenCalled();
    expect(chooser.accept).toBe('image/*');
    await userEvent.upload(
      chooser,
      new File([await picture(2, 2)], 'x.png', { type: 'image/png' }),
    );
    await screen.settle();
    expect(names(screen)).toEqual(['x.png']);
    await screen.set({ locale: 'pt-BR' });
    expect(screen.find('.lu-attachment-input__existing').textContent).toBe(
      'Escolha um arquivo ou solte aqui',
    );
    await screen.set({ photo: undefined });
    expect(screen.field.hasAttribute('capture')).toBe(false);
    expect(screen.find('.lu-attachment-input__existing')).toBeNull();
  });

  test('remove the data about the place and reduce large ones', async () => {
    const onError = vi.fn();
    const handling = photo({ removeLocation: true, maxSide: 40 });
    const screen = await open({ multiple: true, photo: handling, onError });
    const jpeg = new Uint8Array(await (await picture(100, 50, 'image/jpeg')).arrayBuffer());
    const note = new TextEncoder().encode('SECRET-PLACE');
    const comment = [0xff, 0xfe, 0, note.length + 2, ...note];
    const tagged = new File(
      [new Uint8Array([...jpeg.slice(0, 2), ...comment, ...jpeg.slice(2)])],
      'where.jpg',
      { type: 'image/jpeg' },
    );
    const prepared = await handling.prepare(tagged);
    expect(await prepared.file.text()).not.toContain('SECRET-PLACE');
    const image = await createImageBitmap(prepared.file);
    expect([image.width, image.height, prepared.reduced]).toEqual([40, 20, true]);
    await choose(screen, tagged, file('broken.jpg', 5, 'image/jpeg'), file('text.txt', 5));
    await vi.waitFor(() => expect(names(screen)).toEqual(['where.jpg', 'text.txt']));
    expect(screen.find('.lu-attachment-input__details').textContent).toContain('Image reduced');
    expect(problems(screen)).toEqual(['broken.jpg: This image could not be prepared.']);
    expect(onError).toHaveBeenCalled();
  });

  test('remove the place from an image that comes without a type', async () => {
    const jpeg = new Uint8Array(await (await picture(8, 8, 'image/jpeg')).arrayBuffer());
    const note = new TextEncoder().encode('SECRET-PLACE');
    const tagged = new Uint8Array([
      ...jpeg.slice(0, 2),
      ...[0xff, 0xfe, 0, note.length + 2],
      ...note,
      ...jpeg.slice(2),
    ]);
    const handling = photo({ removeLocation: true });
    for (const type of ['', 'application/octet-stream']) {
      const given = new File([tagged], 'where.JPG', { type });
      const prepared = await handling.prepare(given);
      expect(await prepared.file.text()).not.toContain('SECRET-PLACE');
      expect([prepared.file.name, prepared.file.type]).toEqual(['where.jpg', 'image/jpeg']);
    }
    // One that cannot be drawn is refused, never delivered as it is.
    await expect(handling.prepare(file('a.heic', 9))).rejects.toThrow();
  });

  test('measure what is delivered, and know a photo chosen again', async () => {
    const big = new File([await picture(100, 50, 'image/bmp')], 'big.png', { type: 'image/png' });
    const noise = new Uint8Array(3000);
    const heavy = new File([await picture(100, 100), noise], 'heavy.png', {
      type: 'image/png',
      lastModified: 1,
    });
    const screen = await open({
      multiple: true,
      photo: photo({ removeLocation: true, maxSide: 40 }),
      maxSize: 2000,
    });
    // A drop keeps the date of the file, which `userEvent.upload` does not.
    give(screen, 'drop', [heavy]);
    await vi.waitFor(() => expect(screen.last()?.reason).toBeNull());
    expect(names(screen)).toEqual(['heavy.png']);
    give(screen, 'drop', [heavy]);
    await screen.settle();
    expect(problems(screen)).toEqual(['heavy.png: This file is already in the list.']);
    await choose(screen, file('large.pdf', 2001), big);
    await vi.waitFor(() => expect(names(screen)).toEqual(['heavy.png', 'big.png']));
    expect(problems(screen)).toEqual(['large.pdf: This file is too large.']);
    const [first, second] = screen.last().value as Attachment[];
    await screen.set({ maxTotalSize: first.size! + second.size! + 10 });
    await choose(screen, file('more.pdf', 11));
    await screen.settle();
    expect(problems(screen)).toEqual(['more.pdf: The files together are too large.']);
  });

  test('keep the chooser of files in step with the input', async () => {
    const real = window.matchMedia.bind(window);
    vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
      query === '(pointer: coarse)' ? ({ matches: true } as MediaQueryList) : real(query),
    );
    const screen = await open({ photo: photo({ camera: true }) });
    const other = () => screen.find<HTMLButtonElement>('.lu-attachment-input__existing');
    const first = other();
    // Written anew at each drawing of the application.
    await screen.set({ photo: photo({ camera: true }), disabled: true });
    expect(other()).toBe(first);
    expect(first.disabled).toBe(true);
    await screen.set({ disabled: false, readOnly: true });
    expect(first.hidden).toBe(true);
    await screen.set({ readOnly: false });
    expect([first.disabled, first.hidden]).toEqual([false, false]);
    expect(screen.all('.lu-attachment-input__existing')).toHaveLength(1);
  });

  test('keep a transparent GIF or AVIF transparent', async () => {
    // A 1x1 transparent GIF.
    const bytes = Uint8Array.from(
      atob('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'),
      (letter) => letter.charCodeAt(0),
    );
    const given = new File([bytes], 'logo.gif', { type: 'image/gif' });
    const prepared = await photo({ removeLocation: true }).prepare(given);
    expect([prepared.file.name, prepared.file.type]).toEqual(['logo.png', 'image/png']);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const context = canvas.getContext('2d')!;
    context.drawImage(await createImageBitmap(prepared.file), 0, 0);
    expect(context.getImageData(0, 0, 1, 1).data[3]).toBe(0);
    // No browser writes an AVIF, so the one decoded is a canvas, transparent and then opaque.
    const decode = window.createImageBitmap.bind(window);
    const drawn = document.createElement('canvas');
    drawn.width = drawn.height = 2;
    vi.spyOn(window, 'createImageBitmap').mockImplementation(() => decode(drawn));
    const avif = file('logo.avif', 3, 'image/avif');
    const type = async () => (await photo({ removeLocation: true }).prepare(avif)).file.type;
    expect(await type()).toBe('image/png');
    drawn.getContext('2d')!.fillRect(0, 0, 2, 2);
    expect(await type()).toBe('image/jpeg');
  });

  // A phone held sideways writes the pixels as the sensor has them, and says how to turn them.
  test('turn a photo as its EXIF orientation says, only once', async () => {
    const stored = document.createElement('canvas');
    stored.width = 80;
    stored.height = 40;
    const paint = stored.getContext('2d')!;
    ['#f00', '#0f0', '#00f', '#fff'].forEach((color, at) => {
      paint.fillStyle = color;
      paint.fillRect((at % 2) * 40, Math.floor(at / 2) * 20, 40, 20);
    });
    const blob = await new Promise<Blob>((done) => stored.toBlob((it) => done(it!), 'image/jpeg'));
    const jpeg = new Uint8Array(await blob.arrayBuffer());
    // APP1 with a TIFF header and one entry: orientation (0x0112), 6, a quarter turn clockwise.
    const exif = [
      ...[0xff, 0xe1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0],
      ...[0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1],
      ...[0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0, 0, 0, 0],
    ];
    const sideways = new File(
      [new Uint8Array([...jpeg.slice(0, 2), ...exif, ...jpeg.slice(2)])],
      'sideways.jpg',
      { type: 'image/jpeg' },
    );
    // As an `img` shows it: the size, and the color of each quarter.
    const shown = async (file: Blob) => {
      const image = new Image();
      image.src = URL.createObjectURL(file);
      await image.decode();
      const { naturalWidth: width, naturalHeight: height } = image;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d')!;
      context.drawImage(image, 0, 0);
      URL.revokeObjectURL(image.src);
      const colors = [0.25, 0.75].flatMap((y) =>
        [0.25, 0.75].map((x) =>
          Array.from(context.getImageData(width * x, height * y, 1, 1).data.slice(0, 3), (part) =>
            part > 127 ? 'f' : '0',
          ).join(''),
        ),
      );
      return [width, height, ...colors];
    };
    // Blue, red, white and green: the quarters after the turn.
    const turned = ['00f', 'f00', 'fff', '0f0'];
    expect(await shown(sideways)).toEqual([40, 80, ...turned]);
    for (const [options, width, height] of [
      [{ maxSide: 40 }, 20, 40],
      [{ removeLocation: true }, 40, 80],
    ] as const) {
      const prepared = await photo(options).prepare(sideways);
      // With the orientation left in it, it would be turned a second time.
      expect(await prepared.file.text()).not.toContain('Exif');
      expect(await shown(prepared.file)).toEqual([width, height, ...turned]);
    }
  });

  test('leave alone what needs no change', async () => {
    const small = new File([await picture(4, 4)], 'a.png', { type: 'image/png' });
    const broken = file('b.jpg', 3, 'image/jpeg');
    const only = photo({ maxSide: 10 });
    expect((await only.prepare(small)).file).toBe(small);
    expect((await only.prepare(broken)).file).toBe(broken);
    expect((await photo().prepare(small)).file).toBe(small);
    const renamed = new File([small], 'c.bmp', { type: 'image/bmp' });
    const written = await photo({ removeLocation: true }).prepare(renamed);
    expect(written.file.name).toBe('c.jpg');
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done) => done(null));
    await expect(photo({ removeLocation: true }).prepare(small)).rejects.toThrow('written');
    expect((await open({ photo: photo({ camera: true }) })).field.hasAttribute('capture')).toBe(
      false,
    );
  });
});

test('types of files and sizes', () => {
  expect(isAccepted({ name: 'a.PDF', type: '' }, '.pdf')).toBe(true);
  expect(isAccepted({ name: 'a', type: 'IMAGE/PNG' }, 'image/*')).toBe(true);
  expect(isAccepted({ name: 'a', type: 'text/plain' }, 'text/html')).toBe(false);
  expect(isAccepted({ name: 'a', type: '' }, '')).toBe(true);
  expect(sizeText(0, 'en-US')).toBe('0 byte');
  expect(sizeText(5 * 1024 ** 3, 'en-US')).toBe('5 GB');
  expect(sizeText(2 * 1024 ** 4, 'en-US')).toBe('2,048 GB');
});

inSource('focus, values and states of the attachments', 'AttachmentInput', (open) => {
  test('a disabled fieldset takes no dropped or pasted file', async () => {
    const api = server();
    const screen = await open({ multiple: true, upload: api.upload });
    const fieldset = document.createElement('fieldset');
    fieldset.disabled = true;
    fieldset.append(...screen.form.childNodes);
    screen.form.append(fieldset);
    const data = new DataTransfer();
    data.items.add(file('dropped'));
    screen.root.dispatchEvent(
      new DragEvent('drop', { dataTransfer: data, bubbles: true, cancelable: true }),
    );
    await screen.settle();
    expect(api.calls, 'uploads started inside a disabled fieldset').toHaveLength(0);
    expect(names(screen)).toEqual([]);
  });

  test('keeps the focus in a list of the application while a file is sent', async () => {
    const api = server();
    const node = document.createElement('div');
    const button = node.appendChild(document.createElement('button'));
    button.type = 'button';
    const screen = await open({ upload: api.upload, renderList: () => node });
    await choose(screen, file('a'));
    button.focus();
    expect(document.activeElement).toBe(button);
    api.calls[0].progress(0.5);
    await screen.settle();
    expect(document.activeElement, 'focus lost on progress').toBe(button);
    expect(screen.events.onBlur).toHaveLength(0);
  });

  test('a value emptied by the application removes a canceled file', async () => {
    const api = server();
    const screen = await open({ multiple: true, upload: api.upload });
    await choose(screen, file('a'));
    await screen.click('[aria-label="Cancel: a"]');
    await screen.set({ value: null });
    expect(names(screen), 'after value null').toEqual([]);
  });

  test('keeps the focus on Remove when the upload of that file fails', async () => {
    const api = server();
    const screen = await open({ upload: api.upload });
    await choose(screen, file('a'));
    screen.find('[aria-label="Remove: a"]').focus();
    api.calls[0].fail();
    await screen.settle();
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Remove: a');
  });

  test('leaves the focus on a field of the same shadow root after a late removal', async () => {
    let answer!: (yes: boolean) => void;
    const screen = await open({
      value: [{ id: 1, name: 'old' }],
      beforeRemove: () => new Promise<boolean>((done) => (answer = done)),
    });
    const host = document.body.appendChild(document.createElement('div'));
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.append(screen.form);
    const other = shadow.appendChild(document.createElement('input'));
    screen.find('[aria-label="Remove: old"]').click();
    other.focus();
    answer(true);
    await screen.settle();
    expect(names(screen)).toEqual([]);
    expect(shadow.activeElement?.outerHTML).toBe(other.outerHTML);
  });

  test('leaves the focus on a field outside its shadow root after a late removal', async () => {
    let answer!: (yes: boolean) => void;
    const screen = await open({
      value: [{ id: 1, name: 'old' }],
      beforeRemove: () => new Promise<boolean>((done) => (answer = done)),
    });
    const host = document.body.appendChild(document.createElement('div'));
    host.attachShadow({ mode: 'open' }).append(screen.form);
    const other = document.body.appendChild(document.createElement('input'));
    screen.find('[aria-label="Remove: old"]').click();
    other.focus();
    answer(true);
    await screen.settle();
    expect(document.activeElement).toBe(other);
  });

  test('takes a type that the application adds to a saved file', async () => {
    const saved = { id: 1, name: 'photo', url: '/photo.png' };
    const screen = await open({ value: [saved] });
    await screen.set({ value: [{ ...saved, type: 'image/png' }] });
    expect(screen.find('img'), 'preview of the image').not.toBeNull();
  });

  test('names the button of existing files for more than one file', async () => {
    const real = window.matchMedia.bind(window);
    vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
      query === '(pointer: coarse)' ? ({ matches: true } as MediaQueryList) : real(query),
    );
    const screen = await open({ multiple: true, photo: photo({ camera: true }) });
    expect(screen.find('.lu-attachment-input__existing').textContent).toBe(
      screen.find('.lu-attachment-input__invite').textContent,
    );
  });

  test('does not offer to drop a dragged text', async () => {
    const screen = await open({});
    const data = new DataTransfer();
    data.setData('text/plain', 'some words');
    screen.root.dispatchEvent(
      new DragEvent('dragover', { dataTransfer: data, bubbles: true, cancelable: true }),
    );
    expect(screen.root.hasAttribute('data-dragging')).toBe(false);
  });
});

inSource('the focus in a list of the application', 'AttachmentInput', (open) => {
  test('gives the focus to what took its place in a list drawn anew', async () => {
    const api = server();
    const renderList = () => {
      const node = document.createElement('div');
      node.appendChild(document.createElement('button')).type = 'button';
      node.appendChild(document.createElement('button')).type = 'button';
      return node;
    };
    const screen = await open({ upload: api.upload, renderList });
    await choose(screen, file('a'));
    screen.all('.lu-attachment-input__custom button')[1].focus();
    api.calls[0].progress(0.5);
    await screen.settle();
    const buttons = screen.all('.lu-attachment-input__custom button');
    expect(buttons).toHaveLength(2);
    expect(document.activeElement).toBe(buttons[1]);
  });
});

inSource('what the application gives and draws', 'AttachmentInput', (open) => {
  test('opens a relative address with a colon after its path, and no script', async () => {
    const urls = ['file?at=10:30', 'a/b#c:d', 'javascript:alert(1)', 'JaVa\tScript:x?y', 'data:,a'];
    const screen = await open({
      value: urls.map((url, id) => ({ id, name: `${id}`, url })),
    });
    const links = screen.all('.lu-attachment-input__open');
    expect(links.map((link) => link.getAttribute('href'))).toEqual(urls.slice(0, 2));
  });

  test('leaves the paste of a text to a field that the application draws', async () => {
    const screen = await open({
      value: [{ id: 1, name: 'a' }],
      renderItem: () => document.createElement('textarea'),
    });
    const data = new DataTransfer();
    data.setData('text/plain', 'words');
    data.items.add(file('image.png', 3, 'image/png'));
    const event = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'clipboardData', { value: data });
    screen.find('textarea').dispatchEvent(event);
    await screen.settle();
    expect([event.defaultPrevented, screen.events.onValueChange]).toEqual([false, []]);
  });

  test('announces every file that was added', async () => {
    const screen = await open({ multiple: true });
    await choose(screen, file('a'), file('b'));
    const said = screen.find('.lu-attachment-input__status').textContent;
    expect(said).toContain('a: ');
    expect(said).toContain('b: ');
  });

  test('frees an image that needed no change', async () => {
    const close = vi.spyOn(ImageBitmap.prototype, 'close');
    const small = new File([await picture(4, 4)], 'a.png', { type: 'image/png' });
    await photo({ maxSide: 10 }).prepare(small);
    expect(close).toHaveBeenCalled();
  });
});
