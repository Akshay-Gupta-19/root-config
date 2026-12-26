/**
 * Playback state machine over a fixed list of frames (play, pause, step, seek, speed). It owns no
 * DOM: the visualizer and the controls listen to its events.
 *
 * Frames are complete snapshots, so moving to any index is deterministic: the player never "undoes"
 * anything, it just shows another snapshot. Jumps of more than one step are flagged `instant`, so
 * views draw them without animating a long distance.
 */

/** The playback speeds offered (multipliers of the interval). */
export const SPEEDS: readonly number[] = [0.5, 0.75, 1, 1.5, 2, 3];

/** A step was shown: `direction` is 1 forwards, -1 backwards, 0 for a load or reset. */
export interface FrameEvent<F> {
  type: 'frame';
  index: number;
  frame: F | undefined;
  total: number;
  direction: number;
  instant: boolean;
}

/** Playing or the speed changed. */
export interface StateEvent {
  type: 'state';
  playing: boolean;
  speed: number;
}

export type PlayerEvent<F> = FrameEvent<F> | StateEvent;

export interface Player<F> {
  readonly index: number;
  readonly frames: readonly F[];
  readonly total: number;
  readonly playing: boolean;
  readonly speed: number;
  /** Replaces the frame list (e.g. after the viewer changes the input) and shows frame 0. */
  load(frames: readonly F[]): void;
  play(): void;
  pause(): void;
  toggle(): void;
  next(): void;
  prev(): void;
  /** Jumps to a step; large jumps render instantly instead of animating through a long distance. */
  seek(target: number): void;
  reset(): void;
  end(): void;
  setSpeed(value: number): void;
  /** Subscribes to frame and state events; returns an unsubscribe function. */
  on(listener: (event: PlayerEvent<F>) => void): () => void;
  destroy(): void;
}

/** The player's actions a key or a control button can name. */
export type PlayerAction = 'play' | 'pause' | 'toggle' | 'next' | 'prev' | 'reset' | 'end';

/** `interval`: ms per step at 1× speed. */
export function createPlayer<F = unknown>({ interval = 1600 }: { interval?: number } = {}): Player<F> {
  const playback = new Playback<F>(interval);
  return {
    get index() { return playback.index; },
    get frames() { return playback.frames; },
    get total() { return playback.frames.length; },
    get playing() { return playback.playing; },
    get speed() { return playback.speed; },
    load: (frames) => playback.load(frames),
    play: () => playback.play(),
    pause: () => playback.pause(),
    toggle: () => (playback.playing ? playback.pause() : playback.play()),
    next: () => playback.moveTo(playback.index + 1),
    prev: () => playback.moveTo(playback.index - 1),
    seek: (target) => (Math.abs(target - playback.index) > 1 ? playback.jumpTo(target) : playback.moveTo(target)),
    reset: () => playback.jumpTo(0),
    end: () => playback.jumpTo(playback.frames.length - 1),
    setSpeed: (speed) => playback.setSpeed(speed),
    on: (listener) => playback.on(listener),
    destroy: () => playback.destroy(),
  };
}

/** The state of a player: where it is, whether it plays, and who listens. */
class Playback<F> {
  frames: readonly F[] = [];
  index = 0;
  playing = false;
  speed = 1;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private readonly listeners = new Set<(event: PlayerEvent<F>) => void>();

  constructor(private readonly interval: number) {}

  load(frames: readonly F[]): void {
    this.pause();
    this.frames = frames;
    this.index = 0;
    this.emitFrame({ direction: 0, instant: true });
  }

  play(): void {
    if (this.playing || this.frames.length < 2) return;
    if (this.isAtEnd()) this.jumpTo(0);
    this.playing = true;
    this.emitState();
    this.schedule();
  }

  pause(): void {
    clearTimeout(this.timer);
    if (!this.playing) return;
    this.playing = false;
    this.emitState();
  }

  /** Pauses and shows a step, animated: it is the one beside. */
  moveTo(target: number): void {
    this.show({ target, instant: false });
  }

  /** Pauses and shows a step without animating the way there. */
  jumpTo(target: number): void {
    this.show({ target, instant: true });
  }

  setSpeed(speed: number): void {
    this.speed = speed;
    this.emitState();
    this.schedule();
  }

  on(listener: (event: PlayerEvent<F>) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  destroy(): void {
    clearTimeout(this.timer);
    this.listeners.clear();
  }

  private isAtEnd(): boolean {
    return this.index >= this.frames.length - 1;
  }

  private show({ target, instant }: { target: number; instant: boolean }): void {
    this.pause();
    if (!this.frames.length) return;
    const index = Math.max(0, Math.min(target, this.frames.length - 1));
    const direction = Math.sign(index - this.index);
    this.index = index;
    this.emitFrame({ direction, instant: instant || direction === 0 });
  }

  /** Plays the next step in a while, unless a listener has just paused the run. */
  private schedule(): void {
    clearTimeout(this.timer);
    if (!this.playing) return;
    this.timer = setTimeout(() => this.playStep(), this.interval / this.speed);
  }

  private playStep(): void {
    if (this.isAtEnd()) return this.pause();
    this.index += 1;
    this.emitFrame({ direction: 1, instant: false });
    if (this.isAtEnd()) this.pause();
    else this.schedule();
  }

  private emitFrame({ direction, instant }: Pick<FrameEvent<F>, 'direction' | 'instant'>): void {
    const { frames, index } = this;
    this.emit({ type: 'frame', index, frame: frames[index], total: frames.length, direction, instant });
  }

  private emitState(): void {
    this.emit({ type: 'state', playing: this.playing, speed: this.speed });
  }

  private emit(event: PlayerEvent<F>): void {
    for (const listener of this.listeners) listener(event);
  }
}
