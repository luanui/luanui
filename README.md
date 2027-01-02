<div align="center">

<img src="https://raw.githubusercontent.com/luanui/luanui/main/assets/logo.png" alt="LuanUI logo" width="140">

# LuanUI

**Write once, use in any framework.**

Accessible, open source UI components for Angular, React, Vue, Svelte and Web Components.

[![License: MIT](https://img.shields.io/badge/license-MIT-3b3bd8)](LICENSE)
[![Built with Mitosis](https://img.shields.io/badge/built%20with-Mitosis-3b3bd8)](https://mitosis.builder.io/)
![Status: early development](https://img.shields.io/badge/status-early%20development-f59e0b)

[Install](#install) · [Browser support](#browser-support) · [Why LuanUI](#why-luanui) · [Components](#components) · [How it works](#how-it-works) · [Development](#development) · [Current spec](specs/001-date-time-inputs/spec.md)

</div>

---

> [!NOTE]
> LuanUI is in its early days. The components below are on npm and can be tried [on the site](https://luanui.github.io/).

## Install

Install the package of your framework:

| Framework | Install | npm | Needs |
|---|---|---|---|
| React | `npm install @luanui/react` | [@luanui/react](https://www.npmjs.com/package/@luanui/react) | React 18 or later |
| Angular | `npm install @luanui/angular` | [@luanui/angular](https://www.npmjs.com/package/@luanui/angular) | Angular 21 or later |
| Vue | `npm install @luanui/vue` | [@luanui/vue](https://www.npmjs.com/package/@luanui/vue) | Vue 3.5 or later |
| Svelte | `npm install @luanui/svelte` | [@luanui/svelte](https://www.npmjs.com/package/@luanui/svelte) | Svelte 5.14.3 or later |
| Web Components | `npm install @luanui/webcomponent` | [@luanui/webcomponent](https://www.npmjs.com/package/@luanui/webcomponent) | A bundler |

Then import the theme and the styles of each component you use. [Getting started](https://luanui.github.io/) has a short
example for each framework, and the pages in [Components](#components) describe every option.

## Browser support

| Chrome | Edge | Firefox | Safari | Safari on iOS | Chrome on Android |
| ------ | ---- | ------- | ------ | ------------- | ----------------- |
| 123+   | 123+ | 125+    | 26+    | 26+           | 123+              |

Tested with the Chromium, Firefox and WebKit engines: Edge and Chrome on Android use Chromium, Safari was tested
through WebKit, and phones were only emulated. Older versions are not tested and may lack colors or fail, though some
may work (Safari 18 in particular: everything passed in WebKit 18.2 except attaching files and signing, which could not
be verified).

## Why LuanUI

Every framework has its own component library. Work with more than one, and you end up rebuilding the same date picker again and again, each version behaving a little differently.

LuanUI takes another path: **each component is written once and compiled to code for each framework.** Fix it in one place, and it is fixed everywhere.

And it only builds what the browser does not. If a native element does the job, use the native element.

|  |  |
|---|---|
| 🧩 **One source** | The same options, events and behavior in every framework |
| ♿ **Accessible** | Designed for WCAG 2.2 AA, keyboards and screen readers |
| 🎯 **Precise** | Values are never silently changed |
| 🪶 **Lightweight** | A size budget for every component, and no third-party code at run time |
| 🎨 **Customizable** | Restyle everything, one area or a single input, or start with no styles at all |
| 🧪 **Tested** | 100% coverage, plus behavior tests in every framework |
| 🔒 **Private** | No tracking and no external requests, so it works offline |
| 💙 **Free** | MIT licensed, including for commercial use |

These are the goals that guide the project.

## Components

The toolset grows as real projects need it, starting with two of the hardest parts of any form: dates and choosing a record.

| Component | For | Status |
|---|---|---|
| **[Date Input](docs/date-input.md)** | A calendar date, such as a date of birth | ✅ Available |
| **[Date Time Input](docs/date-time-input.md)** | A date with a time, such as a meeting | ✅ Available |
| **[Time Input](docs/time-input.md)** | A time of day, typed | ✅ Available |
| **[Time Select](docs/time-select.md)** | A time of day, chosen from a dropdown | ✅ Available |
| **[Date Range Input](docs/date-range-input.md)** | A period, as dates or as dates with time | ✅ Available |
| **[Lookup](docs/lookup.md)** | One record of a long list or of your database | ✅ Available |
| **[Tag Input](docs/tag-input.md)** | Several records or words | ✅ Available |
| **[Masked Input](docs/masked-input.md)** | Text with a fixed shape, such as a phone number | ✅ Available |
| **[Number Input](docs/number-input.md)** | An exact decimal number, such as a price or a quantity | ✅ Available |
| **[Attachment Input](docs/attachment-input.md)** | Files, such as documents and photos, with upload and camera | ✅ Available |
| **[Toast](docs/toast.md)** | Short messages over the screen | ✅ Available |
| **[Schedule](docs/schedule.md)** | Meetings and bookings by day and week | ✅ Available |
| **[Signature Input](docs/signature-input.md)** | A signature drawn on the screen | ✅ Available |
| **[Time Range](docs/time-range.md)** | A period within a day, such as working hours | ✅ Available |
| **[Data Table](docs/data-table.md)** | Records in columns, page by page | ✅ Available |

What the date inputs are designed to do:

- **Type or pick.** Keep the calendar, replace it with your own or turn it off.
- **Any format out.** ISO text, JavaScript `Date`, timestamp, ASP.NET types or your own function.
- **Time zones made explicit.** Choose separately how values come in, are shown and go out, such as UTC in, local on screen, UTC out.
- **Made for phones.** Touch wheels when you want them, or the calendar.

See the [full specification](specs/001-date-time-inputs/spec.md) for the details.

## How it works

Components are written with [Mitosis](https://mitosis.builder.io/), which generates the code for each framework. There is one package per framework, so you install only what you use:

```text
                         ┌──▶  @luanui/angular
                         ├──▶  @luanui/react
  one Mitosis source ────┼──▶  @luanui/vue
                         ├──▶  @luanui/svelte
                         └──▶  @luanui/webcomponent
```

## Development

```bash
git clone https://github.com/luanui/luanui.git
cd luanui
npm install
npm run build
npm run playground   # live demo and documentation
```

| Path | What it holds |
|---|---|
| `src/` | Components, as `.lite.tsx` files |
| `output/` | Generated code for each framework, not versioned |
| `specs/` | What each feature must do, written before the code |
| `mitosis.config.cjs` | Target frameworks and options |

### Spec first, code second

LuanUI is developed with [GitHub Spec Kit](https://github.com/github/spec-kit) and Claude Code. Every new component starts as a spec, then becomes a plan, tasks and finally code. The [constitution](.specify/memory/constitution.md) holds the project rules, and [AGENTS.md](AGENTS.md) guides the AI.

## License

[MIT](LICENSE) © LuanUI
