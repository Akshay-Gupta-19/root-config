/**
 * The code panel's numbered lines: a file's source, Java coloured and text as it is, lines marked for
 * the whole run or highlighted for a step, and the scroll that brings a step's line into view.
 */
import { escapeHtml, h } from '@akshayanimateddsa/visual-lab';
import type { CodeFile } from './code-file.js';
import { highlightJava } from './java.js';

export class CodeLines {
  readonly el = h('ol', { class: 'vz-code-lines' });
  /** The source as shown: without the blank lines around it. */
  text = '';
  private lines: HTMLLIElement[] = [];

  show({ source, language = 'java' }: CodeFile): void {
    this.text = withoutOuterBlankLines(source);
    this.el.classList.toggle('is-text', language === 'text');
    const toHtml = language === 'text' ? escapeHtml : highlightJava;
    this.lines = this.text.split('\n').map((line) => lineElement(toHtml(line)));
    this.el.replaceChildren(...this.lines);
  }

  /** Gives `className` to these lines (1-based) and to no other; the lines that have it now. */
  toggle(className: string, numbers: number | number[]): HTMLLIElement[] {
    const wanted = new Set([numbers].flat());
    this.lines.forEach((line, i) => line.classList.toggle(className, wanted.has(i + 1)));
    return this.lines.filter((_, i) => wanted.has(i + 1));
  }

  /** Brings a line to the middle of the panel, without scrolling the page itself. */
  scrollTo(line: HTMLLIElement): void {
    const top = line.offsetTop - this.el.clientHeight / 2 + line.offsetHeight / 2;
    this.el.scrollTo({ top, behavior: 'smooth' });
  }
}

const withoutOuterBlankLines = (source: string): string => source.replace(/^\n+|\s+$/g, '');

function lineElement(html: string): HTMLLIElement {
  const line = h('li');
  line.innerHTML = html || ' ';
  return line;
}
