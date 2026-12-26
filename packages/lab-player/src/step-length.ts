/**
 * How long a step moves: the box's `--viz-dur`, from the speed and the page's motion setting
 * (motion-choice.ts), and the motion's easing as `--ease` (none: the theme's own). A step never
 * outlasts its interval, and `prefers-reduced-motion` makes every step instant. A change of motion
 * counts from the next step on, so nothing is drawn again.
 */
import type { Motion } from '@akshayanimateddsa/visual-lab';
import { currentMotion, onMotionChange } from './motion-choice.js';

const BASE_MS = 650;
/** The most of a step's interval its transition takes. */
const INTERVAL_SHARE = 0.8;

export class StepLength {
  /** ms a step's transition takes, for the views. */
  ms = 0;
  private speed = 1;

  /** `interval`: ms per step at 1× speed. */
  constructor(private readonly box: HTMLElement, private readonly interval: number) {
    this.applyMotion();
    onMotionChange(() => this.applyMotion());
  }

  setSpeed(speed: number): void {
    this.speed = speed;
    this.measure();
  }

  private measure(): void {
    const wanted = (BASE_MS * currentMotion().scale) / this.speed;
    const longest = (this.interval / this.speed) * INTERVAL_SHARE;
    this.ms = prefersReducedMotion() ? 0 : Math.round(Math.min(wanted, longest));
    this.box.style.setProperty('--viz-dur', `${this.ms}ms`);
  }

  private applyMotion(): void {
    const motion = currentMotion();
    const ease = easingOf(motion);
    this.box.dataset['motion'] = motion.id;
    if (ease) this.box.style.setProperty('--ease', ease);
    else this.box.style.removeProperty('--ease');
    this.measure();
  }
}

const prefersReducedMotion = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The motion's easing, or its simpler one where the browser has no `linear()`. */
function easingOf({ css, fallback }: Motion): Motion['css'] {
  const hasLinear = typeof CSS !== 'undefined' && CSS.supports('transition-timing-function', 'linear(0, 1)');
  return css && fallback && !hasLinear ? fallback : css;
}
