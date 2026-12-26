// The roadmap list check: item numbers used once, and references that name an item.
import type { Repo } from './files.js';
import type { Problem } from './problem.js';
import { asPrefix, base, isRuleFile, namesOther } from './repo-paths.js';

const ITEM = /^\s*- (?:\[[ xX]\] )?\*\*([A-Z])(\d+)\./gm;

/** The roadmap list files a repository's config names. */
export function listFiles(repo: Repo): string[] {
  const specs = repo.config.lists ?? ['docs/roadmap/'];
  return [...new Set(specs.flatMap((spec) => {
    if (spec.startsWith('**/')) return repo.files.filter((file) => base(file) === spec.slice(3));
    if (spec.endsWith('/')) return repo.files.filter((file) => file.startsWith(spec) && file.endsWith('.md') && !file.slice(spec.length).includes('/'));
    return repo.files.includes(spec) ? [spec] : [];
  }))].sort();
}

/**
 * Each list numbers its items (`- [ ] **F3. Title**`) with no number repeated, and every reference
 * like `F3` in the rule files, the root `README.md` and `ROADMAP.md`, and the lists names an item
 * (other docs, such as specs, use codes of their own; ADRs are never edited). A line that names, or follows one that
 * names, another repository refers to that repository's items, and is skipped.
 */
export function checkLists(repo: Repo): Problem[] {
  const lists = listFiles(repo).map((file) => ({ file, ids: itemsIn(repo.read(file)) }));
  return [...lists.flatMap(checkRepeats), ...checkReferences(repo, new Set(lists.flatMap(({ ids }) => ids)))];
}

const itemsIn = (text: string): string[] => [...text.matchAll(ITEM)].map(([, letter = '', number = '']) => letter + number);

const checkRepeats = ({ file, ids }: { file: string; ids: readonly string[] }): Problem[] =>
  ids.filter((id, i) => ids.indexOf(id) !== i).map((id) => ({ check: 'lists', file, message: `numbers two items ${id} (a number is used once, for good)` }));

function checkReferences(repo: Repo, items: ReadonlySet<string>): Problem[] {
  if (items.size === 0) return [];
  const known = new Set([...items, ...(repo.config.ignoreRefs ?? [])]);
  const letters = [...new Set([...items].map((id) => id.charAt(0)))].join('');
  const reference = new RegExp(`(?<![\\w./-])([${letters}])([1-9]\\d*)(?![\\w-])`, 'g');
  return filesWithReferences(repo).flatMap((file): Problem[] => {
    const missing = new Set(ownLines(repo, file).flatMap((line) => [...line.matchAll(reference)].map(([id]) => id)).filter((id) => !known.has(id)));
    return [...missing].map((id) => ({ check: 'lists', file, message: `refers to ${id}, which is not an item in any roadmap list` }));
  });
}

function filesWithReferences(repo: Repo): string[] {
  const lists = new Set(listFiles(repo));
  const adrFolders = (repo.config.adrDirs ?? ['docs/decisions']).map(asPrefix);
  return repo.files
    .filter((file) => lists.has(file) || isRuleFile(file) || /^(README|ROADMAP)\.md$/.test(file))
    .filter((file) => !adrFolders.some((dir) => file.startsWith(dir)));
}

/** The lines that are about this repository. */
function ownLines(repo: Repo, file: string): string[] {
  const lines = repo.read(file).split('\n');
  return lines.filter((_, at) => !namesOther(lines, { at, names: repo.config.otherRepos ?? [] }));
}
