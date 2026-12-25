# root-config

Public collection of shared npm packages for the workspace, published under `@akshayanimateddsa`:
- `@akshayanimateddsa/root-config` (this folder): generic tooling configuration, below.
- [`@akshayanimateddsa/visual-lab`](packages/visual-lab/README.md): generic views for step-by-step
  algorithm animations (array, graph, tree, recursion tree), plain DOM and SVG.
- [`@akshayanimateddsa/lab-player`](packages/lab-player/README.md): the step player for visual labs
  (snapshot frames, controls, code and variables panels, shortcuts, fullscreen modes, nine themes,
  motion), built on `visual-lab`.
- [`@akshayanimateddsa/docs-check`](packages/docs-check/README.md): a command that checks a
  repository's agent docs stay true to it (rule files, ADRs, roadmap lists, README status).
- [`@akshayanimateddsa/site-ui`](packages/site-ui/README.md): generic site components: an
  Outlook-style calendar (day, week, month) with 1:1 session booking, a modal dialog, an animated
  form, and the pure date, slot and answer-check maths behind them; themed with CSS variables.
Technical rules and the release process for agents: [`AGENTS.md`](AGENTS.md) (loaded by `CLAUDE.md` for Claude).

| File | Purpose |
| --- | --- |
| `tsconfig.base.json` | Strict TypeScript compiler options (canonical copy) |
| `eslint.config.base.js` | Strict ESLint flat config (`typescript-eslint` strict + stylistic) |
| `.prettierrc.json` | Formatting rules |
| `.editorconfig` | Editor whitespace / line-ending rules |

## Using it
```bash
npm install -D @akshayanimateddsa/root-config
```

```jsonc
// tsconfig.json
{ "extends": "@akshayanimateddsa/root-config/tsconfig.base.json" }
```

```js
// eslint.config.js (also install eslint, @eslint/js, typescript-eslint and globals)
import base from '@akshayanimateddsa/root-config/eslint';
export default [...base];
```

```jsonc
// package.json
{ "prettier": "@akshayanimateddsa/root-config/prettier" }
```

## Releasing
Bump `version` in `package.json` in a PR; merging it into `main` publishes it
(`.github/workflows/publish.yml`) through npm **trusted publishing**: no stored token.

One-time setup per new package (npm account `akshayanimateddsa`; done for `root-config`,
`visual-lab`, `docs-check`, `lab-player` and `site-ui`). A trusted publisher can only be set on a
package that already exists, so the first publish is done once by hand, with two-factor
authentication (npm no longer lets a token that bypasses 2FA publish directly):
1. From a clean clone of `main`: `npm ci`, `npm run build`, `npm test`, then `npm login` as
   `akshayanimateddsa`.
2. In the new package's folder: `npm publish --access public --provenance=false` (provenance works
   only in CI), and confirm the 2FA prompt. Check the package shows on npmjs.com.
3. npmjs.com → the new package (e.g. `@akshayanimateddsa/visual-lab`) → **Settings** → **Trusted Publisher** →
   **GitHub Actions**: owner `Akshay-Gupta-19`, repository `root-config`, workflow `publish.yml`,
   environment empty, and tick **Allow npm publish** (without it npm allows only staged publishing,
   and the workflow's `npm publish` fails with `403 … OIDC permission denied`) → **Set up
   connection**. Then, on the same page, **Publishing access** → "Require two-factor authentication
   and disallow tokens" → **Update Package Settings**.
4. Publish once through the trusted publisher soon after setting it up (a patch bump with no code
   change will do): a trusted publisher that hasn't been used shows as expired after a while and has
   to be set up again. Later releases need nothing.

```bash
npm install
npm run check
```

License: MIT

## Status
_Last updated: 2026-12-25_

**Recent changes**
- `lab-player` 0.9.0: a step can bring points for the teleprompter (`prompt`), shown until the viewer writes others
  there; `prompter: { open: true }` opens a page with the band shown. Nothing changes for a site that uses neither.
- Rule files are named `AGENTS.md` (were `AGENT.md`), the name coding agents load by themselves; `CLAUDE.md`
  loads each for Claude.
- `docs-check` 0.2.0 (breaking): it checks `AGENTS.md` files instead of `AGENT.md`, and reports any file still
  named `AGENT.md`.
- `lab-player` 0.8.1: `fit: 'width'` uses the whole width of the screen in fullscreen (F); the 1400px cap stays
  for every other drawing.
- `lab-player` 0.8.0: the step log (`stepLog`, off by default): a button that records which step was on screen
  when, from its first click to its second or the page closing, and hands the log to the site's function; the
  player sends and saves nothing. `createStepLog` is the recorder without a DOM.
- `lab-player` 0.7.0: a teleprompter (`prompter: true`, off by default): a band above the drawing with the
  presenter's own points for each step, typed in place and kept in the browser; points follow their step
  when a run's steps change; never in the recording frame. `PointsView` shows points alone, for a talk.
- `lab-player` 0.6.1: `createCopyButton`, the code panel's copy button, for a view that draws code
  itself; after a mouse click on it the player's keys keep working.
- `lab-player` 0.6.0: `fit: 'width'` keeps the stage's size in fullscreen (F), scrolling to each
  step's change (`.vz-follow`), so code drawn on the stage stays readable. Default unchanged.
- `lab-player` 0.5.0: a webcam in every box, for teaching with the lab on screen (the DSA lab's
  admins-only one, removed in November, back for everyone): off until W or its button, then
  minimise (M) and full screen (Z); in the recording frame the bottom half. `webcam: false` hides it.
- `docs-check` 0.1.3: a `rule-size` warning (never a failure) for rule files over `ruleLines`
  (default 150), and an opt-in `indexes` check that each listed shared folder has an index file.
- `site-ui` 0.2.0: an animated form. `createField` builds a question from a field definition,
  `watchForm` makes fields rise in turn, ticks answered ones, shakes invalid ones and reports every
  focus, keystroke and finished answer so a site can animate from them; `css/form.css` (`--uf-*`
  tokens). `checkAnswers` checks the answers, also at `site-ui/form-check` for servers. Taken from
  the DSA site's registration form.

**Current state**
- On npm, released through trusted publishing (no token stored): `root-config` 0.1.1,
  `visual-lab` 0.2.1, `lab-player` 0.9.0, `docs-check` 0.2.0, `site-ui` 0.2.0.
- `akshay-website`'s labs (HLD, concurrency, LLD) use the player and the page frame; the DSA site uses the player
  and vendors `site-ui` for its `/calendar`.
- No repo `extends` the root tooling config yet.

**Next steps**
- The DSA site vendors `site-ui` 0.2.0 and moves its registration, review and influencer forms onto it.
- Other sites' labs build on `visual-lab` and `lab-player`; other generic site parts go into `site-ui`.
