/**
 * The variables panel: the variables in scope for the current step. A variable is marked as changed
 * when it differs from the *previous frame* (not the previously shown one), so the marks are the
 * same whether you arrive by stepping or scrubbing.
 */
import { h, replayClass } from '@akshayanimateddsa/visual-lab';

const format = (value: unknown): string => {
  if (value === null) return 'null';
  if (value === undefined) return '–';
  if (Array.isArray(value)) return `[${value.map(format).join(', ')}]`;
  return String(value);
};

export interface VarsPanel {
  el: HTMLElement;
  update(vars?: Record<string, unknown>, previous?: Record<string, unknown>): void;
}

export const createVarsPanel = ({ title = 'Variables' }: { title?: string } = {}): VarsPanel => new VarsList(title);

type Vars = Record<string, unknown>;

class VarsList implements VarsPanel {
  readonly el: HTMLElement;
  private readonly list = h('dl', { class: 'vz-vars' });
  private readonly items = new Map<string, VarItem>();

  constructor(title: string) {
    this.el = h('section', { class: 'vz-vars-panel', 'aria-label': title }, h('header', { class: 'vz-side-title' }, title), this.list);
  }

  update(vars: Vars = {}, previous: Vars = {}): void {
    const names = Object.keys(vars);
    this.el.hidden = names.length === 0;
    const items = names.map((name) => this.itemFor(name));
    this.list.replaceChildren(...items.map((item) => item.el)); // the step's variables only, in its order
    names.forEach((name, i) => {
      const isChanged = name in previous && format(previous[name]) !== format(vars[name]);
      items[i]?.show({ text: format(vars[name]), isChanged });
    });
  }

  private itemFor(name: string): VarItem {
    const item = this.items.get(name) ?? new VarItem(name);
    this.items.set(name, item);
    return item;
  }
}

/** One variable: its name and its value now. */
class VarItem {
  readonly el: HTMLElement;
  private readonly value = h('dd');

  constructor(name: string) {
    this.el = h('div', { class: 'vz-var' }, h('dt', {}, name), this.value);
  }

  show({ text, isChanged }: { text: string; isChanged: boolean }): void {
    this.value.textContent = text;
    this.el.classList.toggle('is-changed', isChanged);
    if (isChanged) replayClass(this.el, 'is-changed');
  }
}
