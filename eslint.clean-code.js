// The clean code rules a script can hold, for any JavaScript or TypeScript repository: part of
// eslint.config.base.js, and exported alone (`@akshayanimateddsa/root-config/clean-code`) for a
// plain JavaScript one. Core ESLint rules only, so it needs no plugin and no parser.
// The size limits are a step looser than good practice asks (about 20 lines, two arguments, two
// nested blocks): they stop what is clearly too big without making anyone split a function badly.
const countCodeOnly = { skipBlankLines: true, skipComments: true };

const FLAG_ARGUMENT =
  'A flag argument makes one function do two jobs: write two named functions, or take an options object.';
const CHANGING_MODULE_STATE =
  'A module-level variable that changes is hidden shared state: pass it in, or hold it in the object that owns it.';

/** The rules themselves, on every file. */
export const cleanCode = [
  {
    name: 'clean-code',
    rules: {
      'max-lines': ['error', { max: 400, ...countCodeOnly }],
      'max-lines-per-function': ['error', { max: 30, ...countCodeOnly }],
      'max-params': ['error', 3],
      'max-depth': ['error', 3],
      complexity: ['error', 12],
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-else-return': ['error', { allowElseIf: false }],
      'no-lonely-if': 'error',
      'no-nested-ternary': 'error',
      'no-param-reassign': 'error',
      'no-restricted-syntax': [
        'error',
        { selector: ':function > Identifier.params > TSTypeAnnotation > TSBooleanKeyword', message: FLAG_ARGUMENT },
        { selector: ':function > AssignmentPattern.params > Literal[raw=/^(true|false)$/]', message: FLAG_ARGUMENT },
        { selector: 'Program > VariableDeclaration[kind="let"]', message: CHANGING_MODULE_STATE },
        { selector: 'Program > ExportNamedDeclaration > VariableDeclaration[kind="let"]', message: CHANGING_MODULE_STATE },
      ],
    },
  },
];

/** Lifts the size limits, and only those, from `files`: tests, and content written as code. */
export const withoutSizeLimits = (files) => ({
  name: 'clean-code/without-size-limits',
  files,
  rules: { 'max-lines': 'off', 'max-lines-per-function': 'off' },
});

/** Where tests usually live. */
export const TEST_FILES = ['**/test/**', '**/tests/**', '**/*.test.*'];

export default [...cleanCode, withoutSizeLimits(TEST_FILES)];
