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
| `eslint.config.base.js` | Strict ESLint flat config (`typescript-eslint` strict + stylistic + the clean code rules) |
| `eslint.clean-code.js` | The clean code rules a script can hold (function and file size, arguments, nesting, flag arguments, shared state), core ESLint rules only: also for plain JavaScript |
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
_Last updated: 2026-12-26_

**Recent changes**
- `visual-lab` 0.3.2 / `lab-player` 0.12.1: pure `stepMs()` timing helper extracted from `StepLength`
  into `visual-lab` (`motion.ts`) so web and native renderers share the exact step duration maths.
- `visual-lab` 0.3.1: the views in small parts, with browser tests for all of them; `ArrayView` and `layoutArray` share one
  geometry. Two fixes: a node whose shape or size changes is drawn with the new one, and an edge to a node that has gone is
  left out. `eslint-suppressions.json` is empty and gone.
- `site-ui` 0.2.3: while a dialog's action runs, neither Esc nor a click outside closes it, so a request that fails is seen.
  Its dialog, form and day layout, and `docs-check` 0.2.1's checks, are split into small parts; nothing else changes.
- `lab-player` 0.12.0: the code panel can show several files as tabs, Java or plain text; a step opens the one it names, and
  the copy button copies the open one. A run with one listing looks as before.
- `lab-player` 0.11.0: the rest of the package in small parts, with browser tests for all of it; nothing of it is left on
  the list of old violations. Breaking: `writePoints` takes one object. Fix: C and B no longer show an empty screen in a
  lab without code.
- Removed the unpublished Kotlin WebView shell (`packages/android-shell`, `detekt.yml`, Kotlin CI) in
  `root-config` 0.4.0 in favour of a native React Native (Expo) + Skia renderer.
- `visual-lab` 0.3.0: headless `layoutArray` scene geometry and Midnight/tone/pointer hex palette
  constants (tested against `css/tokens.css`), shared by web and native renderers.
- `lab-player` 0.10.0: pure `tokenizeJava` (backing `highlightJava`), optional `Frame.event`,
  `inferStepEvent` for haptics/animation cues, and a Hermes-safe deep-clone fallback in `createTrace`,
  plus the PR #44 split of teleprompter, webcam and player; pressing W again while the browser asks for the camera
  takes it back.
- `site-ui` 0.2.2: "New availability" refuses an empty end time, as it does an empty start.

**Current state**
- On npm, released through trusted publishing (no token stored): `root-config` 0.4.0,
  `visual-lab` 0.3.1, `lab-player` 0.12.0, `docs-check` 0.2.1, `site-ui` 0.2.3.
- The TypeScript repositories extend the root tooling config; both websites use the player, and the DSA
  site vendors `site-ui` for its `/calendar` and forms.

**Next steps**
- Extract `@akshayanimateddsa/lab-native` once Vertical Slice 1 (Expo + Skia) is verified on device.
