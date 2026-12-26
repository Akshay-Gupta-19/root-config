/**
 * The step log's button in the controls (step-log.ts): a click starts a session, the next one ends it and
 * hands its log over. While it runs the button shows a red dot and how many steps the log has. It has no
 * key: a slip of the hand must not end a lecture's log. Styles: `.vz-log*` in `css/player.css`.
 */
import { h } from '@akshayanimateddsa/visual-lab';
import { ICONS } from './icons.js';
import type { StepLog, StepLogRecorder } from './step-log.js';
import { createToolButton, setLabel } from './tool-button.js';

export class StepLogButton {
  readonly el = createToolButton({ tool: 'step-log', icon: ICONS.stepLog, className: 'vz-log' });
  private readonly count = h('span', { class: 'vz-log-count' });

  /** Leaving the page ends a running session too, so its log still reaches `onLog`. */
  constructor(private readonly recorder: StepLogRecorder, private readonly onLog: (log: StepLog) => void) {
    this.el.append(this.count);
    this.el.addEventListener('click', (event) => {
      // The player ignores its keys while a button has the focus: after a mouse click, give it back to the box
      // (first, so a dialog the site opens for the log gives it back there too).
      if (event.detail > 0) this.el.closest<HTMLElement>('.vz')?.focus({ preventScroll: true });
      if (recorder.running) this.finish();
      else recorder.start();
      this.update();
    });
    window.addEventListener('pagehide', () => this.finish());
    this.update();
  }

  update(): void {
    const { running, count } = this.recorder;
    this.el.setAttribute('aria-pressed', String(running));
    setLabel(this.el, running ? 'Stop the step log' : 'Step log: note when each step is on screen');
    this.count.textContent = running ? String(count) : '';
  }

  private finish(): void {
    const log = this.recorder.stop();
    this.update();
    if (log) this.onLog(log);
  }
}
