// The checks, each a function from a loaded repository to the problems it finds; the longer ones have
// files of their own (adrs.ts, lists.ts). They are mechanical: whether a description is still true, or a
// rule sits at the right level, is left to a person or an agent reading the docs. `checkRepo`
// (index.ts) runs them all.
import { posix } from 'node:path';
import type { Repo } from './files.js';
import type { Problem } from './problem.js';
import { asPrefix, base, dirOf, foldersOf, isRuleFile, namesOther, repoName } from './repo-paths.js';

/** Every `AGENTS.md` has a `CLAUDE.md` beside it that loads it with `@AGENTS.md`; no `AGENT.md` (the name before 0.2.0) is left. */
export function checkPairs(repo: Repo): Problem[] {
  const old = repo.files.filter((file) => base(file) === 'AGENT.md').map((file): Problem => ({ check: 'pairs', file, message: 'is the old name: rename it to AGENTS.md, which coding agents load by themselves' }));
  const unpaired = repo.files.filter((file) => base(file) === 'AGENTS.md').flatMap((agent): Problem[] => {
    const claude = dirOf(agent) === '.' ? 'CLAUDE.md' : `${dirOf(agent)}/CLAUDE.md`;
    if (!repo.files.includes(claude)) return [{ check: 'pairs', file: agent, message: `has no CLAUDE.md beside it (${claude})` }];
    if (!/^@AGENTS\.md\s*$/m.test(repo.read(claude))) return [{ check: 'pairs', file: claude, message: 'does not load its AGENTS.md (a line `@AGENTS.md`)' }];
    return [];
  });
  return [...old, ...unpaired];
}

/**
 * The root `AGENTS.md`'s rule tree names every other `AGENTS.md` (by its folder and file name, e.g.
 * `kit/AGENTS.md`), and every `.../AGENTS.md` written in a rule file's code block exists.
 */
export function checkRuleTree(repo: Repo): Problem[] {
  const agents = repo.files.filter((file) => base(file) === 'AGENTS.md');
  if (agents.length === 0) return [];
  if (!agents.includes('AGENTS.md')) return [{ check: 'rule-tree', file: 'AGENTS.md', message: 'the repository has AGENTS.md files below its root but none at the root' }];
  const root = repo.read('AGENTS.md');
  const unnamed = agents.filter((file) => file !== 'AGENTS.md' && !root.includes(`${base(dirOf(file))}/AGENTS.md`));
  return [
    ...unnamed.map((file): Problem => ({ check: 'rule-tree', file: 'AGENTS.md', message: `the rule tree does not name ${file}` })),
    ...agents.flatMap((agent) => namedInVain(repo, { agent, agents })),
  ];
}

/** Code blocks (``` fenced) of a markdown text. */
const codeBlocks = (text: string): string[] => [...text.matchAll(/^```[^\n]*\n([\s\S]*?)^```/gm)].map(([, body]) => body ?? '');

/** The rule files a rule file's tree names that don't exist (other repositories' aside). */
function namedInVain(repo: Repo, { agent, agents }: { agent: string; agents: readonly string[] }): Problem[] {
  const others = new Set([...(repo.config.otherRepos ?? []), repoName(repo)]);
  return codeBlocks(repo.read(agent))
    .flatMap((block) => [...block.matchAll(/[\w.-]+(?:\/[\w.-]+)*\/AGENTS\.md/g)].map(([token]) => token))
    .filter((token) => !others.has(token.split('/')[0] ?? '') && !agents.some((file) => file === token || file.endsWith(`/${token}`)))
    .map((token) => ({ check: 'rule-tree', file: agent, message: `its rule tree names ${token}, which does not exist` }));
}

const BUILD = /^(dist|build|out|node_modules|coverage)(\/|$)/;
const PATH_EXT = /\.(md|ts|tsx|js|mjs|cjs|json|jsonc|astro|css|html|ya?ml|sql|txt|sh|toml)$/;

