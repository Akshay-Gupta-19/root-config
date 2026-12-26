# packages/lab-player → `@akshayanimateddsa/lab-player`

The step player for visual labs: a demo records its algorithm's steps as snapshot frames, and the
player shows them in a lab box with the step note, Java code and variables, playback controls,
keyboard shortcuts, fullscreen and recording-frame modes, nine colour themes, a motion setting, a webcam, a teleprompter and a step log.
Plain DOM, no framework. The views it plays are [`@akshayanimateddsa/visual-lab`](../visual-lab)'s,
or a site's own (anything with `el` and `update(state, ctx)`). Moved from the Akshay Animated DSA
Visual Lab so every site's lab shares one copy. **Every export is listed in
[`catalogue.json`](catalogue.json)** with one line.

```js
import { createTrace, createVisualizer } from '@akshayanimateddsa/lab-player';
import { ArrayView } from '@akshayanimateddsa/visual-lab';
// styles: visual-lab's css/tokens.css + css/visual-lab.css, then css/player.css + css/themes.css

const values = [5, 2, 8];
const t = createTrace();
t.step('Start at the first cell', { line: 2, vars: { i: 0 }, arr: { values, pointers: { i: 0 } } });
t.step('Move to the next one', { line: 3, vars: { i: 1 }, arr: { values, pointers: { i: 1 } } });

const viz = createVisualizer(document.querySelector('#demo'), {
  title: 'Linear scan',
  legend: [{ tone: 'current', label: 'Looking at' }],
  panels: [{ key: 'arr', component: new ArrayView() }],
  code: 'for (int i = 0; i < a.length; i++) {\n  look(a[i]);\n}',
});
viz.load(t.frames);
```
The page's own CSS needs `*, ::before, ::after { box-sizing: border-box; }` and
`[hidden] { display: none !important; }`; `css/shell.css` brings both.

## What's in it
| Part | Does |
| --- | --- |
| `createTrace` | records frames: `step(note, { line, vars, tone, op, ...panelStates })` |
| `createPlayer` | play, pause, step, seek, speed over the frames (no DOM) |
| `createVisualizer` | the whole box; `load(frames, { title, code, files, legend, marks, op, ... })` swaps the run |
| `createControls`, `createCodePanel`, `createCopyButton`, `createVarsPanel`, `createLegend`, `CalloutView` | its parts, for a site that lays out its own box or a view that draws code itself |
| `THEMES`, `createThemePicker` | Midnight, Graphite, Deep ocean, Cyberpunk, Synthwave, Galaxy, Spotlight, Paper, Pastel |
| `setMotionAllowed`, `setMotion`, `currentMotion`, … | Crisp / Smooth / Bouncy; off (Smooth) until the site allows the choice |
| `createWebcam`, `webcamStep` | the viewer's camera over the box, for teaching with the lab on screen: off until W or its button, then minimise (M) and full screen (Z); nothing recorded or uploaded |
| `createPrompter`, `placePoints`, `writePoints`, … | the teleprompter: a band above the drawing with the presenter's own points for each step (T), typed in place (E); kept in the browser, never in the recording frame |
| `createStepLog` | the step log: which step was on screen when, for making a video of a recorded lecture; its button is `createVisualizer`'s `stepLog` option |
| `PointsView`, `pointSteps` | a talk with no drawing: the points alone, big, one step per block of text |
| `createLabShell` + `css/shell.css` | the page around the box: top bar, sidebar of groups and numbered modules, page header, cards, buttons, form controls |

Keys: Space plays, ← → step, Home / End, F fullscreen, V recording frame (1080×1920), C code
fullscreen, B code in the recording frame, H code column, I inputs, Q question, W webcam (then M minimise, Z full screen), T teleprompter (then E edits this step's points), Ctrl + ← → scroll
cut-off content, ? lists them all. F keeps the code column as the window shows it; V opens with it
hidden (only the animation) until H shows it; leaving fullscreen brings back the window's choice. I
hides and shows the page's form (a lab's presets) in every mode: F opens with it in a bar at the
top, V and the code modes without it.

## Site settings
- `--lab-accent`, `--lab-accent-2`, `--lab-gradient` colour the page frame (default: the DSA lab's
  cyan and green); the page's own tokens (`--bg`, `--surface`, `--text`, …) do the rest.
- Mark detail text `.vz-detail`: it shows in window mode and hides in fullscreen.
- `--vz-watermark-text` (a CSS string, e.g. `"example.com"`) on `.vz` draws the site's name faintly
  across the animation; unset, there is none.
- `createVisualizer(root, { inputs, question })`: the page's form (default: a `<form>` right before
  `root`) and its question element, which the fullscreen modes move into their own bars.
- `createVisualizer(root, { fit: 'width' })`: fullscreen (F) keeps the stage's size and scrolls, on
  the whole width of the screen, for drawings that are read, such as code; each step scrolls to what a
  view marks with the class `vz-follow`. Default `'screen'`: the stage shrinks until the tallest step fits.
- `files: [{ title, source, language }]` in place of `code` shows several files as tabs (`language: 'text'` for a prompt
  or a rule file: no colours, long lines wrap). A step opens one with `file: 'Draft'`, and its `line` counts in it.
- `setMotionAllowed(true)` shows the Motion dropdown.
- The webcam button is in every box; `createVisualizer(root, { webcam: false })` leaves it out. The
  page must allow the camera: a `Permissions-Policy` header with `camera=()` blocks it
  (`camera=(self)` allows it). In the recording frame it takes the bottom half of the 9:16 frame.
- `createVisualizer(root, { prompter: true })` adds the teleprompter (default: none). Points are kept
  per page (`vz-points:<path>` in localStorage), under the run's name and the step's note, so they
  follow a step that moves; `load(frames, { run })` gives the run a name that outlives its title.
  Points on a step whose note was reworded show at its old number, marked amber until opened again. A step can bring
  points to start with (`t.step(note, { prompt: ['Say it aloud', 'Two jobs'] })`): they show until the viewer writes
  others there, and again once those are cleared. `prompter: { open: true }` opens the page with the band shown.
- `createVisualizer(root, { stepLog: (log) => … })` adds the "Step log" button (default: none). A click
  starts a session, the next one (or leaving the page) ends it and calls the function with the log:
  `startedAt` and `endedAt`, `runs` (each run's name and all its step titles) and `steps`
  (`{ run, step, title, at }`: the run's place in `runs`, the step from 1, its pop-up's text, epoch ms),
  the step on screen at the start first. The player sends and saves nothing: the site does what it wants with it.

## Commands
`npm run build -w @akshayanimateddsa/lab-player` (after visual-lab: the root `npm run build` does
both) · `npm test -w @akshayanimateddsa/lab-player`
