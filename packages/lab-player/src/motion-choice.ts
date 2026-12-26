/**
 * The page's motion setting: how the views move between steps, Crisp, Smooth or Bouncy (the curves
 * are `@akshayanimateddsa/visual-lab`'s `MOTIONS`). It never changes what a demo records: the same
 * frames, eased differently.
 *
 * One choice per page, remembered in this browser; every visualizer on the page follows it. The
 * choice is off until the site calls `setMotionAllowed(true)` (a site may keep it for some viewers
 * only); while off, the page moves Smooth whatever is saved. `createMotionPicker` shows the dropdown.
 *
 * The visualizer applies it to its box: `data-motion`, the motion's easing as `--ease`, and its
 * scale on `--viz-dur`; the package's `tween` eases SVG geometry with the same curve
 * (`setMotionEase`, set when this module loads: its one side effect, and it touches no DOM).
 */
import { MOTIONS, setMotionEase, type Motion } from '@akshayanimateddsa/visual-lab';
import { readStored, store } from './storage.js';

const DEFAULT_MOTION = 'smooth';
const MOTION_KEY = 'vz-motion';
const CHANGE_EVENT = 'vz-motion-change';

const isMotion = (id: string | null): id is string => MOTIONS.some((motion) => motion.id === id);

/** The page's one motion: what the viewer chose, and whether the site lets them choose. */
class PageMotion {
  isAllowed = false;
  private chosen = DEFAULT_MOTION;

  current(): Motion {
    const id = this.isAllowed ? this.chosen : DEFAULT_MOTION;
    return MOTIONS.find((motion) => motion.id === id) ?? (MOTIONS[1] as Motion);
  }

  /** The viewer may choose from now on: what they chose last time counts. */
  allow(): void {
    const saved = readStored(MOTION_KEY);
    this.isAllowed = true;
    this.chosen = isMotion(saved) ? saved : DEFAULT_MOTION;
  }

  /** Smooth from now on, whatever is saved. */
  forbid(): void {
    this.isAllowed = false;
  }

  choose(id: string): void {
    this.chosen = id;
    store(MOTION_KEY, id);
  }
}

const pageMotion = new PageMotion();

function emit(): void {
  if (typeof document !== 'undefined') document.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Whether the viewer may choose the motion on this page. */
export const motionAllowed = (): boolean => pageMotion.isAllowed;

/** Turns the choice on (true: the saved motion) or off (Smooth). */
// eslint-disable-next-line no-restricted-syntax -- the boolean is the setting itself, not a switch between two jobs, and sites call it
export function setMotionAllowed(next: boolean): void {
  if (pageMotion.isAllowed === next) return;
  if (next) pageMotion.allow();
  else pageMotion.forbid();
  emit();
}

/** The motion profile in use (one of `MOTIONS`). */
export const currentMotion = (): Motion => pageMotion.current();

/** Chooses a motion for every visualizer on the page and remembers it. */
export function setMotion(id: string): void {
  if (!isMotion(id)) return;
  pageMotion.choose(id);
  emit();
}

/** Runs `fn` whenever the motion, or whether it may be chosen, changes. */
export function onMotionChange(fn: () => void): void {
  document.addEventListener(CHANGE_EVENT, () => fn());
}

// The package's tweens ease with this page's motion, read on every tween.
setMotionEase(() => currentMotion().ease);
