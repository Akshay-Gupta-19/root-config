// @akshayanimateddsa/docs-check: checks that a repository's agent docs stay true to it.
// `checkRepo(root)` runs every check and returns the problems; the `docs-check` command (cli.ts)
// prints them and fails when there are any. Settings come from package.json's "docsCheck" block.
import { checkAdrs } from './adrs.js';
import { checkIndexes, checkPairs, checkPaths, checkReadmeStatus, checkRuleSize, checkRuleTree } from './checks.js';
import { loadRepo, readConfig } from './files.js';
import type { DocsCheckConfig } from './files.js';
import { checkLists } from './lists.js';
import type { Problem } from './problem.js';

export type { Problem } from './problem.js';
export type { DocsCheckConfig, Repo } from './files.js';
/** The single checks, for running one at a time. */
export { checkIndexes, checkPairs, checkPaths, checkReadmeStatus, checkRuleSize, checkRuleTree, pathsIn, RULE_LINES } from './checks.js';
export { checkAdrs } from './adrs.js';
export { checkLists, listFiles } from './lists.js';
/** Loading a repository (files and config) for the single checks. */
export { loadRepo, readConfig } from './files.js';

/** Runs every check on the repository at `root` (warnings included); `config` defaults to its package.json "docsCheck" block. */
export function checkRepo(root: string, config: DocsCheckConfig = readConfig(root)): Problem[] {
  const repo = loadRepo(root, config);
  return [checkPairs, checkRuleTree, checkPaths, checkAdrs, checkLists, checkReadmeStatus, checkIndexes, checkRuleSize].flatMap((check) => check(repo));
}
