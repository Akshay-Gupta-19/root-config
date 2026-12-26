/**
 * The webcam in the visualizer, for teaching a class with the lab on screen: the viewer's camera in a
 * box over the box's bottom-right corner, in every view (window, fullscreen F, recording frame V/B,
 * where it takes the bottom half of the 9:16 frame). It is off when the page loads and starts only
 * when the viewer presses its button or W (the browser then asks for the camera; pressing again while it
 * asks takes that back). Once on, two more
 * buttons appear: minimise / standard size (M) and full screen / back (Z); full screen covers the
 * screen (the whole 9:16 frame in the recording frame) and has its own button back. The picture stays
 * in the page: nothing is recorded, uploaded or saved, and no microphone is asked for.
 *
 * `webcamStep` is the pure state change behind the buttons and keys (tested in Node); `createWebcam`
 * is the DOM part `createVisualizer` mounts (styles: `.vz-cam*` in `css/player.css`). Asking for the
 * camera and letting it go: `camera-stream.ts`.
 */
import { h } from '@akshayanimateddsa/visual-lab';
import { CameraStream, hasCamera } from './camera-stream.js';
import { ICONS } from './icons.js';
import { createToolButton, setLabel } from './tool-button.js';

/** What the webcam shows: off, or on in its standard box, minimised, or full screen. */
export interface WebcamState {
  on: boolean;
  /** The small box; full screen goes back to whichever size this says. */
  mini: boolean;
  full: boolean;
}

/** What a button or key asks for: W, M and Z, `off` when the camera stops by itself. */
export type WebcamAction = 'toggle' | 'size' | 'full' | 'off';

export const WEBCAM_OFF: WebcamState = { on: false, mini: false, full: false };

/**
 * The next state after `action`. M and Z do nothing while the camera is off; M from full screen goes
 * back to the other box size; turned off and on again, the camera comes back as a box (its size kept).
 */
export function webcamStep(state: WebcamState, action: WebcamAction): WebcamState {
  if (action === 'toggle') return state.on ? { ...state, on: false, full: false } : { ...state, on: true };
  if (action === 'off') return { ...state, on: false, full: false };
  if (!state.on) return state;
  if (action === 'size') return { ...state, mini: !state.mini, full: false };
  return { ...state, full: !state.full };
}

/** The webcam's keys, for the visualizer's "?" list. The size keys only work while it is on. */
export const WEBCAM_SHORTCUTS = [
  { keys: ['W'], label: 'Webcam on / off' },
  { keys: ['M'], label: 'Webcam: minimised / standard size' },
  { keys: ['Z'], label: 'Webcam: full screen / back' },
];

export interface Webcam {
  /** The buttons for the controls bar: webcam, and (while on) size and full screen. */
  tools: HTMLElement;
  /** The camera box, placed inside the visualizer's frame. */
  camera: HTMLElement;
  /** Keeps the corner box above the controls bar. */
  attach(controls: HTMLElement): void;
  /** Handles W, M or Z; true when the key was the webcam's. */
  handleKey(key: string): boolean;
}

const MESSAGE_MS = 6000;

/**
 * @param target   the visualizer (`.vz`): gets `has-cam`, `is-cam-mini` and `is-cam-full`
 * @param onChange runs when the camera takes or gives back room (the stage re-fits)
 */
export const createWebcam = (target: HTMLElement, onChange: () => void): Webcam => new WebcamBox(target, onChange);

class WebcamBox implements Webcam {
  readonly tools: HTMLElement;
  readonly camera: HTMLElement;
  private readonly onButton = createToolButton({ tool: 'camera', icon: ICONS.camera });
  private readonly sizeButton = createToolButton({ tool: 'camera-size', icon: ICONS.camSmall });
  private readonly fullButton = createToolButton({ tool: 'camera-full', icon: ICONS.camFull });
  // Over the full-screen camera, which covers the controls: the way back to the box.
  private readonly exitButton = h('button', { class: 'vz-btn vz-cam-exit', type: 'button', 'data-tool': 'camera-full-exit' });
  private readonly message = h('span', { class: 'vz-cam-message', role: 'status' });
  private readonly stream = new CameraStream(() => this.apply('off'));
  private messageTimer: ReturnType<typeof setTimeout> | undefined;
  private state = WEBCAM_OFF;
  /** The browser is asking the viewer for the camera; not wanted any more once they press again. */
  private request: { isWanted: boolean } | null = null;

