// What the checks ask of a path or of a line in a doc. Paths are relative to the root, with `/`.
import { basename, posix } from 'node:path';
import type { Repo } from './files.js';

export const base = (file: string): string => file.split('/').pop() ?? file;
export const dirOf = (file: string): string => posix.dirname(file);

/** The repository's own folder name (its root is an OS path: `\` on Windows). */
export const repoName = (repo: Repo): string => basename(repo.root);

/** A folder as the start of the paths in it: `docs` and `docs/` are both `docs/`. */
export const asPrefix = (dir: string): string => `${dir.replace(/\/$/, '')}/`;

/** Every folder that holds one of `files`, however deep. */
export function foldersOf(files: readonly string[]): Set<string> {
  return new Set(files.flatMap((file) => file.split('/').slice(0, -1).map((_, i, parts) => parts.slice(0, i + 1).join('/'))));
}

/** Whether a file is one agents read their rules from. */
export const isRuleFile = (file: string): boolean => /(^|\/)(AGENTS|CLAUDE)\.md$/.test(file);

/** Whether a line (or the one before it) names one of `names`: its paths and references are another repo's. */
export const namesOther = (lines: readonly string[], { at, names }: { at: number; names: readonly string[] }): boolean =>
  names.some((name) => (lines[at] ?? '').includes(name) || (lines[at - 1] ?? '').includes(name));
