<p align="center">
  <img src="https://raw.githubusercontent.com/luanui/luanui/main/assets/logo.png" alt="luanui logo" width="140">
</p>

# luanui

**Write once, use in any framework.**

> 🚧 Early days: the foundation is ready and the first components are on the way. No packages have been published to npm yet.

## What is luanui

luanui is an open source set of web components, such as buttons, inputs and dialogs, for building the interfaces of websites and applications.

Each component is written once with [Mitosis](https://mitosis.builder.io/) and compiled to code for each framework: Angular, React, Vue, Svelte and Web Components. Angular users get an Angular component, React users get a React component, and they all come from the same source.

## Why it exists

Each framework usually has its own component library. If you work with more than one, you end up rebuilding the same button several times, and each version behaves a little differently. In luanui, a fix or improvement is made in one place and applies everywhere.

## How it works

```text
                              ┌─→ @luanui/angular
                              ├─→ @luanui/react
src/button/button.lite.tsx ───┼─→ @luanui/vue
        (Mitosis)             ├─→ @luanui/svelte
                              └─→ @luanui/webcomponent
```

The plan is to publish one package per framework, so each project installs only what it uses.

## Principles

- **Single source:** generated code is never edited by hand.
- **Consistent:** the same props, events and behavior in every framework.
- **Accessible:** works with a keyboard and a screen reader.
- **Simple:** only what has a real use gets in.
- **Free:** MIT licensed, including for commercial use.

The full rules are in the [project constitution](.specify/memory/constitution.md).

## Development

```bash
npm install
npm run build
```

- `src/`: components in `.lite.tsx` files, exported from `src/index.ts`
- `output/`: generated code for each framework (not versioned)
- `mitosis.config.cjs`: target frameworks and options

### With AI

The project uses [GitHub Spec Kit](https://github.com/github/spec-kit) with Claude Code: spec first, code second. Open Claude Code in the project folder and start with `/speckit-specify`. Guidance for the AI is in [CLAUDE.md](CLAUDE.md).

## License

[MIT](LICENSE)
