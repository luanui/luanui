import { expect, test, vi } from 'vitest';
import { clearButton } from '../../src/addons/index';
import { calendar, dayShortcuts, wheels } from '../../src/pickers/index';
import { inEveryTarget, type Screen } from './run';

const find = <Type extends HTMLElement>(screen: Screen, selector: string) =>
  screen.root.querySelector<Type>(selector)!;
const label = (screen: Screen, selector: string) =>
  find(screen, selector).getAttribute('aria-label');

const browserIn = (language: string) =>
  vi.spyOn(navigator, 'language', 'get').mockReturnValue(language);

async function openPicker(screen: Screen) {
  find(screen, '.lu-date-input__button').click();
  await screen.settle();
}

const options = () => ({
  addons: [clearButton()],
  picker: calendar({ renderFooter: dayShortcuts([0, 15]) }),
});

inEveryTarget('language', (open) => {
  test.each([
    ['en-US', 'This date does not exist.', 'Clear date', 'Choose a date', 'Today+15 days'],
    ['pt-BR', 'Esta data não existe.', 'Limpar data', 'Escolher data', 'Hoje+15 dias'],
    ['es-MX', 'Esta fecha no existe.', 'Borrar fecha', 'Elegir fecha', 'Hoy+15 días'],
    ['fr-FR', 'This date does not exist.', 'Clear date', 'Choose a date', 'Today+15 days'],
  ])('follows a browser in %s', async (language, message, clear, choose, footer) => {
    browserIn(language);
    const screen = await open(options());
    await screen.press('30022026');
    expect(screen.field.validationMessage).toBe(message);
    expect(label(screen, '.lu-date-input__clear')).toBe(clear);
    expect(label(screen, '.lu-date-input__button')).toBe(choose);
    await openPicker(screen);
    expect(find(screen, '.lu-calendar__footer').textContent).toBe(footer);
  });

  test('can be chosen by the application, and changed', async () => {
    browserIn('pt-BR');
    const screen = await open({ ...options(), locale: 'es' });
    await screen.press('30022026');
    expect(screen.field.validationMessage).toBe('Esta fecha no existe.');
    await screen.set({ locale: 'en-GB' });
    expect(screen.field.validationMessage).toBe('This date does not exist.');
    expect(label(screen, '.lu-date-input__clear')).toBe('Clear date');
    expect(label(screen, '.lu-date-input__button')).toBe('Choose a date');
  });

  test('texts of the application replace only what they name', async () => {
    browserIn('es');
    const screen = await open({
      messages: { impossible: 'No.' },
      addons: [clearButton({ label: 'Vaciar' })],
      picker: wheels({ texts: { confirm: 'Vale' } }),
    });
    await screen.press('30022026');
    expect(screen.field.validationMessage).toBe('No.');
    expect(label(screen, '.lu-date-input__clear')).toBe('Vaciar');
    await openPicker(screen);
    expect(find(screen, '.lu-wheels__confirm').textContent).toBe('Vale');
    expect(find(screen, '.lu-wheels__cancel').textContent).toBe('Cancelar');
  });
});
