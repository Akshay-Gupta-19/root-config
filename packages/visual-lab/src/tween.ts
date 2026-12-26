/**
 * A minimal numeric tween for SVG geometry (line ends, node positions, viewBox) that CSS
 * transitions can't animate reliably. It eases with the motion in use (`motion.ts`); a Bouncy
 * spring passes 1 before it settles, so `onFrame` may get t a little above 1: clamp what must not
 * overshoot (NodeLinkView's zoom). Returns a cancel function.
 */
import { motionEase } from './motion.js';

export function tween(duration: number, onFrame: (t: number) => void): () => void {
  if (duration <= 0) {
    onFrame(1);
    return () => undefined;
  }
  const running = new Tween(duration, onFrame);
  return () => running.cancel();
}

/** How long after its end a tween that got no frames lands anyway (ms). */
const LANDING_MS = 60;

class Tween {
  private readonly ease = motionEase();
  private readonly start: number;
  private readonly landing: ReturnType<typeof setTimeout>;
  private frame = 0;
  private isOver = false;

  constructor(private readonly duration: number, private readonly onFrame: (t: number) => void) {
    onFrame(0); // draw the starting geometry now, even if the next animation frame is delayed
    this.start = performance.now();
    this.requestFrame();
    // Background tabs pause animation frames; still land on the final geometry.
    this.landing = setTimeout(() => this.land(), duration + LANDING_MS);
  }

  cancel(): void {
    this.isOver = true;
    cancelAnimationFrame(this.frame);
    clearTimeout(this.landing);
  }

  private requestFrame(): void {
    this.frame = requestAnimationFrame((now) => this.step((now - this.start) / this.duration));
  }

  private step(t: number): void {
    if (t >= 1) return this.land();
    this.onFrame(this.ease(t));
    if (!this.isOver) this.requestFrame(); // drawing a frame may have cancelled it
  }

  private land(): void {
    this.cancel();
    this.onFrame(1);
  }
}

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
