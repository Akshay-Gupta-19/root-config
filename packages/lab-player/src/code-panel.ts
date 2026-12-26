/**
 * The code panel: Java source with the current step's line(s) highlighted, a copy button and the
 * text-size dropdown (code-size.ts). A run may bring several files (code-file.ts): each is a tab
 * (code-tabs.ts), a step opens the one it is about, and the viewer may open any other until the next step.
 * Lines can also be marked red / green for a whole run (a mistakes page's wrong and fixed code). The
 * visualizer adds its code fullscreen buttons to the header with `addTool`.
 */
import { h } from '@akshayanimateddsa/visual-lab';
import { fileNamed, type CodeFile } from './code-file.js';
import { CodeLines } from './code-lines.js';
import { createCodeSizePicker } from './code-size.js';
import { CodeTabs } from './code-tabs.js';
import { createCopyButton } from './copy-button.js';

/** Lines to mark for a whole run, in its first file: `bug` red, `fix` green (1-based). */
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
  /** Shows these files, the first one open; more than one: as tabs (hidden while there are none). */
  setFiles(files: readonly CodeFile[]): void;
  mark(marks?: CodeMarks): void;
  /** Highlights the step's line(s) in `file` (its title; default the first), opening it, and scrolls the first into view inside the panel. */
  highlight(line: number | number[] | null | undefined, file?: string): void;
}

export const createCodePanel = ({ title = 'Java' }: { title?: string } = {}): CodePanel => new FilesPanel(title);

/** What a step points at. */
interface Spot {
  file: CodeFile | undefined;
  line: number | number[];
}

class FilesPanel implements CodePanel {
  readonly el: HTMLElement;
  private readonly heading: HTMLElement;
  private readonly tools: HTMLElement;
  private readonly lines = new CodeLines();
  private readonly tabs = new CodeTabs((title) => this.open(fileNamed(this.files, title)));
  private files: readonly CodeFile[] = [];
  private shown: CodeFile | undefined;
  private spot: Spot = { file: undefined, line: [] };
  private marks: CodeMarks = {};

  constructor(private title: string) {
    this.heading = h('span', {}, title);
    this.tools = h('span', { class: 'vz-code-tools' }, createCopyButton(() => this.lines.text));
    const header = h('header', { class: 'vz-side-title vz-code-head' }, this.heading, this.tools);
    this.el = h('section', { class: 'vz-code', 'aria-label': 'Code' }, header, this.tabs.el, this.lines.el);
    this.tools.append(createCodeSizePicker(this.el));
  }

  addTool(button: HTMLElement): void {
    this.tools.lastElementChild?.before(button);
  }

  setCode(source: string | null | undefined, title?: string): void {
    this.title = title || this.title;
    this.setFiles([{ title: this.title, source: source ?? '' }]);
  }

  setFiles(files: readonly CodeFile[]): void {
    this.files = files;
    this.marks = {};
    this.shown = undefined;
    this.spot = { file: files[0], line: [] };
    this.heading.textContent = files.length > 1 ? 'Files' : (files[0]?.title ?? this.title);
    this.tabs.show(files);
    this.open(files[0]);
    this.el.hidden = !files.some(({ source }) => source.trim());
  }

  mark(marks: CodeMarks = {}): void {
    this.marks = marks;
    this.paint();
  }

  highlight(line: number | number[] | null | undefined, file?: string): void {
    this.spot = { file: fileNamed(this.files, file), line: line ?? [] };
    this.open(this.spot.file);
  }

  /** Shows a file, with the step's lines lit when the step is about it. */
  private open(file: CodeFile | undefined): void {
    if (file !== this.shown) this.lines.show(file ?? { title: '', source: '' });
    this.shown = file;
    this.tabs.press(file?.title ?? '');
    this.paint();
  }

  private paint(): void {
    const { bug = [], fix = [] } = this.shown === this.files[0] ? this.marks : {};
    this.lines.toggle('is-bug', bug);
    this.lines.toggle('is-fix', fix);
    const [first] = this.lines.toggle('is-current', this.shown === this.spot.file ? this.spot.line : []);
    if (first) this.lines.scrollTo(first);
  }
}
