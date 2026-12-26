/// <reference types="vite/client" />
/** @jsxImportSource react */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import logo from '../assets/logo.png';
import '../src/styles/theme.css';
import '../src/styles/date-input.css';
import '../src/styles/picker.css';
import '../src/styles/calendar.css';
import '../src/styles/wheels.css';
import './site.css';
import { categories } from './components';
import { DateInputPage, dateInputSections } from './date-input';
import { DateTimeInputPage, dateTimeInputSections } from './date-time-input';
import { Home } from './home';

const pages = {
  'date-input': { title: 'Date Input', sections: dateInputSections, Page: DateInputPage },
  'date-time-input': {
    title: 'Date Time Input',
    sections: dateTimeInputSections,
    Page: DateTimeInputPage,
  },
};

const themes = ['system', 'light', 'dark'];
// Each accent has a light and a dark shade, so the text on it stays readable.
const accents = {
  Indigo: '',
  Emerald: 'light-dark(#087455, #5fd6ad)',
  Rose: 'light-dark(#b4235a, #ff9dbd)',
  Amber: 'light-dark(#8a5300, #ffc266)',
};
const homeSections = [
  ['components', 'Components'],
  ['principles', 'Why LuanUI'],
  ['start', 'Getting started'],
  ['theming', 'Theming'],
];

// Pages are told apart by the hash, so any static host serves them: #/page/section
const onHash = (notify: () => void) => {
  addEventListener('hashchange', notify);
  return () => removeEventListener('hashchange', notify);
};

/** The section being read, for the list at the side of the page. */
function useReading(ids: string[][], page: string): string {
  const [reading, setReading] = useState('');
  useEffect(() => {
    const onScroll = () => {
      const passed = ids.filter(([id]) => {
        const top = document.getElementById(id)?.getBoundingClientRect().top;
        return top !== undefined && top < 140;
      });
      setReading(passed.at(-1)?.[0] || ids[0][0]);
    };
    onScroll();
    addEventListener('scroll', onScroll, { passive: true });
    return () => removeEventListener('scroll', onScroll);
  }, [ids, page]);
  return reading;
}

function Site() {
  const [theme, setTheme] = useState('system');
  const [accent, setAccent] = useState('Indigo');
  const [menu, setMenu] = useState(false);
  const hash = useSyncExternalStore(onHash, () => location.hash);
  const [, first = '', second = ''] = hash.split('/');
  const current = pages[first as keyof typeof pages];
  const page = current ? first : '';
  const section = current ? second : first;
  const sections = current ? current.sections : homeSections;
  const reading = useReading(sections, page);

  useEffect(() => {
    document.title = current ? `${current.title} — LuanUI` : 'LuanUI';
    setMenu(false);
    const target = section && document.getElementById(section);
    if (target) target.scrollIntoView();
    else scrollTo(0, 0);
  }, [current, section]);

  const nextTheme = () => {
    const next = themes[(themes.indexOf(theme) + 1) % themes.length];
    setTheme(next);
    document.documentElement.dataset.luTheme = next;
  };
  const paint = (name: keyof typeof accents) => {
    setAccent(name);
    document.documentElement.style.setProperty('--lu-color-primary', accents[name]);
  };

  return (
    <>
      <header className="top">
        <button type="button" className="button menu" onClick={() => setMenu(!menu)}>
          Menu
        </button>
        <a className="brand" href="#/">
          <img src={logo} alt="" width="32" height="32" />
          LuanUI
        </a>
        <div className="tools">
          <div className="swatches" role="group" aria-label="Accent color">
            {(Object.keys(accents) as (keyof typeof accents)[]).map((name) => (
              <button
                key={name}
                type="button"
                title={name}
                aria-label={name}
                aria-pressed={name === accent}
                style={{ background: accents[name] || 'light-dark(#3b3bd8, #a5a5ff)' }}
                onClick={() => paint(name)}
              />
            ))}
          </div>
          <button type="button" className="button" onClick={nextTheme}>
            Theme: {theme}
          </button>
          <a href="https://github.com/luanui/luanui">GitHub</a>
        </div>
      </header>
      <div className="layout">
        <nav className={menu ? 'side open' : 'side'} aria-label="Site">
          <a href="#/" aria-current={page ? undefined : 'page'}>
            Overview
          </a>
          <a href="#/start">Getting started</a>
          <a href="#/theming">Theming</a>
          {categories.map((category) => (
            <div key={category.name}>
              <span className="group">{category.name}</span>
              {category.components.map(({ name, path }) =>
                path ? (
                  <a
                    key={name}
                    href={`#/${path}`}
                    aria-current={page === path ? 'page' : undefined}
                  >
                    {name}
                  </a>
                ) : (
                  <span key={name} className="soon">
                    {name} <small>soon</small>
                  </span>
                ),
              )}
            </div>
          ))}
        </nav>
        <main>
          {current ? <current.Page key={page} /> : <Home />}
          <footer>LuanUI is open source under the MIT license.</footer>
        </main>
        <nav className="toc" aria-label="On this page">
          <span className="group">On this page</span>
          {sections.map(([id, title]) => (
            <a
              key={id}
              href={page ? `#/${page}/${id}` : `#/${id}`}
              aria-current={reading === id ? 'location' : undefined}
            >
              {title}
            </a>
          ))}
        </nav>
      </div>
    </>
  );
}

// The logo is also the icon of the tab.
document.head.append(
  Object.assign(document.createElement('link'), { rel: 'icon', type: 'image/png', href: logo }),
);
createRoot(document.getElementById('app')!).render(<Site />);
