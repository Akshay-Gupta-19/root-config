/**
 * The operation being run ("add(5)", "sumRange(0, 2)"): it pops up above the drawing when it changes
 * and stays while the steps carry the same one. Its row keeps its height for the whole run (hidden
 * only when no step has one), so the drawing never jumps. A label, not a sentence.
 */
import { h, replayClass } from '@akshayanimateddsa/visual-lab';
import type { Frame } from './trace.js';

export class OpPopup {
  readonly el: HTMLElement;
  private readonly label = h('span', { class: 'vz-op-text' });
  private runOp: string | null = null;
  private shown: string | null = null;

  constructor() {
    this.el = h('div', { class: 'vz-op', hidden: true, 'aria-live': 'polite' }, this.label);
    this.label.addEventListener('animationend', () => this.label.classList.remove('is-popping'));
  }

  /** A run was loaded; `runOp` is its own call, for the steps that name no operation. */
  load(frames: readonly Frame[], runOp: string | null): void {
    this.runOp = runOp;
    this.shown = null;
    this.el.hidden = !frames.some((frame) => this.opOf(frame));
  }

  /** The operation shown with a step, if any. */
  opOf(frame: Frame): string | null {
    return (frame.op === undefined ? this.runOp : frame.op) || null;
  }

  /** Shows a step's operation, popping up when it is a new one. */
  pop(frame: Frame): void {
    const before = this.shown;
    this.show(frame);
    if (this.shown && this.shown !== before) replayClass(this.label, 'is-popping');
  }

  /** Shows it without the pop, for a jump or a load. */
  show(frame: Frame): void {
    const op = this.opOf(frame);
    this.label.classList.toggle('is-empty', !op);
    if (op === this.shown) return;
    this.shown = op;
    this.label.textContent = op ?? '';
  }
}
