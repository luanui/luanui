// A server made of memory: 100,000 invented customers, with delays and failures.
import type { LookupRecord, SearchQuery } from '../output/react/src/index';

export interface Customer {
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

function customer(at: number): Customer {
  // The first three are namesakes, which only the details tell apart.
  const name =
    at < 3
      ? 'Maria Silva'
      : `${first[at % first.length]} ${middle[(at * 7) % middle.length]}${last[(at * 13) % last.length]}`;
  const since = `${two((at % 28) + 1)}/${two((at % 12) + 1)}/${2000 + ((at * 17) % 27)}`;
  const city = cities[(at * 5) % cities.length];
  return { id: at + 1, name, details: `Customer since ${since} · ${city}`, city };
}

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
// Made on the first search, so the other pages of the site do not wait for them.
let made: { customers: Customer[]; names: string[] } | undefined;
function records() {
  if (!made) {
    const customers = Array.from({ length: 100_000 }, (_, at) => customer(at));
    made = { customers, names: customers.map((each) => plain(each.name)) };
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

export async function searchCustomers({ text, page, size, filters, signal }: SearchQuery) {
  await wait(signal);
  if (failing.next) {
    failing.next = false;
    throw new Error('The server did not answer.');
  }
  const wanted = plain(text);
  const { customers, names } = records();
  const found = customers.filter(
    (customer, at) =>
      names[at].includes(wanted) &&
      (!filters.city || customer.city === filters.city) &&
      (!filters.year || customer.details.includes(`/${filters.year} `)),
  );
  return {
    records: found.slice(page * size, (page + 1) * size),
    more: found.length > (page + 1) * size,
  };
}

export async function findCustomers(ids: (string | number)[], signal: AbortSignal) {
  await wait(signal);
  const { customers } = records();
  return ids.map((id) => customers[Number(id) - 1]).filter(Boolean) as LookupRecord[];
}
