/**
 * The code panel's tabs: a button per file, the open one pressed. A run with one file has none. After a
 * click the box gets the focus back, so the arrow keys still step.
 */
import { h } from '@akshayanimateddsa/visual-lab';
import type { CodeFile } from './code-file.js';

export class CodeTabs {
  readonly el = h('div', { class: 'vz-code-tabs', role: 'group', 'aria-label': 'Files', hidden: '' });
  private buttons: HTMLButtonElement[] = [];

  constructor(private readonly onOpen: (title: string) => void) {}

  show(files: readonly CodeFile[]): void {
    this.buttons = files.map(({ title }) => this.createTab(title));
    this.el.replaceChildren(...this.buttons);
    this.el.hidden = files.length < 2;
  }

  /** Marks a file's tab as the open one, and brings it into view where not all tabs fit. */
  press(title: string): void {
    for (const button of this.buttons) button.setAttribute('aria-pressed', String(button.textContent === title));
    const open = this.buttons.find((button) => button.textContent === title);
    if (open) this.el.scrollTo({ left: open.offsetLeft - (this.el.clientWidth - open.offsetWidth) / 2, behavior: 'smooth' });
  }

  private createTab(title: string): HTMLButtonElement {
    const button = h('button', { class: 'vz-code-tab', type: 'button' }, title);
    button.addEventListener('click', (event) => {
      this.onOpen(title);
      if (event.detail > 0) button.closest<HTMLElement>('.vz')?.focus({ preventScroll: true });
    });
    return button;
  }
}
