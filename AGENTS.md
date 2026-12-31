# Instructions for coding agents

See [DEVELOPMENT.md](DEVELOPMENT.md) for the structure of the code and the origin of the data.

## Checks

```sh
npm run lint
npm test -- --watch=false
npm run build
npm run e2e                    # Playwright; starts its own server
npx prettier --check <files>   # only the files that you changed
```

Playwright uses its own Chromium. If it's missing, for example after an update of Playwright, download
it with `npm run e2e:install`.

Match the checks to the change:

- **Text only**: Prettier. Also search the tests for the old text.
- **Small visual change**: lint, unit tests, and `npm run e2e` once. Look at the screenshots in
  `test-results/screenshots`.
- **New behavior**: also the build. Add a unit test, or a test in `e2e` if it needs a real browser
  (hover, touch, focus, layout).

Lint and the unit tests can run at the same time. Run `npm run e2e` on its own: when it has to share
the processor, its timing becomes unreliable. Extend the tests in `e2e` instead of writing a separate
browser script, and wait for elements instead of a fixed time.

## Good to know

- The simulator starts empty: click on "Create a plan" to see the form, and then on
  "Show the results".
- The form has two layouts, with the breakpoint at 900px. On a wide screen, the labels are above the
  columns (`plan-list.html`) and the ones in the rows are only for screen readers. Below 900px, every
  row shows its own labels (`plan-form.html`). Check both. The tables change at 720px.
- The surface and ink colors are both in `src/styles.scss` and `src/app/core/palette.ts`. Keep them in
  sync, and check light and dark mode.
- Icons have to be registered in `src/app/core/icons.ts`; there is no icon font.
- `/how-it-works` explains the method and the data, and `/glossary` the terms. Update them when one of
  those changes.
  How to use a setting or a chart is explained in the simulator itself, with a help icon or a hint.
