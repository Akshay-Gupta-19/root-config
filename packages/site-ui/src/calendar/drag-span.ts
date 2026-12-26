/**
 * Picking a span by dragging on an empty part of a day's column: it snaps to a step, shows the span
 * while it is dragged, and a plain click picks one hour. A cancelled drag picks nothing.
 */
import { append, el } from '../dom.js';
import { zonedTime, type DayKey } from './dates.js';
import type { Formats } from './formats.js';
import type { Interval } from './slots.js';

const DAY_MINUTES = 1440;
const CLICK_MINUTES = 60;

/** A span on one day, in minutes from its midnight. */
export interface MinuteSpan {
  from: number;
  to: number;
}

/** The day a column shows, and what a drag on it does. */
export interface DragOptions {
  day: DayKey;
  timeZone: string;
  formats: Formats;
  /** The step a drag snaps to, in minutes. */
  snapMinutes: number;
  onCreate: (span: Interval) => void;
}

/** The span from the step pressed on to the step the pointer is on, both included, in either direction. */
export const draggedSpan = (steps: { pressed: number; pointer: number }, snapMinutes: number): MinuteSpan => ({
  from: Math.min(steps.pressed, steps.pointer),
  to: Math.max(steps.pressed, steps.pointer) + snapMinutes,
});

/** The span a plain click picks: an hour (or one longer step), kept inside the day. */
export const clickedSpan = (pressed: number, snapMinutes: number): MinuteSpan => ({
  from: pressed,
  to: Math.min(DAY_MINUTES, pressed + Math.max(snapMinutes, CLICK_MINUTES)),
});

/** Lets the viewer drag out a span on `column`. */
export function enableDrag(column: HTMLElement, options: DragOptions): void {
  column.addEventListener('pointerdown', (down) => {
    if (down.button !== 0) return;
    down.preventDefault();
    followDrag(down, { ...options, column });
  });
}

interface Drag extends DragOptions {
  column: HTMLElement;
}

/** Follows one drag from its press to its release. */
function followDrag(down: PointerEvent, drag: Drag): void {
  const { column, snapMinutes, onCreate } = drag;
  const pressed = stepAt(down.clientY, drag);
  const ghost = createGhost(drag);
  ghost.show(draggedSpan({ pressed, pointer: pressed }, snapMinutes));
  column.setPointerCapture(down.pointerId);

  let moved = false;
  let picked = clickedSpan(pressed, snapMinutes);
  listenToPointer(column, {
    onMove: ({ clientY }) => {
      const pointer = stepAt(clientY, drag);
      const dragged = draggedSpan({ pressed, pointer }, snapMinutes);
      ghost.show(dragged);
      moved ||= pointer !== pressed;
      if (moved) picked = dragged;
    },
    onEnd: ghost.remove,
    onRelease: () => onCreate(instantsOf(picked, drag)),
  });
}

/** Listens until the pointer is released (`onEnd`, then `onRelease`) or taken away (`onEnd` alone). */
function listenToPointer(column: HTMLElement, on: { onMove: (move: PointerEvent) => void; onEnd: () => void; onRelease: () => void }): void {
  const listening = new AbortController();
  const { signal } = listening;
  const end = (): void => {
    listening.abort();
    on.onEnd();
  };
  column.addEventListener('pointermove', on.onMove, { signal });
  column.addEventListener('pointercancel', end, { signal });
  column.addEventListener('pointerup', () => {
    end();
    on.onRelease();
  }, { signal });
}

/** The step (its first minute) at a height on the screen. */
function stepAt(clientY: number, { column, snapMinutes }: Drag): number {
  const box = column.getBoundingClientRect();
  const minute = ((clientY - box.top) / box.height) * DAY_MINUTES;
  return Math.max(0, Math.min(DAY_MINUTES - snapMinutes, Math.floor(minute / snapMinutes) * snapMinutes));
}

/** The span drawn on the column while it is dragged, with its times written on it. */
function createGhost(drag: Drag): { show: (span: MinuteSpan) => void; remove: () => void } {
  const ghost = el('div', { class: 'cal-selection', 'aria-hidden': 'true' });
  append(drag.column, ghost);
  return {
    show(span) {
      ghost.style.top = `${(span.from / DAY_MINUTES) * 100}%`;
      ghost.style.height = `${((span.to - span.from) / DAY_MINUTES) * 100}%`;
      ghost.textContent = drag.formats.timeSpan(instantsOf(span, drag));
    },
    remove: () => ghost.remove(),
  };
}

const instantsOf = ({ from, to }: MinuteSpan, { day, timeZone }: DragOptions): Interval => ({
  start: zonedTime(day, from, timeZone),
  end: zonedTime(day, to, timeZone),
});
