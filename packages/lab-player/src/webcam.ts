/**
 * The webcam in the visualizer, for teaching a class with the lab on screen: the viewer's camera in a
 * box over the box's bottom-right corner, in every view (window, fullscreen F, recording frame V/B,
 * where it takes the bottom half of the 9:16 frame). It is off when the page loads and starts only
 * when the viewer presses its button or W (the browser then asks for the camera). Once on, two more
 * buttons appear: minimise / standard size (M) and full screen / back (Z); full screen covers the
 * screen (the whole 9:16 frame in the recording frame) and has its own button back. The picture stays
 * in the page: nothing is recorded, uploaded or saved, and no microphone is asked for.
 *
 * `webcamStep` is the pure state change behind the buttons and keys (tested in Node); `createWebcam`
 * is the DOM part `createVisualizer` mounts (styles: `.vz-cam*` in `css/player.css`).
 */
import { h } from '@akshayanimateddsa/visual-lab';
import { ICONS } from './icons.js';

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

const canFilm = (): boolean => typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);

/**
 * @param target   the visualizer (`.vz`): gets `has-cam`, `is-cam-mini` and `is-cam-full`
 * @param onChange runs when the camera takes or gives back room (the stage re-fits)
 */
export function createWebcam(target: HTMLElement, onChange: () => void): Webcam {
  const video = h('video', { muted: true, playsinline: true, autoplay: true, 'aria-hidden': 'true' });
  video.muted = true; // the attribute alone doesn't mute a stream
  const tool = (name: string, icon: string): HTMLButtonElement => {
    const btn = h('button', { class: 'vz-btn vz-tool', type: 'button', 'aria-pressed': 'false', 'data-tool': name });
    btn.innerHTML = icon;
    return btn;
  };
  const camBtn = tool('camera', ICONS.camera);
  const sizeBtn = tool('camera-size', ICONS.camSmall);
  const fullBtn = tool('camera-full', ICONS.camFull);
  // Over the full-screen camera, which covers the controls: the way back to the box.
  const exitBtn = h('button', { class: 'vz-btn vz-cam-exit', type: 'button', 'data-tool': 'camera-full-exit' });
  exitBtn.innerHTML = ICONS.collapse;
  const camera = h('div', { class: 'vz-cam' }, video, exitBtn);
  const message = h('span', { class: 'vz-cam-message', role: 'status' });
  const tools = h('div', { class: 'vz-cam-tools' }, message, camBtn, sizeBtn, fullBtn);

  let state = WEBCAM_OFF;
  let stream: MediaStream | null = null;
  let starting = false;
  let messageTimer: ReturnType<typeof setTimeout> | undefined;

  const label = (btn: HTMLElement, text: string): void => {
    btn.setAttribute('aria-label', text);
    btn.title = text;
  };
  function say(text: string): void {
    clearTimeout(messageTimer);
    message.textContent = text;
    if (text) messageTimer = setTimeout(() => say(''), 6000);
  }

  function render(): void {
    tools.hidden = !canFilm();
    camBtn.setAttribute('aria-pressed', String(state.on));
    label(camBtn, state.on ? 'Turn webcam off (W)' : 'Webcam (W)');
    sizeBtn.hidden = fullBtn.hidden = !state.on;
    sizeBtn.innerHTML = state.mini ? ICONS.camLarge : ICONS.camSmall;
    sizeBtn.setAttribute('aria-pressed', String(state.mini));
    label(sizeBtn, state.mini ? 'Standard-size webcam (M)' : 'Minimise webcam (M)');
    fullBtn.setAttribute('aria-pressed', String(state.full));
    label(fullBtn, state.full ? 'Exit full-screen webcam (Z)' : 'Full-screen webcam (Z)');
    label(exitBtn, 'Exit full-screen webcam (Z)');
    target.classList.toggle('has-cam', state.on);
    target.classList.toggle('is-cam-mini', state.on && state.mini);
    target.classList.toggle('is-cam-full', state.on && state.full);
  }

  function apply(action: WebcamAction): void {
    const next = webcamStep(state, action);
    if (next.on && !state.on && !stream) {
      void start(next);
      return;
    }
    if (!next.on) stop();
    state = next;
    render();
    onChange();
  }

  async function start(next: WebcamState): Promise<void> {
    if (starting) return;
    starting = true;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1920 }, height: { ideal: 1080 } } });
    } catch {
      say('Camera not available: allow it in the address bar');
      return;
    } finally {
      starting = false;
    }
    video.srcObject = stream;
    video.play().catch(() => undefined); // autoplay refused: the stream still shows on the next frame
    // The camera can end on its own (unplugged, taken away in the browser's settings).
    for (const track of stream.getVideoTracks()) track.addEventListener('ended', () => apply('off'));
    state = next;
    render();
    onChange();
  }

  function stop(): void {
    for (const track of stream?.getTracks() ?? []) track.stop();
    stream = null;
    video.srcObject = null;
  }

  camBtn.addEventListener('click', () => apply('toggle'));
  sizeBtn.addEventListener('click', () => apply('size'));
  fullBtn.addEventListener('click', () => apply('full'));
  exitBtn.addEventListener('click', () => {
    apply('full');
    fullBtn.focus(); // the exit button hides: keep the focus in the visualizer so its keys still work
  });

  render();
  return {
    tools,
    camera,
    attach(controls) {
      if (typeof ResizeObserver === 'undefined') return;
      new ResizeObserver(() => target.style.setProperty('--vz-controls-h', `${controls.offsetHeight}px`)).observe(controls);
    },
    handleKey(key) {
      const k = key.toLowerCase();
      if (k === 'w' && canFilm()) apply('toggle');
      else if ((k === 'm' || k === 'z') && state.on) apply(k === 'm' ? 'size' : 'full');
      else return false;
      return true;
    },
  };
}
