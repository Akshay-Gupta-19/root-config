/**
 * The keyboard shortcuts overlay, like YouTube's: "?" (or the toolbar's keyboard button) opens a
 * list of every key the visualizer answers to; Esc, "?" again, the close button or a click outside
 * the card closes it. It is a modal <dialog> inside the visualizer, so it shows in every fullscreen
 * mode too, and while it is open the player's keys do nothing.
 *
 * The list is built each time it opens from `groups()` (shortcut-list.ts), so it only shows keys
 * that work right now (no I without an inputs form). A key added to the visualizer is added there.
 */
import { h } from '@akshayanimateddsa/visual-lab';
import { ICONS } from './icons.js';
import { hasModifier, isTypedInField } from './key-events.js';
import { createToolButton } from './tool-button.js';

export interface ShortcutGroup {
  title: string;
  keys: { keys: string[]; label: string }[];
}

export class ShortcutsHelp {
  readonly button = createToolButton({ tool: 'shortcuts', icon: ICONS.keyboard, label: 'Keyboard shortcuts (?)', className: 'vz-keys-btn' });
  private readonly dialog: HTMLDialogElement;
  private readonly list = h('div', { class: 'vz-keys-groups' });
  private readonly closeButton = h('button', { class: 'vz-keys-close', type: 'button', 'aria-label': 'Close' }, '×');

  /** `box`: the visualizer element (`.vz`); "?" pressed in it opens the list. */
  constructor(box: HTMLElement, private readonly groups: () => ShortcutGroup[]) {
    const titleId = `vz-keys-title-${Math.random().toString(36).slice(2, 8)}`;
    const title = h('h2', { class: 'vz-keys-title', id: titleId }, 'Keyboard shortcuts');
    this.dialog = h('dialog', { class: 'vz-keys', 'aria-labelledby': titleId },
      h('div', { class: 'vz-keys-card' }, h('header', { class: 'vz-keys-head' }, title, this.closeButton), this.list),
    );
    box.append(this.dialog);
    this.button.addEventListener('click', () => this.open());
    box.addEventListener('keydown', (event) => {
      if (event.key !== '?' || hasModifier(event) || isTypedInField(event)) return;
      event.preventDefault();
      this.open();
    });
    this.listenForClosing();
  }

  private open(): void {
    if (this.dialog.open) return;
    this.list.replaceChildren(...this.groups().filter((group) => group.keys.length).map(groupSection));
    this.dialog.showModal();
    this.closeButton.focus();
  }

  private listenForClosing(): void {
    const { dialog } = this;
    this.closeButton.addEventListener('click', () => dialog.close());
    // A click on the backdrop lands on the <dialog> itself (the card fills the rest).
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) dialog.close();
    });
    // Keys pressed while it's open stay here: no stepping or fullscreen behind the list. Esc still
    // closes it (the dialog's own cancel), and stays from leaving the overlay fullscreen.
    dialog.addEventListener('keydown', (event) => {
      event.stopPropagation();
      if (event.key !== '?') return;
      event.preventDefault();
      dialog.close();
    });
  }
}

const groupSection = ({ title, keys }: ShortcutGroup): HTMLElement =>
  h('section', { class: 'vz-keys-group' },
    h('h3', {}, title),
    h('dl', {}, keys.flatMap((row) => [h('dt', {}, row.keys.map((key) => h('kbd', {}, key))), h('dd', {}, row.label)])),
  );
