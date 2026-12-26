/**
 * The box's header: title, subtitle and complexity chips. Fullscreen hides it, so it comes with a bar
 * that keeps the topic, and the run's title when that is something else, in view there.
 */
import { h } from '@akshayanimateddsa/visual-lab';
import type { Complexity } from './visualizer-config.js';

/** What the header can show; what is left out stays as it is. */
export interface HeaderText {
  title?: string;
  subtitle?: string;
  complexity?: Complexity[];
}

export class BoxHeader {
  readonly el: HTMLElement;
  /** The bar shown in fullscreen instead. */
  readonly fullscreenBar: HTMLElement;
  private readonly title = h('h3', { class: 'vz-title' });
  private readonly subtitle = h('p', { class: 'vz-subtitle' });
  private readonly complexity = h('div', { class: 'vz-complexity' });
  private readonly barTopic = h('span', { class: 'vz-fs-topic' });
  private readonly barTitle = h('span', { class: 'vz-fs-title' });

  /** `topic`: what the fullscreen bar shows first (none: the title). */
  constructor(private readonly topic: string) {
    this.el = h('header', { class: 'vz-header' }, h('div', { class: 'vz-heading' }, this.title, this.subtitle), this.complexity);
    this.fullscreenBar = h('div', { class: 'vz-fs-bar' }, this.barTopic, this.barTitle);
  }

  show({ title, subtitle, complexity }: HeaderText): void {
    if (title !== undefined) this.showTitle(title);
    if (subtitle !== undefined) this.showSubtitle(subtitle);
    if (complexity) this.complexity.replaceChildren(...complexity.map(chip));
  }

  private showTitle(title: string): void {
    const { topic } = this;
    this.title.textContent = title;
    this.barTopic.textContent = topic || title;
    this.barTitle.textContent = topic && title !== topic ? title : '';
    this.fullscreenBar.hidden = !(topic || title);
  }

  private showSubtitle(subtitle: string): void {
    this.subtitle.textContent = subtitle;
    this.subtitle.hidden = !subtitle;
  }
}

const chip = ({ label, value }: Complexity): HTMLElement => h('span', { class: 'vz-chip' }, h('small', {}, label), value);
