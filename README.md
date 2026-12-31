<div align="center">

<img src="https://raw.githubusercontent.com/luanui/luanui/main/assets/logo.png" alt="LuanUI logo" width="140">

# LuanUI

**Write once, use in any framework.**

Accessible, open source UI components for Angular, React, Vue, Svelte and Web Components.

[![License: MIT](https://img.shields.io/badge/license-MIT-3b3bd8)](LICENSE)
[![Built with Mitosis](https://img.shields.io/badge/built%20with-Mitosis-3b3bd8)](https://mitosis.builder.io/)
![Status: early development](https://img.shields.io/badge/status-early%20development-f59e0b)

[Why LuanUI](#why-luanui) · [Components](#components) · [How it works](#how-it-works) · [Development](#development) · [Current spec](specs/001-date-time-inputs/spec.md)

</div>

---

> [!NOTE]
> LuanUI is in its early days. The components below work and can be tried [on the site](https://luanui.github.io/) or, from the source, with `npm run playground`; nothing has been published to npm.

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

These are the goals that guide the project. The first real-world use is a medical system, where clear forms and reliable values matter most.

## Components

The toolset grows as real projects need it, starting with two of the hardest parts of any form: dates and choosing a record.

| Component | For | Status |
|---|---|---|
| **[Date Input](docs/date-input.md)** | A calendar date, such as a date of birth | ✅ Built, not on npm yet |
| **[Date Time Input](docs/date-time-input.md)** | A date with a time, such as an appointment | ✅ Built, not on npm yet |
| **[Time Input](docs/time-input.md)** | A time of day, typed | ✅ Built, not on npm yet |
| **[Time Select](docs/time-select.md)** | A time of day, chosen from a dropdown | ✅ Built, not on npm yet |
| **[Date Range Input](docs/date-range-input.md)** | A period, as dates or as dates with time | ✅ Built, not on npm yet |
| **[Lookup](docs/lookup.md)** | One record of a long list or of your database | ✅ Built, not on npm yet |
| **[Tag Input](docs/tag-input.md)** | Several records or words | ✅ Built, not on npm yet |
| **[Masked Input](docs/masked-input.md)** | Text with a fixed shape, such as a phone number | ✅ Built, not on npm yet |
| **[Number Input](docs/number-input.md)** | An exact decimal number, such as a weight or a price | ✅ Built, not on npm yet |
| **[Attachment Input](docs/attachment-input.md)** | Files, such as exams, with upload and camera | ✅ Built, not on npm yet |
| **[Toast](docs/toast.md)** | Short messages over the screen | ✅ Built, not on npm yet |
| **[Schedule](docs/schedule.md)** | Appointments by day and week | ✅ Built, not on npm yet |
| **[Signature Input](docs/signature-input.md)** | A signature drawn on the screen | ✅ Built, not on npm yet |
| **[Time Range](docs/time-range.md)** | A period within a day, such as working hours | ✅ Built, not on npm yet |
| **[Data Table](docs/data-table.md)** | Records in columns, page by page | ✅ Built, not on npm yet |

What the date inputs are designed to do:

- **Type or pick.** Keep the calendar, replace it with your own or turn it off.
- **Any format out.** ISO text, JavaScript `Date`, timestamp, ASP.NET types or your own function.
- **Time zones made explicit.** Choose separately how values come in, are shown and go out, such as UTC in, local on screen, UTC out.
- **Made for phones.** Touch wheels when you want them, or the calendar.

See the [full specification](specs/001-date-time-inputs/spec.md) for the details.

## How it works

Components are written with [Mitosis](https://mitosis.builder.io/), which generates the code for each framework. The plan is to publish one package per framework, so you install only what you use:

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
