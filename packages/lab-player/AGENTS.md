# AGENTS.md — packages/lab-player (`@akshayanimateddsa/lab-player`)

Read the root [`../../AGENTS.md`](../../AGENTS.md) first; these rules add to it. What the package is
and how to use it: [`README.md`](README.md).

- **Every export is listed in [`catalogue.json`](catalogue.json)** with one line: look there before
  writing a new player part.

## Purpose
The step player every site's visual lab shares: recording a run as frames, playing them, and the
box around the views (controls, code, variables, shortcuts, fullscreen modes, themes, motion); and
the lab page frame around the box (`shell.ts`, `css/shell.css`: top bar, sidebar, page header,
cards, form controls). The views themselves are `@akshayanimateddsa/visual-lab`'s (or a site's own);
this package never draws a data structure.

## Invariants
- Frames are complete snapshots. The player never undoes anything: showing step i is the same
  whether you got there forwards, backwards or by jumping. A panel's state carries over until a
  step passes that key again, and is then replaced, not merged. `step()` deep-copies
  (`structuredClone`), so state holds no functions, DOM nodes or class instances.
- `line` is 1-based in the code shown, and may be a list of lines. With several files (`files`), it counts in the file
  the step names (`file`; default the first): every step names its own, and a name the run doesn't have throws.
- Fullscreen hides the explanations: the header, legend and step note, and anything marked
  `.vz-detail` (`css/player.css`). Fullscreen (F) keeps the code column as the
  window shows it (H hides it); the recording frame (V) opens with it hidden until H shows it;
  entering F or leaving fullscreen restores the window's choice. Window mode may explain more;
  fullscreen keeps labels, essentials, pop-ups and the code (the workspace's visual-lab rule).
- Generic only: no site's routes, auth, prices, demo copy or brand. Site-specific behaviour is an
  option the site passes: the inputs form and question (`createVisualizer`), who may change the
  motion (`setMotionAllowed`, off by default), whether the box has a webcam (`webcam: false`; the
  camera stays off until the viewer turns it on, and nothing is recorded or sent), whether it has the
  teleprompter (`prompter: true`; its points are the viewer's, kept in their browser, or ones the site's step
  brings, `prompt`, until the viewer writes others; it never shows in the recording frame), whether it has the step log (`stepLog`: the finished log goes to the
  site's function; no network or storage here), the watermark text (`--vz-watermark-text`), and the
  styling of the site's own form controls inside `.vz-fs-inputs` / `.vz-fs-question` (the page
  frame's controls, `css/shell.css`, carry their compact fullscreen look themselves).
- Nothing touches the DOM at import time (`test/catalogue.test.js` imports the package in Node). The
  one side effect at load is `motion-choice.ts` pointing visual-lab's `tween` at the page's motion.
- Themes: `.vz` in `css/themes.css` sets Midnight's whole palette, so the box looks the same on any
  page; every `.vz[data-theme]` block sets the whole palette too (`--cyan` … `--red`, `--indigo`,
  `--orange`), so every visual-lab tone has a colour in every theme. A new palette colour or tone
  colour is set in all nine (`test/themes.test.js`). A theme block holds no rules for one site's views.
- The page frame takes the site's nav as data (`createLabShell`); it knows no curriculum, prices or
  sign-in. Its class names are the DSA lab's (`lib-*`, `side-*`), so that site can switch to it
  unchanged; colours come from the page's tokens and `--lab-accent` / `--lab-accent-2` /
  `--lab-gradient`, never fixed values.
- `src/visualizer.ts` only puts the parts together and passes each step and mode on; a part (header, stage, note, pop-up,
  side column, page form, fit, step length, fullscreen modes, keys) has a file of its own and knows nothing of the others' insides.
- Shared pieces, never written again in a part: `storage.ts` (what a browser keeps, or refuses to), `tool-button.ts` (a
  control bar button and its name), `key-events.ts` (what a key listener asks first).
- C and B (the code modes) open only while there is code or variables to show: without, the screen would be empty.
- A key added to the visualizer (`src/visualizer-keys.ts`, or `src/fullscreen.ts` for a mode) is added to its "?" list in `src/shortcut-list.ts`; keys stop while the
  list is open, and letter keys ignore Ctrl / Alt / Cmd (Ctrl+C copies).

## Gotchas
- `player.seek()` renders big jumps instantly (`instant: true`): views must draw an instant update
  without transitions; `prefers-reduced-motion` makes every step instant (0 ms).
- Depends on visual-lab by its published name, so the root `npm run build` builds visual-lab first.
  A site without a build step copies `dist/` (and `css/`) of both packages and rewrites the bare
  `@akshayanimateddsa/visual-lab` import to the copied path when copying.
- Storage keys (`vz-theme`, `vz-motion`, `vz-code-size`, `vz-prompter`, `vz-prompter-open`; `vz-points:<path>` is one page's) and the events `vz-*-change` are shared by
  every visualizer on a page: one choice applies to all of them.

## Testing
`npm test -w @akshayanimateddsa/lab-player`: the engine (snapshots, carry-over, seeking, playback on
a mock clock), the catalogue, themes against the CSS, the motion setting, the webcam's states, the teleprompter's points and how they are kept, the step log's recorder, the "?" list, the Java highlighter. Everything
that draws has browser tests in `test/browser/` (root `npm run test:browser`), one file per part, on the page `lab-page.js`
sets up. Before a release, also a site's page that uses every part (a showcase page and the site's browser tests of the lab).
