/**
 * The stage: the panels the views are drawn in, one per key of a step's state. It draws a state, can
 * retitle a panel, and finds what a step's views mark to be kept in sight (`vz-follow`).
 */
import { h } from '@akshayanimateddsa/visual-lab';
import type { PanelSpec, RenderContext } from './visualizer-config.js';

export interface Stage {
  el: HTMLElement;
  /** Draws every panel from its part of `state`. */
  draw(state: Record<string, unknown> | undefined, context: RenderContext): void;
  /** New titles by panel key; only a panel created with a title has one to change. */
  retitle(titles: Record<string, string>): void;
  /** What the views mark in the step on screen. */
  marks(): Element[];
}

export function createStage(panels: readonly PanelSpec[]): Stage {
  const titles = new Map(panels.filter((panel) => panel.title).map((panel) => [panel.key, h('header', { class: 'vz-panel-title' }, panel.title)]));
  const el = h('div', { class: 'vz-stage' }, panels.map((panel) => createPanel(panel, titles.get(panel.key))));
  return {
    el,
    draw(state, context) {
      for (const { key, component } of panels) (component.update as (state: unknown, context: RenderContext) => void)(state?.[key], context);
    },
    retitle(newTitles) {
      for (const [key, text] of Object.entries(newTitles)) {
        const title = titles.get(key);
        if (title) title.textContent = text;
      }
    },
    marks: () => [...el.querySelectorAll('.vz-follow')],
  };
}

const createPanel = ({ key, wide, className, component }: PanelSpec, title: HTMLElement | undefined): HTMLElement =>
  h('section', { class: `vz-panel ${wide ? 'is-wide' : ''} ${className ?? ''}`, 'data-panel': key }, title, component.el);
