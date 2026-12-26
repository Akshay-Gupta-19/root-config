/**
 * The control bar's show / hide buttons: the code column (H), the page's inputs (I) and the question (Q,
 * fullscreen only). Each says what a click does now and reports every change to its owner, which does the
 * showing and hiding.
 */
import { ICONS } from './icons.js';
import { createToolButton, setLabel } from './tool-button.js';

/** A button that shows or hides something; `setVisible(next)` sets it without a click. */
export interface ShowHideToggle extends HTMLButtonElement {
  setVisible(next: boolean): void;
}

const TOGGLES = {
  code: { name: 'code (H)', icon: ICONS.code },
  inputs: { name: 'inputs (I)', icon: ICONS.inputs },
  question: { name: 'question (Q)', icon: ICONS.question },
};

/** The button for `tool`, shown at first; `onChange(visible)` runs after every click and `setVisible`. */
export function createShowHideToggle(tool: keyof typeof TOGGLES, onChange: (visible: boolean) => void): ShowHideToggle {
  const { name, icon } = TOGGLES[tool];
  const button = createToolButton({ tool, icon }) as ShowHideToggle;
  let visible = true;
  const render = (): void => {
    button.setAttribute('aria-pressed', String(visible));
    setLabel(button, `${visible ? 'Hide' : 'Show'} ${name}`);
  };
  button.setVisible = (next) => {
    visible = next;
    render();
    onChange(visible);
  };
  button.addEventListener('click', () => button.setVisible(!visible));
  render();
  return button;
}
