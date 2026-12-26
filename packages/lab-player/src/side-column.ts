/**
 * The side column: the code and the variables, and when it shows. It shows while it has content and
 * the viewer hasn't hidden it (H). Fullscreen (F) shows it as the window does; the recording frame (V)
 * keeps a reel clean: it opens without it, until H shows it; the code modes are only it. Entering F or
 * leaving fullscreen brings back the window's choice.
 */
import { h } from '@akshayanimateddsa/visual-lab';
import { createCodePanel, type CodePanel } from './code-panel.js';
import { isCodeMode, type FullscreenMode } from './fullscreen.js';
import type { Frame } from './trace.js';
import { createVarsPanel } from './vars-panel.js';
import type { CodeOptions } from './visualizer-config.js';
import { createShowHideToggle, type ShowHideToggle } from './view-toggles.js';

export interface SideColumnOptions {
  codeTitle: string;
  showVars: boolean;
  /** The column came or went. */
  onShown: (shown: boolean) => void;
  /** The viewer hid or showed the code, so the stage's width changed. */
  onToggle: () => void;
}

export class SideColumn {
  readonly el: HTMLElement;
  /** The button that hides and shows the code (H); hidden itself when there is nothing to hide. */
  readonly toggle: ShowHideToggle;
  readonly codePanel: CodePanel;
  private readonly varsPanel = createVarsPanel();
  private mode: FullscreenMode = null;
  private visible = true;
  private visibleInWindow = true;

  constructor(private readonly options: SideColumnOptions) {
    this.codePanel = createCodePanel({ title: options.codeTitle });
    this.el = h('aside', { class: 'vz-side' }, this.codePanel.el, options.showVars ? this.varsPanel.el : null);
    this.toggle = createShowHideToggle('code', (visible) => {
      this.visible = visible;
      this.refresh();
      options.onToggle();
    });
  }

  hasContent(): boolean {
    return !this.codePanel.el.hidden || (this.options.showVars && !this.varsPanel.el.hidden);
  }

  /** Shows the files, or else the one listing; with neither, what is there stays. */
  setCode({ files, code, codeTitle }: CodeOptions): void {
    if (files) this.codePanel.setFiles(files);
    else if (code !== undefined) this.codePanel.setCode(code, codeTitle);
    this.refresh();
  }

  /** Shows a step's lines and variables; `previous` is the step before, to mark what changed. */
  show(frame: Frame, previous: Frame | undefined): void {
    this.codePanel.highlight(frame.line, frame.file);
    this.varsPanel.update(frame.vars, previous?.vars);
    this.refresh();
  }

  enterMode(mode: FullscreenMode): void {
    if (mode !== this.mode) {
      if (this.mode === null) this.visibleInWindow = this.visible;
      this.mode = mode;
      this.startMode();
    }
    this.refresh();
  }

  /** What a mode starts with; the code modes leave the viewer's choice alone. */
  private startMode(): void {
    if (isCodeMode(this.mode)) return;
    const visible = this.mode !== 'frame' && this.visibleInWindow;
    if (visible !== this.visible) this.toggle.setVisible(visible);
  }

  private refresh(): void {
    const codeOnly = isCodeMode(this.mode);
    this.el.hidden = !(this.visible || codeOnly) || !this.hasContent();
    this.toggle.hidden = codeOnly || !this.hasContent();
    this.options.onShown(!this.el.hidden);
  }
}
