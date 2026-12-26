/**
 * The fullscreen modes: a regular one (F), a recording frame shaped as a 1080×1920 vertical video (V),
 * the code only (C) and the code in the recording frame (B). Each has a button and a key that opens it,
 * and leaves it again; from one mode to another the box stays fullscreen. It uses the Fullscreen API and
 * falls back to an overlay over the whole page where that is missing or refused (e.g. iPhone Safari).
 *
 * The box gets `is-fullscreen`, plus `is-recording` in the recording modes and `is-code-view` in the
 * code modes (`css/player.css`).
 */
import { h } from '@akshayanimateddsa/visual-lab';
import { ICONS } from './icons.js';
import { hasModifier, isTypedInField } from './key-events.js';
import { createToolButton, setLabel } from './tool-button.js';

type Mode = 'wide' | 'frame' | 'code' | 'code-frame';

/** A fullscreen layout, or null when not fullscreen. */
export type FullscreenMode = Mode | null;

/** Whether a mode shows only the code column. */
export const isCodeMode = (mode: FullscreenMode): boolean => mode === 'code' || mode === 'code-frame';

const isRecordingMode = (mode: FullscreenMode): boolean => mode === 'frame' || mode === 'code-frame';

/** A mode's key, what its button is called, and the button's icon out of the mode and in it. */
interface ModeSpec {
  key: string;
  tool: string;
  open: string;
  exit: string;
  icons: [out: string, in_: string];
}

const MODES: Record<Mode, ModeSpec> = {
  wide: { key: 'f', tool: 'fullscreen', open: 'Fullscreen (F)', exit: 'Exit fullscreen (Esc)', icons: [ICONS.expand, ICONS.collapse] },
  frame: { key: 'v', tool: 'recording', open: 'Recording frame: 1080×1920 reel (V)', exit: 'Exit recording frame (Esc)', icons: [ICONS.portrait, ICONS.portrait] },
  code: { key: 'c', tool: 'code-fullscreen', open: 'Code fullscreen (C)', exit: 'Exit code fullscreen (Esc)', icons: [ICONS.expand, ICONS.collapse] },
  'code-frame': {
    key: 'b', tool: 'code-recording', open: 'Code in recording frame: 1080×1920 reel (B)', exit: 'Exit code recording frame (Esc)', icons: [ICONS.portrait, ICONS.portrait],
  },
};
const MODE_NAMES = Object.keys(MODES) as Mode[];

export interface FullscreenOptions {
  /** Runs after every change, and once at the start. */
  onChange: (mode: FullscreenMode) => void;
  /** Whether there is code (or variables) to show now: without, the code modes would show nothing and don't open. */
  hasCode: () => boolean;
}

export class FullscreenModes {
  /** One per mode; those of the code modes go in the code panel's header. */
  readonly buttons: Record<Mode, HTMLButtonElement>;
  private mode: FullscreenMode = null;
  private isOverlay = false;

  constructor(private readonly box: HTMLElement, private readonly options: FullscreenOptions) {
    this.buttons = { wide: this.createButton('wide'), frame: this.createButton('frame'), code: this.createButton('code'), 'code-frame': this.createButton('code-frame') };
    document.addEventListener('fullscreenchange', () => this.render());
    box.addEventListener('keydown', (event) => this.handleKey(event));
    this.render();
  }

  private createButton(mode: Mode): HTMLButtonElement {
    const { tool, icons } = MODES[mode];
    const button = isCodeMode(mode) ? h('button', { class: 'vz-code-btn', type: 'button', 'data-tool': tool }) : createToolButton({ tool, icon: icons[0] });
    button.addEventListener('click', () => this.toggle(mode));
    return button;
  }

  private handleKey(event: KeyboardEvent): void {
    if (isTypedInField(event)) return;
    if (event.key === 'Escape' && this.isOverlay) void this.exit();
    if (hasModifier(event)) return;
    const mode = MODE_NAMES.find((name) => MODES[name].key === event.key.toLowerCase());
    if (mode) this.toggle(mode);
  }

  private toggle(mode: Mode): void {
    if (this.mode === mode) void this.exit();
    else if (!isCodeMode(mode) || this.options.hasCode()) void this.enter(mode);
  }

  private isOn(): boolean {
    return document.fullscreenElement === this.box || this.isOverlay;
  }

  private async enter(mode: Mode): Promise<void> {
    this.mode = mode;
    if (this.isOn()) return this.render(); // already fullscreen: just switch the layout
    this.isOverlay = !(await this.requestFullscreen());
    this.render();
    this.box.focus();
  }

  /** Asks the browser for fullscreen; false when it has none or refuses. */
  private async requestFullscreen(): Promise<boolean> {
    if (typeof this.box.requestFullscreen !== 'function') return false;
    try {
      await this.box.requestFullscreen();
      return true;
    } catch {
      return false;
    }
  }

  private async exit(): Promise<void> {
    if (document.fullscreenElement === this.box) await document.exitFullscreen();
    this.isOverlay = false;
    this.mode = null;
    this.render();
  }

  private render(): void {
    if (!this.isOn()) this.mode = null;
    const { mode, isOverlay } = this;
    const { classList } = this.box;
    classList.toggle('is-fullscreen', mode !== null);
    classList.toggle('is-recording', isRecordingMode(mode));
    classList.toggle('is-code-view', isCodeMode(mode));
    classList.toggle('is-pseudo-fullscreen', isOverlay);
    document.documentElement.classList.toggle('vz-lock-scroll', isOverlay);
    for (const name of MODE_NAMES) this.renderButton(name);
    this.options.onChange(mode);
  }

  private renderButton(name: Mode): void {
    const { open, exit, icons } = MODES[name];
    const button = this.buttons[name];
    const isOpen = this.mode === name;
    button.innerHTML = icons[isOpen ? 1 : 0];
    button.setAttribute('aria-pressed', String(isOpen));
    setLabel(button, isOpen ? exit : open);
  }
}
