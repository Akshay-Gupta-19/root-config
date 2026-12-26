/** A button in the control bar: an icon with its name as tooltip and for screen readers. */
import { h } from '@akshayanimateddsa/visual-lab';

export interface ToolButtonOptions {
  /** Its `data-tool`, which styles and tests find it by. */
  tool: string;
  icon: string;
  /** Left out when the button's state names it (`setLabel`). */
  label?: string;
  /** A class of its own beside the shared ones. */
  className?: string;
}

export function createToolButton({ tool, icon, label, className = '' }: ToolButtonOptions): HTMLButtonElement {
  const button = h('button', { class: `vz-btn vz-tool ${className}`.trim(), type: 'button', 'data-tool': tool });
  button.innerHTML = icon;
  if (label) setLabel(button, label);
  return button;
}

/** Names a button by what it does now. */
export function setLabel(button: HTMLElement, label: string): void {
  button.title = label;
  button.setAttribute('aria-label', label);
}
