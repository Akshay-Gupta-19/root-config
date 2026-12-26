// The ADR check: numbers, the template, and the folder's index against the ADRs themselves.
import type { Repo } from './files.js';
import type { Problem } from './problem.js';
import { asPrefix, base } from './repo-paths.js';

const SECTIONS = ['## Context', '## Decision', '## Alternatives considered', '## Consequences'];

interface Adr {
  file: string;
  /** As it is written in the file's name: `0007`. */
  number: string;
  text: string;
  status: string | undefined;
}

interface AdrFolder {
  dir: string;
  adrs: Adr[];
}

const problem = (file: string, message: string): Problem => ({ check: 'adrs', file, message });

/** ADRs are numbered 0001… with no gaps, follow the template, and match their folder's index one to one. */
export function checkAdrs(repo: Repo): Problem[] {
  const dirs = repo.config.adrDirs ?? (repo.exists('docs/decisions') ? ['docs/decisions'] : []);
  return dirs.map((dir) => readFolder(repo, dir)).flatMap((folder) => [...checkNumbers(folder), ...checkTemplates(folder), ...checkIndex(repo, folder)]);
}

function readFolder(repo: Repo, dir: string): AdrFolder {
  const prefix = asPrefix(dir);
  const files = repo.files.filter((file) => file.startsWith(prefix) && /^\d{4}-.+\.md$/.test(file.slice(prefix.length))).sort();
  return { dir, adrs: files.map((file) => readAdr(repo, file)) };
}

function readAdr(repo: Repo, file: string): Adr {
  const text = repo.read(file);
  return { file, number: base(file).slice(0, 4), text, status: /^Status: (.+?)\s*$/m.exec(text)?.[1] };
}

const checkNumbers = ({ adrs }: AdrFolder): Problem[] =>
  adrs.flatMap(({ file, number }, i) => (Number(number) === i + 1 ? [] : [problem(file, `is number ${Number(number)}, expected ${i + 1} (numbers run 0001, 0002, … with no gaps or repeats)`)]));

function checkTemplates({ adrs }: AdrFolder): Problem[] {
  const numbers = new Set(adrs.map(({ number }) => Number(number)));
  return adrs.flatMap((adr) => [...checkHeader(adr), ...checkStatus(adr, numbers), ...checkSections(adr)]);
}

function checkHeader({ file, number, text }: Adr): Problem[] {
  const problems: Problem[] = [];
  if (!text.startsWith(`# ${number}. `)) problems.push(problem(file, `does not start with its title line "# ${number}. Title"`));
  if (!/^Date: \d{4}-\d{2}-\d{2}\s*$/m.test(text)) problems.push(problem(file, 'has no "Date: YYYY-MM-DD" line'));
  return problems;
}

function checkStatus({ file, status }: Adr, numbers: ReadonlySet<number>): Problem[] {
  if (status === undefined) return [problem(file, 'has no "Status:" line')];
  return [...status.matchAll(/[Ss]uperseded by (\d{4})/g)]
    .filter(([, by]) => !numbers.has(Number(by)))
    .map(([, by]) => problem(file, `is superseded by ${by ?? ''}, which does not exist`));
}

const checkSections = ({ file, text }: Adr): Problem[] =>
  SECTIONS.filter((section) => !new RegExp(`^${section}\\s*$`, 'm').test(text)).map((section) => problem(file, `has no "${section}" section`));

function checkIndex(repo: Repo, folder: AdrFolder): Problem[] {
  const index = `${asPrefix(folder.dir)}README.md`;
  if (!repo.files.includes(index)) return folder.adrs.length > 0 ? [problem(index, 'is missing (the ADR index)')] : [];
  const rows = readRows(repo.read(index));
  return [...rows.flatMap((row) => checkRow(row, folder)), ...checkListed(rows, folder)].map((message) => problem(index, message));
}

interface IndexRow {
  number: string;
  /** The ADR's file name, as linked. */
  link: string;
  status: string;
}

const readRows = (text: string): IndexRow[] =>
  [...text.matchAll(/^\|\s*\[(\d{4})\]\(([^)]+)\)\s*\|.*\|\s*([^|]+?)\s*\|\s*$/gm)].map(([, number = '', link = '', status = '']) => ({ number, link, status }));

/** What is wrong with one row of the index. */
function checkRow({ number, link, status }: IndexRow, { dir, adrs }: AdrFolder): string[] {
  const adr = adrs.find(({ file }) => file === asPrefix(dir) + link);
  if (!adr || !link.startsWith(`${number}-`)) return [`lists ${number} (${link}), which is not an ADR in ${dir}`];
  const written = adr.status?.replace(/\s*\(.*\)$/, ''); // the index may leave out a note in brackets
  return written === undefined || written === status ? [] : [`says ${number} is "${status}", the ADR says "${written}"`];
}

/** Each ADR is in the index once. */
const checkListed = (rows: readonly IndexRow[], { adrs }: AdrFolder): string[] =>
  adrs.map(({ file }) => base(file)).flatMap((name) => {
    const count = rows.filter(({ link }) => link === name).length;
    if (count === 1) return [];
    return [count === 0 ? `does not list ${name}` : `lists ${name} ${count} times`];
  });
