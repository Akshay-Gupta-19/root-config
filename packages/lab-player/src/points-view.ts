/**
 * A presenter's points alone, as big as the stage allows: the drawing of a lab that has no algorithm,
 * for recording a talk (`pointSteps` in `points.ts` turns the typed text into steps). A view like the
 * `visual-lab` ones (`el` + `update(state)`); styles: `.vz-points` in `css/player.css`.
 *
 * State: { points: string[] }, each a word or two, drawn as plain text.
 */
import { h } from '@akshayanimateddsa/visual-lab';

export interface PointsState {
  points: readonly string[];
}

export class PointsView {
  readonly el: HTMLUListElement = h('ul', { class: 'vz-points' });

  update(state: PointsState | null | undefined): void {
    this.el.replaceChildren(...(state?.points ?? []).map((point) => h('li', {}, point)));
  }
}
