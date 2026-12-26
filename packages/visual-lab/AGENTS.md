# AGENTS.md — packages/visual-lab (`@akshayanimateddsa/visual-lab`)

Read the root [`../../AGENTS.md`](../../AGENTS.md) first; these rules add to it. What the package is
and how to use it: [`README.md`](README.md).

- **Every export is listed in [`catalogue.json`](catalogue.json)** with one line: look there before
  writing a new view or helper.

## Rules
- A view has `el` and `update(state, ctx)`; `update` draws from the state alone (the same state
  always gives the same picture, whatever came before); `ctx.duration` (ms) only animates the change.
  The header comment over a state's types is its contract (`array-state.ts`, `node-link-state.ts`, or the view's own file):
  keep it true, and its types match it.
- Generic only: no demo's steps, explanations or copy, no site's routes, auth or prices. Labels in a
  view stay bare (a name, a value); explaining belongs to the page.
- Tones are one vocabulary (`current`, `compare`, `discovered`, `done`, `found`, `target`, `removed`,
  `muted`, `new`, `path`, `unreviewed`, `waiting`, `existing`, `pressure`, `warning`, and the aliases
  `active` = `current`, `error` = `removed`), coloured through `--tone` (`css/tokens.css`); a new tone
  is styled for every view.
- Nothing touches the DOM at import time (the package loads in Node; `test/catalogue.test.js` imports it).
- Colours, fonts and timing are CSS custom properties; a site sets its own or loads `css/tokens.css`.
  `setMotionEase` lets a site choose how tweens ease (its own motion setting).
- Where things go is worked out without the DOM, once: `array-geometry.ts` (for `ArrayView` and `layoutArray` alike),
  `edge-geometry.ts`, `tree-layout.ts`. A view file turns those numbers into elements.
- `POINTER_HEAD` / `POINTER_ROW` (`src/pointers.ts`) match `.av-pointer` in `css/visual-lab.css` (tested).
- A new export gets a line in `catalogue.json` (the test fails until it has one). Changing a state
  field or an export is a breaking change (minor bump while `0.x`).
- **Names a site's plain JS relies on, kept as they are:** a subclass of `ArrayView` changes `opts.gap` between steps, and
  overrides `renderArrows(arrows, geometry)` and reads `arrowsSvg`; pages find a node's element in `NodeLinkView.nodeEls` (a
  `GraphView`'s through its `view`). TypeScript calls them private and can't warn that site: `test/browser/` holds them.
- A site without a build step copies `dist/` and `css/` into its static files and imports
  `dist/index.js` from there; a bundled site imports the package. Check a change in a page that
  draws every view before releasing it.

## Testing
`npm test -w @akshayanimateddsa/visual-lab`: the array layout, edges and trees, the palette and the catalogue. Everything that draws has browser tests in
`test/browser/` (root `npm run test:browser`) on the page `view-page.js` sets up; `same-picture.test.js` takes every view
through random states and compares each with a fresh drawing.
