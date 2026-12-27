// A server made of memory: 100,000 invented patients, with delays and failures.
import type { LookupRecord, SearchQuery } from '../output/react/src/index';

export interface Patient {
  id: number;
  name: string;
  details: string;
  city: string;
}

const first = ['Maria', 'João', 'Ana', 'Pedro', 'Lucas', 'Julia', 'Rafael', 'Beatriz', 'Marcos'];
const middle = ['Silva', 'Souza', 'Oliveira', 'Santos', 'Lima', 'Pereira', 'Costa', 'Almeida'];
const last = ['', ' Neto', ' Filho', ' Junior', ' Rocha', ' Mendes', ' Barbosa', ' Cardoso'];
export const cities = ['São Paulo', 'Recife', 'Belém', 'Curitiba', 'Fortaleza', 'Porto Alegre'];

const two = (value: number) => String(value).padStart(2, '0');

function patient(at: number): Patient {
  // The first three are namesakes, which only the details tell apart.
  const name =
    at < 3
      ? 'Maria Silva'
      : `${first[at % first.length]} ${middle[(at * 7) % middle.length]}${last[(at * 13) % last.length]}`;
  const born = `${two((at % 28) + 1)}/${two((at % 12) + 1)}/${1940 + ((at * 17) % 80)}`;
  const city = cities[(at * 5) % cities.length];
  return { id: at + 1, name, details: `Born ${born} · ${city}`, city };
}

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
// Made on the first search, so the other pages of the site do not wait for them.
let made: { patients: Patient[]; names: string[] } | undefined;
function records() {
  if (!made) {
    const patients = Array.from({ length: 100_000 }, (_, at) => patient(at));
    made = { patients, names: patients.map((each) => plain(each.name)) };
  }
  return made;
}

/** Set by the playground to see what a failure looks like. */
export const failing = { next: false };

function wait(signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    // Long enough to see the loading state, as a nearby server would answer.
    const timer = setTimeout(resolve, 60 + Math.random() * 90);
    signal.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new Error('cancelled'));
    });
  });
}

export async function searchPatients({ text, page, size, filters, signal }: SearchQuery) {
  await wait(signal);
  if (failing.next) {
    failing.next = false;
    throw new Error('The server did not answer.');
  }
  const wanted = plain(text);
  const { patients, names } = records();
  const found = patients.filter(
    (patient, at) =>
      names[at].includes(wanted) &&
      (!filters.city || patient.city === filters.city) &&
      (!filters.year || patient.details.includes(`/${filters.year} `)),
  );
  return {
    records: found.slice(page * size, (page + 1) * size),
    more: found.length > (page + 1) * size,
  };
}

export async function findPatients(ids: (string | number)[], signal: AbortSignal) {
  await wait(signal);
  const { patients } = records();
  return ids.map((id) => patients[Number(id) - 1]).filter(Boolean) as LookupRecord[];
}
