# Quickstart: Validating Sprint 1

**Plan**: [plan.md](./plan.md) | **Contract**: [contracts/date-input.md](./contracts/date-input.md)

This guide describes how to check the sprint.

## Prerequisites

- A Node.js version supported by the tools in `package.json`
- `npm install` at the root of the repository
- The Playwright browsers, installed with `npx playwright install`

On Windows, use `npm.cmd` and `npx.cmd` if PowerShell blocks the scripts.

## Commands

| Command | Expected result |
|---------|-----------------|
| `npm run build` | Code generated and packaged for the five targets |
| `npm run typecheck` | No errors |
| `npm run lint` | No errors |
| `npm run format` | Files formatted with Prettier |
| `npm test` | All tests pass in Chromium, and the scenarios in Firefox and WebKit |
| `npm run coverage` | 100% of statements, branches, functions and lines |
| `npm run size` | In every target, Date Input within 9 KB with typing only and 15.5 KB complete, Time Input within 10.5 KB, Time Select within 14.5 KB, Date Time Input within 19 KB, Date Range Input within 22 KB and all five within 32 KB |
| `npm run check` | Build, types, lint, tests, time zones, coverage and size, as run for each proposed change |
| `npm run playground` | A page for trying the components in React |

## Manual Validation

Open the playground with the format `dd/MM/yyyy` and use only the keyboard:

1. Type `24122026`. The input shows `24/12/2026` and the value is `2026-12-24`.
2. Move to the month and replace a digit. The cursor stays in place.
3. Erase the last digit. The value becomes empty and the reason is `incomplete`.
4. Type `30022026`. The text stays and the reason is `impossible`.
5. Paste `1990-05-10`. The input shows `10/05/1990`.
6. Set the maximum to today and type a date next year. The reason is `after-max`.
7. Submit the form. The value sent is in the form `yyyy-MM-dd`.
8. Change `--lu-color-primary`. The focus color follows.
9. Remove `date-input.css`. The input loses its appearance and keeps working.
10. Repeat steps 1 to 4 with a screen reader. The label, format, error and required state are announced.

Change the device's time zone to Tokyo and then Honolulu and repeat step 5. The day must stay the same.
