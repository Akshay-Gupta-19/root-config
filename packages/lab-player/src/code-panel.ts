/**
 * The code panel: Java source with the current step's line(s) highlighted, a copy button and the
 * text-size dropdown (code-size.ts). Lines can also be marked red / green for a whole run (a mistakes page's wrong and fixed
 * code). The visualizer adds its code fullscreen buttons to the header with `addTool`.
 */
import { h } from '@akshayanimateddsa/visual-lab';
import { createCodeSizePicker } from './code-size.js';
import { createCopyButton } from './copy-button.js';
import { highlightJava } from './java.js';

/** Lines to mark for a whole run: `bug` red, `fix` green (1-based). */
export interface CodeMarks {
  bug?: number | number[];
  fix?: number | number[];
}

export interface CodePanel {
  el: HTMLElement;
  /** Adds a button to the header, just before the text-size dropdown. */
  addTool(button: HTMLElement): void;
  /** Shows `source` (hidden while empty); `title` replaces the header's language label. */
  setCode(source: string | null | undefined, title?: string): void;
  mark(marks?: CodeMarks): void;
  /** Highlights the step's line(s) and scrolls the first into view inside the panel. */
  highlight(line: number | number[] | null | undefined): void;
}

export const createCodePanel = ({ title = 'Java' }: { title?: string } = {}): CodePanel => new CodeLines(title);

class CodeLines implements CodePanel {
  readonly el: HTMLElement;
  private readonly title: HTMLElement;
  private readonly tools: HTMLElement;
  private readonly list = h('ol', { class: 'vz-code-lines' });
  private text = '';
  private lines: HTMLLIElement[] = [];

  constructor(title: string) {
    this.title = h('span', {}, title);
    this.tools = h('span', { class: 'vz-code-tools' }, createCopyButton(() => this.text));
    this.el = h('section', { class: 'vz-code', 'aria-label': 'Code' }, h('header', { class: 'vz-side-title vz-code-head' }, this.title, this.tools), this.list);
    this.tools.append(createCodeSizePicker(this.el));
  }

  addTool(button: HTMLElement): void {
    this.tools.lastElementChild?.before(button);
  }

  setCode(source: string | null | undefined, title?: string): void {
    if (title) this.title.textContent = title;
    this.text = withoutOuterBlankLines(source ?? '');
    this.el.hidden = !this.text;
    this.lines = this.text.split('\n').map(codeLine);
    this.list.replaceChildren(...this.lines);
  }

  mark({ bug = [], fix = [] }: CodeMarks = {}): void {
    this.toggleLines('is-bug', bug);
    this.toggleLines('is-fix', fix);
  }

  highlight(line: number | number[] | null | undefined): void {
    const [first] = this.toggleLines('is-current', line ?? []);
    if (first) this.scrollTo(first);
  }

  /** Gives `className` to these lines (1-based) and to no other; the lines that have it now. */
  private toggleLines(className: string, numbers: number | number[]): HTMLLIElement[] {
    const wanted = new Set([numbers].flat());
    this.lines.forEach((line, i) => line.classList.toggle(className, wanted.has(i + 1)));
    return this.lines.filter((_, i) => wanted.has(i + 1));
  }

  /** Brings a line to the middle of the panel, without scrolling the page itself. */
  private scrollTo(line: HTMLLIElement): void {
    const top = line.offsetTop - this.list.clientHeight / 2 + line.offsetHeight / 2;
    this.list.scrollTo({ top, behavior: 'smooth' });
  }
}

const withoutOuterBlankLines = (source: string): string => source.replace(/^\n+|\s+$/g, '');

function codeLine(source: string): HTMLLIElement {
  const line = h('li');
  line.innerHTML = highlightJava(source) || ' ';
  return line;
}
