/** The step note under the drawing: the step's number and its explanation, in the step's tone. */
import { h, richText } from '@akshayanimateddsa/visual-lab';
import type { Frame } from './trace.js';

export interface StepNote {
  el: HTMLElement;
  /** A run was loaded: the note is hidden when none of its steps has one (a talk's). */
  load(frames: readonly Frame[]): void;
  show(frame: Frame, place: { index: number; total: number }): void;
}

export function createStepNote(): StepNote {
  const text = h('p', { class: 'vz-note-text' });
  const step = h('span', { class: 'vz-note-step' });
  const el = h('div', { class: 'vz-note', 'aria-live': 'polite' }, step, text);
  return {
    el,
    load(frames) {
      el.hidden = !frames.some((frame) => frame.note);
    },
    show({ note, tone }, { index, total }) {
      step.textContent = `${index + 1}/${total}`;
      text.innerHTML = richText(note);
      el.dataset['tone'] = (tone as Frame['tone'] | undefined) ?? 'info'; // hand-made frames may leave it out
    },
  };
}
