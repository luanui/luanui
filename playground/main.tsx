/// <reference types="vite/client" />
/** @jsxImportSource react */
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import logo from '../assets/logo.png';
import '../src/styles/theme.css';
import '../src/styles/date-input.css';
import '../src/styles/picker.css';
import '../src/styles/calendar.css';
import '../src/styles/wheels.css';
import '../src/styles/time-select.css';
import '../src/styles/date-range.css';
import '../src/styles/time-slots.css';
import '../src/styles/lookup.css';
import '../src/styles/tag-input.css';
import '../src/styles/sub-search.css';
import '../src/styles/number-input.css';
import '../src/styles/attachment-input.css';
import '../src/styles/toaster.css';
import '../src/styles/time-range.css';
import '../src/styles/schedule.css';
import '../src/styles/signature-input.css';
import '../src/styles/data-table.css';
import './site.css';
import { categories } from './components';
import { DateInputPage, dateInputSections } from './date-input';
import { DateRangeInputPage, dateRangeInputSections } from './date-range-input';
import { DateTimeInputPage, dateTimeInputSections } from './date-time-input';
import { Home } from './home';
import { TimeInputPage, timeInputSections } from './time-input';
import { TimeSelectPage, timeSelectSections } from './time-select';
import { pathOf } from './paths';
import { LookupPage, lookupSections } from './lookup';
import { TagInputPage, tagInputSections } from './tag-input';
import { AttachmentInputPage, attachmentInputSections } from './attachment-input';
import { MaskedInputPage, maskedInputSections } from './masked-input';
import { NumberInputPage, numberInputSections } from './number-input';
import { ToastPage, toastSections } from './toast';
import { DataTablePage, dataTableSections } from './data-table';
import { SchedulePage, scheduleSections } from './schedule';
import { SignatureInputPage, signatureInputSections } from './signature-input';
import { TimeRangePage, timeRangeSections } from './time-range';

const pages = {
  'date-input': { title: 'Date Input', sections: dateInputSections, Page: DateInputPage },
  'date-time-input': {
    title: 'Date Time Input',
    sections: dateTimeInputSections,
    Page: DateTimeInputPage,
  },
  'time-input': { title: 'Time Input', sections: timeInputSections, Page: TimeInputPage },
  'time-select': { title: 'Time Select', sections: timeSelectSections, Page: TimeSelectPage },
  'date-range-input': {
    title: 'Date Range Input',
    sections: dateRangeInputSections,
    Page: DateRangeInputPage,
  },
  lookup: { title: 'Lookup', sections: lookupSections, Page: LookupPage },
  'tag-input': { title: 'Tag Input', sections: tagInputSections, Page: TagInputPage },
  'masked-input': { title: 'Masked Input', sections: maskedInputSections, Page: MaskedInputPage },
  'number-input': { title: 'Number Input', sections: numberInputSections, Page: NumberInputPage },
  'attachment-input': {
    title: 'Attachment Input',
    sections: attachmentInputSections,
    Page: AttachmentInputPage,
  },
  toast: { title: 'Toast', sections: toastSections, Page: ToastPage },
  'time-range': { title: 'Time Range', sections: timeRangeSections, Page: TimeRangePage },
  schedule: { title: 'Schedule', sections: scheduleSections, Page: SchedulePage },
  'signature-input': {
    title: 'Signature Input',
    sections: signatureInputSections,
    Page: SignatureInputPage,
  },
  'data-table': { title: 'Data Table', sections: dataTableSections, Page: DataTablePage },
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
  ['start', 'Getting started'],
  ['browsers', 'Browser support'],
  ['components', 'Components'],
  ['principles', 'Why LuanUI'],
  ['theming', 'Theming'],
];

// Addresses are `<base>/<page>/`. The section is kept in the history, not in the address.
interface Place {
  page: string;
  section: string;
}

const read = (): Place => ({
  page: location.pathname.slice(pathOf().length).split('/')[0],
  section: history.state?.section || '',
});

// Addresses of before, such as `#/date-input/options`, still arrive at their page.
const [, oldFirst, oldSecond = ''] = location.hash.match(/^#\/([\w-]*)\/?([\w-]*)/) || [];
if (oldFirst !== undefined) {
  const known = oldFirst in pages;
  history.replaceState(
    { section: known ? oldSecond : oldFirst },
    '',
    pathOf(known ? oldFirst : ''),
  );
}

/** Follows the links of the site without loading it again, so the theme stays. */
function usePlace(): Place {
  const [place, setPlace] = useState(read);
  useEffect(() => {
    const show = () => setPlace(read());
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element).closest('a');
      const modified = event.ctrlKey || event.metaKey || event.shiftKey || event.altKey;
      if (!link || modified || event.button || !link.href.startsWith(location.origin + pathOf())) {
        return;
      }
      event.preventDefault();
      history.pushState({ section: link.dataset.section }, '', link.href);
      show();
    };
    addEventListener('popstate', show);
    addEventListener('click', onClick);
    return () => {
      removeEventListener('popstate', show);
      removeEventListener('click', onClick);
    };
  }, []);
  return place;
}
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
  const place = usePlace();
  const current = pages[place.page as keyof typeof pages];
  const page = current ? place.page : '';
  const { section } = place;
  const sections = current ? current.sections : homeSections;
  const reading = useReading(sections, page);

  useEffect(() => {
    document.title = current ? `${current.title} — LuanUI` : 'LuanUI';
    setMenu(false);
    const target = section && document.getElementById(section);
    if (target) target.scrollIntoView();
    else scrollTo(0, 0);
  }, [current, place]);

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
        <a className="brand" href={pathOf()}>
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
          <a href={pathOf()} aria-current={page ? undefined : 'page'}>
            Overview
          </a>
          <a href={pathOf()} data-section="start">
            Getting started
          </a>
          <a href={pathOf()} data-section="theming">
            Theming
          </a>
          {categories.map((category) => (
            <div key={category.name}>
              <span className="group">{category.name}</span>
              {category.components.map(({ name, path }) =>
                path ? (
                  <a
                    key={name}
                    href={pathOf(path)}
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
              href={pathOf(page)}
              data-section={id}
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