  constructor(private readonly target: HTMLElement, private readonly onChange: () => void) {
    this.exitButton.innerHTML = ICONS.collapse;
    setLabel(this.exitButton, 'Exit full-screen webcam (Z)');
    this.camera = h('div', { class: 'vz-cam' }, this.stream.video, this.exitButton);
    this.tools = h('div', { class: 'vz-cam-tools', hidden: !hasCamera() }, this.message, this.onButton, this.sizeButton, this.fullButton);
    this.onButton.addEventListener('click', () => this.apply('toggle'));
    this.sizeButton.addEventListener('click', () => this.apply('size'));
    this.fullButton.addEventListener('click', () => this.apply('full'));
    this.exitButton.addEventListener('click', () => {
      this.apply('full');
      this.fullButton.focus(); // the exit button hides: keep the focus in the visualizer so its keys still work
    });
    this.render();
  }

  attach(controls: HTMLElement): void {
    if (typeof ResizeObserver === 'undefined') return;
    new ResizeObserver(() => this.target.style.setProperty('--vz-controls-h', `${controls.offsetHeight}px`)).observe(controls);
  }

  handleKey(key: string): boolean {
    const action = this.actionOf(key.toLowerCase());
    if (action) this.apply(action);
    return action !== null;
  }

  private actionOf(letter: string): WebcamAction | null {
    if (letter === 'w' && hasCamera()) return 'toggle';
    if (letter === 'm' && this.state.on) return 'size';
    if (letter === 'z' && this.state.on) return 'full';
    return null;
  }

  private apply(action: WebcamAction): void {
    if (this.request) {
      if (action === 'toggle') this.request.isWanted = !this.request.isWanted;
      return;
    }
    const next = webcamStep(this.state, action);
    if (next.on && !this.state.on) {
      void this.start(next);
      return;
    }
    if (!next.on) this.stream.stop();
    this.show(next);
  }

  private async start(next: WebcamState): Promise<void> {
    const request = { isWanted: true };
    this.request = request;
    try {
      await this.stream.start();
    } catch {
      if (request.isWanted) this.say('Camera not available: allow it in the address bar');
      return;
    } finally {
      this.request = null;
    }
    if (request.isWanted) this.show(next);
    else this.stream.stop();
  }

  private show(state: WebcamState): void {
    this.state = state;
    this.render();
    this.onChange();
  }

  private say(text: string): void {
    clearTimeout(this.messageTimer);
    this.message.textContent = text;
    this.messageTimer = setTimeout(() => { this.message.textContent = ''; }, MESSAGE_MS);
  }

  private render(): void {
    const { onButton, sizeButton, fullButton, target } = this;
    const { on, mini, full } = this.state;
    onButton.setAttribute('aria-pressed', String(on));
    setLabel(onButton, on ? 'Turn webcam off (W)' : 'Webcam (W)');
    sizeButton.hidden = !on;
    sizeButton.innerHTML = mini ? ICONS.camLarge : ICONS.camSmall;
    sizeButton.setAttribute('aria-pressed', String(mini));
    setLabel(sizeButton, mini ? 'Standard-size webcam (M)' : 'Minimise webcam (M)');
    fullButton.hidden = !on;
    fullButton.setAttribute('aria-pressed', String(full));
    setLabel(fullButton, full ? 'Exit full-screen webcam (Z)' : 'Full-screen webcam (Z)');
    target.classList.toggle('has-cam', on);
    target.classList.toggle('is-cam-mini', on && mini);
    target.classList.toggle('is-cam-full', on && full);
  }
}
