import globals from 'globals';
import base from './eslint.config.base.js';

export default [
  ...base,
  // Package build output (the base config ignores only the root's dist/), and Gradle's.
  { ignores: ['packages/*/dist/**', 'packages/android-shell/**/build/**', 'packages/android-shell/.gradle/**'] },
  // The visual-lab, lab-player and site-ui packages run in the browser.
  // Browser tests run part of their code inside the page (page.evaluate).
  { files: ['test/browser/**', 'packages/*/test/browser/**'], languageOptions: { globals: globals.browser } },
  { files: ['packages/visual-lab/src/**', 'packages/lab-player/src/**', 'packages/site-ui/src/**'], languageOptions: { globals: globals.browser } },
];
