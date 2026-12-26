// Architecture rules for dependency-cruiser, for any repository: which file may import which.
// Usage in `.dependency-cruiser.mjs`, after `npm i -D dependency-cruiser`:
//   import { layers, noCycles, options, throughIndex } from '@akshayanimateddsa/root-config/dependency-rules';
//   export default { forbidden: [noCycles, ...layers([...]), ...throughIndex([...])], options };
// Folders are given from the repository's root, as regular expression text without `^` or a final `/`.
// A workspace package imported by name is its folder once built and its bare name before that, so a
// layer that is one names both: `(packages/core|@scope/core)`.

/** Matches everything in a folder, or a package's bare name. */
const inside = (folder) => `^${folder}(/|$)`;

/** No file imports itself through others. Type-only imports don't count: they are gone once compiled. */
export const noCycles = {
  name: 'no-cycles',
  severity: 'error',
  comment: 'These files import each other in a circle: move what they share into a module both import.',
  from: {},
  to: { circular: true },
};

/**
 * Layers, lowest first (`['src/rules', 'src/features', 'src/pages']`): a layer may import the ones
 * before it, never one after it.
 */
export const layers = (lowestFirst) =>
  lowestFirst.slice(0, -1).map((layer, i) => ({
    name: `layer:${layer}`,
    severity: 'error',
    comment: `${layer} is below what it imports here: imports point down the layers, never up.`,
    from: { path: inside(layer) },
    to: { path: lowestFirst.slice(i + 1).map(inside) },
  }));

/** Folders other code may import only through their index file. */
export const throughIndex = (folders) =>
  folders.map((folder) => ({
    name: `through-index:${folder}`,
    severity: 'error',
    comment: `Import ${folder} through its index file, not a file inside it.`,
    from: { pathNot: inside(folder) },
    to: { path: inside(folder), pathNot: `^${folder}/index\\.[jt]sx?$` },
  }));

/** How the files are read: own code only, imports as they are after compiling. */
export const options = {
  doNotFollow: { path: '(^|/)(node_modules|dist|vendor)/' },
  tsPreCompilationDeps: false,
  enhancedResolveOptions: { extensions: ['.ts', '.tsx', '.js', '.mjs', '.json'] },
};
