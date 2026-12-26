// Which package may import which (AGENTS.md "Dependency boundaries"), checked by `npm run lint`.
// A package is imported by its published name, which is a folder here once it is built.
import { noCycles, options } from './dependency-rules.js';

const ANY_PACKAGE = ['^@akshayanimateddsa/', '^packages/'];

export default {
  forbidden: [
    noCycles,
    {
      name: 'packages-stand-alone',
      severity: 'error',
      comment: 'These packages depend on no other package here.',
      from: { path: '^packages/(visual-lab|docs-check|site-ui)/' },
      to: { path: ANY_PACKAGE, pathNot: '^packages/$1/' },
    },
    {
      name: 'lab-player-on-visual-lab',
      severity: 'error',
      comment: 'lab-player builds on visual-lab only.',
      from: { path: '^packages/lab-player/' },
      to: { path: ANY_PACKAGE, pathNot: '^(@akshayanimateddsa/visual-lab|packages/(visual-lab|lab-player)/)' },
    },
  ],
  options,
};