/** File and folder paths written in backticks or as markdown link targets. */
export function pathsIn(text: string): string[] {
  const ticks = [...text.matchAll(/`([^`\s]+)`/g)].map(([, token]) => token ?? '');
  const links = [...text.matchAll(/\]\(([^)\s]+)\)/g)].map(([, target]) => (target ?? '').replace(/#.*$/, ''));
  return [...ticks, ...links]
    .map((token) => token.replace(/[),.:;]+$/, '').replace(/^\.\//, ''))
    .filter((token) => PATH_EXT.test(token) || /[\w-]\/$/.test(token))
    .filter((token) => !/[<>*{}|$=]|NNNN|^[a-z]+:|^@|^\/|^#|\s/.test(token))
    .filter((token) => !/^\.[\w.]+$/.test(token) && !BUILD.test(token)); // a bare extension (`.ts`), build output
}

/**
 * Every file or folder a rule file (`AGENTS.md`, `CLAUDE.md`) names exists in the repository: from
 * the doc's folder, from the root, or as the end of any path in it (a path may start with the
 * repository's own folder name). Paths outside the repository
 * (`../`), on a line naming another repository, or in `ignorePaths` are skipped.
 */
export function checkPaths(repo: Repo): Problem[] {
  const everything = [...repo.files, ...foldersOf(repo.files)];
  return repo.files.filter(isRuleFile).flatMap((doc): Problem[] => {
    const missing = new Set(ownPaths(repo, doc).filter((path) => !isThere(repo, { doc, path, everything })));
    return [...missing].map((path) => ({ check: 'paths', file: doc, message: `names ${path}, which does not exist` }));
  });
}

/** The paths a doc names that are this repository's to have. */
function ownPaths(repo: Repo, doc: string): string[] {
  const { otherRepos: names = [], ignorePaths = [] } = repo.config;
  const lines = repo.read(doc).split('\n');
  return lines
    .flatMap((line, at) => (namesOther(lines, { at, names }) ? [] : pathsIn(line)))
    .filter((path) => !isIgnored(path, ignorePaths) && !names.includes(withoutOwnName(repo, path).split('/')[0] ?? ''));
}

/** Whether `path` matches an `ignorePaths` entry: the same path, or one under an entry ending in `/`. */
const isIgnored = (path: string, ignore: readonly string[]): boolean =>
  ignore.some((entry) => path === entry || (entry.endsWith('/') && path.startsWith(entry)));

/** `this-repo/x/` is `x`. */
function withoutOwnName(repo: Repo, path: string): string {
  const own = `${repoName(repo)}/`;
  const bare = path.replace(/\/$/, '');
  return bare.startsWith(own) ? bare.slice(own.length) : bare;
}

function isThere(repo: Repo, { doc, path, everything }: { doc: string; path: string; everything: readonly string[] }): boolean {
  const bare = withoutOwnName(repo, path);
  const fromDoc = posix.normalize(posix.join(dirOf(doc), bare));
  if (bare.startsWith('../')) return fromDoc.startsWith('../') || repo.exists(fromDoc); // outside: a sibling repo's file
  return repo.exists(fromDoc) || repo.exists(bare) || everything.some((known) => known.endsWith(`/${bare}`));
}

/** The root README.md has a `## Status` section dated `_Last updated: YYYY-MM-DD_`. */
export function checkReadmeStatus(repo: Repo): Problem[] {
  if (repo.config.readmeStatus === false) return [];
  if (!repo.files.includes('README.md')) return [{ check: 'readme-status', file: 'README.md', message: 'is missing' }];
  const status = /^## Status\s*$([\s\S]*)/m.exec(repo.read('README.md'))?.[1];
  if (status === undefined) return [{ check: 'readme-status', file: 'README.md', message: 'has no "## Status" section' }];
  if (!/^_Last updated: \d{4}-\d{2}-\d{2}_\s*$/m.test(status)) return [{ check: 'readme-status', file: 'README.md', message: 'its Status section has no "_Last updated: YYYY-MM-DD_" line' }];
  return [];
}

/** The default size, in lines, above which a rule file gets a `rule-size` warning. */
export const RULE_LINES = 150;

/**
 * A soft warning (never a failure) for each rule file (`AGENTS.md`, `CLAUDE.md`) longer than
 * `ruleLines`: rule files are read in every session, so the fix is to move rules down to the
 * folder they apply to, or reference material to a doc read only when needed, never to cut rules.
 */
export function checkRuleSize(repo: Repo): Problem[] {
  const limit = repo.config.ruleLines ?? RULE_LINES;
  return repo.files
    .filter(isRuleFile)
    .map((file) => ({ file, lines: repo.read(file).trimEnd().split('\n').length }))
    .filter(({ lines }) => lines > limit)
    .map(({ file, lines }) => ({ check: 'rule-size', file, warning: true, message: `has ${String(lines)} lines (soft limit ${String(limit)}): move rules down to their folder, or reference material to a doc read when needed` }));
}

/** Each folder in `indexes` has an index file (`index.ts`, `index.js` or `index.mjs`): the catalogue to search before writing new code. */
export function checkIndexes(repo: Repo): Problem[] {
  return (repo.config.indexes ?? []).flatMap((dir): Problem[] => {
    const folder = asPrefix(dir);
    if (['index.ts', 'index.js', 'index.mjs'].some((name) => repo.files.includes(folder + name))) return [];
    return [{ check: 'indexes', file: folder.slice(0, -1), message: 'has no index file (index.ts, index.js or index.mjs) listing what it holds' }];
  });
}
