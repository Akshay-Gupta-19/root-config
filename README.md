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
  Outlook-style calendar (day, week, month) with 1:1 session booking, a modal dialog, and the pure
  date and slot maths behind them; themed with CSS variables.
Technical rules and the release process for agents: [`AGENT.md`](AGENT.md) (loaded by `CLAUDE.md`).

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
_Last updated: 2026-12-04_

**Recent changes**
- `lab-player` 0.3.0: fullscreen (F) and the recording frame (V) open with the code column hidden,
  showing only the animation, until H shows it; leaving fullscreen restores the window's choice.
  A behaviour change for every lab with code, hence the minor bump.
- `docs-check` 0.1.2: on Windows, paths starting with the checked repo's own folder name are no
  longer reported as missing.
- CI and publishing: `actions/checkout` and `actions/setup-node` pinned to commit SHAs (the version
  in a comment); Dependabot opens weekly, grouped update PRs for npm and GitHub Actions.
- `site-ui` 0.1.1: no code change, the first release through npm trusted publishing. 0.1.0 was
  published once by hand; npm now refuses direct publishing with a token that bypasses 2FA, so
  "Releasing" describes a hand-made first publish instead of a one-time token.
- `site-ui` 0.1.0 (new): the broad package for generic site components. An Outlook-style calendar
  (day, week, month), the booking calendar (availability, session lengths, requests to confirm or
  decline, a student view of open slots), a modal dialog, and the pure date, slot and layout maths
  (`site-ui/slots` for servers). Themed with `--cal-*` tokens.

**Current state**
- On npm, released through trusted publishing (no token stored): `root-config` 0.1.1,
  `visual-lab` 0.2.1, `lab-player` 0.2.1 (0.3.0 publishes on merge), `docs-check` 0.1.2, `site-ui` 0.1.1.
- `akshay-website`'s labs (HLD, concurrency, LLD) use the player and the page frame; the DSA site uses the player
  (vendored 0.1.0) and still has its own copy of the page frame until it switches.
- No repo `extends` the root tooling config yet.

**Next steps**
- The DSA site vendors `site-ui` 0.1.1 from npm for its `/calendar`.
- Other sites' labs build on `visual-lab` and `lab-player`; other generic site parts go into `site-ui`.
