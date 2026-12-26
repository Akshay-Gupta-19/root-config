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
- [`@akshayanimateddsa/android-shell`](packages/android-shell/README.md): an Android app for a site
  bundled in it (a full-screen WebView over the app's assets, links, fullscreen, back); Kotlin sources
  an app builds from `node_modules`.
Technical rules and the release process for agents: [`AGENTS.md`](AGENTS.md) (loaded by `CLAUDE.md` for Claude).

| File | Purpose |
| --- | --- |
| `tsconfig.base.json` | Strict TypeScript compiler options (canonical copy) |
| `eslint.config.base.js` | Strict ESLint flat config (`typescript-eslint` strict + stylistic + the clean code rules) |
| `eslint.clean-code.js` | The clean code rules a script can hold (function and file size, arguments, nesting, flag arguments, shared state), core ESLint rules only: also for plain JavaScript |
| `detekt.yml` | The same clean code limits for Kotlin (detekt), kept equal to `eslint.clean-code.js` by `test/detekt.test.js` |
| `dependency-rules.js` | Architecture rules for `dependency-cruiser`: no import cycles, layers, folders imported through their index |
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

A plain JavaScript repository (install `eslint` only) takes the clean code rules alone:
```js
import cleanCode, { withoutSizeLimits } from '@akshayanimateddsa/root-config/clean-code';
export default [...cleanCode, withoutSizeLimits(['src/content/**'])];
```
Tests skip the size limits by default; `withoutSizeLimits` lifts them for content written as code.

```js
// .dependency-cruiser.mjs (also install dependency-cruiser), run with `depcruise src`
import { layers, noCycles, options, throughIndex } from '@akshayanimateddsa/root-config/dependency-rules';
export default {
  forbidden: [noCycles, ...layers(['src/rules', 'src/features', 'src/pages']), ...throughIndex(['src/kit'])],
  options,
};
```

**Adopting the rules on existing code:** `npx eslint . --suppress-all` writes today's violations to
`eslint-suppressions.json`. They pass from then on, a new one fails, and a fixed one must be taken off
with `npx eslint . --prune-suppressions`, so the list only shrinks.

```jsonc
// package.json
{ "prettier": "@akshayanimateddsa/root-config/prettier" }
```

## Releasing
Bump `version` in `package.json` in a PR; merging it into `main` publishes it
(`.github/workflows/publish.yml`) through npm **trusted publishing**: no stored token.

One-time setup per new package (npm account `akshayanimateddsa`; done for `root-config`,
`visual-lab`, `docs-check`, `lab-player` and `site-ui`; `android-shell` still to do). A trusted publisher can only be set on a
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
_Last updated: 2026-12-26_

**Recent changes**
- `lab-player`'s teleprompter, webcam and player split into small parts, for 0.10.0; pressing W again while the
  browser asks for the camera now takes it back.
- Browser tests for the rest of `lab-player` (teleprompter, webcam, page frame, control bar, side panels, fullscreen
  modes), written before its remaining long functions are split.
- `site-ui` 0.2.2: "New availability" refuses an empty end time, as it does an empty start; it used to count as midnight.
- `android-shell` 0.1.0 (new): Kotlin sources for an Android app that shows a site bundled in it: a
  full-screen WebView serving the app's assets at a real https origin, links to other pages opened
  outside, the page's fullscreen and back. Pure parts unit tested; `npm run test:android` runs them
  and detekt (a CI step). First used by the DSA site's Android app.
- `root-config` 0.3.0: `detekt.yml`, the clean code limits for Kotlin, kept equal to the ESLint ones
  by a test; `.editorconfig` gives Kotlin four-space indents.
- `site-ui` 0.2.1 and `lab-player` 0.9.1: the calendar, the booking calendar and the visualizer split
  into small files with one job each; browser tests for all three.
- `root-config` 0.2.0 (breaking): the clean code rules, in the base config and alone at
  `./clean-code`; `./dependency-rules` for `dependency-cruiser`.

**Current state**
- On npm, released through trusted publishing (no token stored): `root-config` 0.2.0,
  `visual-lab` 0.2.1, `lab-player` 0.9.1, `docs-check` 0.2.0, `site-ui` 0.2.2. `root-config` 0.3.0
  publishes on merge; `android-shell` 0.1.0 needs its first publish by hand ("Releasing").
- The TypeScript repositories extend the root tooling config; both websites use the player, and the DSA
  site vendors `site-ui` for its `/calendar`.

**Next steps**
- First publish of `android-shell` by hand, then its trusted publisher.
- Shorten `eslint-suppressions.json` further: `lab-player`'s prompter, webcam and player, then `visual-lab`'s views.
- The DSA site vendors `site-ui` 0.2.0 and moves its registration, review and influencer forms onto it.
