/**
 * Infers a semantic `StepEvent` between two consecutive frames so existing algorithm traces trigger
 * accurate native haptics and motion cues without annotating every demo by hand.
 */
import type { Frame, StepEvent } from './trace.js';

interface ArrayPanelLike {
  items?: readonly ({ id: string | number; value?: unknown } | null)[];
  tones?: Readonly<Record<string, string | null | undefined>>;
  flash?: readonly number[];
}

/** Returns `next.event` when set, else infers an event from tone and array state changes. */
export function inferStepEvent(prev: Frame | undefined, next: Frame | undefined): StepEvent {
  if (!next) return 'step';
  if (next.event) return next.event;
  if (next.tone === 'error') return 'error';
  if (next.tone === 'success') return 'found';
  return inferFromPanels(prev?.state ?? {}, next.state);
}

function isArrayPanel(value: unknown): value is ArrayPanelLike {
  return value !== null && typeof value === 'object' && ('items' in value || 'tones' in value || 'flash' in value);
}

function inferFromPanels(prevState: Record<string, unknown>, nextState: Record<string, unknown>): StepEvent {
  const events = Object.entries(nextState).map(([key, panel]) => {
    if (!isArrayPanel(panel)) return 'step';
    const prevPanel = isArrayPanel(prevState[key]) ? prevState[key] : undefined;
    return inferArrayEvent(prevPanel, panel);
  });
  return pickStrongest(events);
}

function pickStrongest(events: readonly StepEvent[]): StepEvent {
  const priority: readonly StepEvent[] = ['swap', 'shift', 'remove', 'insert', 'compare'];
  return priority.find((candidate) => events.includes(candidate)) ?? 'step';
}

function inferArrayEvent(prev: ArrayPanelLike | undefined, next: ArrayPanelLike): StepEvent {
  if (prev?.items && next.items) {
    const move = detectItemMove(prev.items, next.items);
    if (move) return move;
  }
  const tones = Object.values(next.tones ?? {});
  if (tones.includes('removed')) return 'remove';
  if (tones.includes('new')) return 'insert';
  if ((next.flash?.length ?? 0) > 0 || tones.includes('compare')) return 'compare';
  return 'step';
}

function indexById(items: readonly ({ id: string | number } | null)[]): Map<string, number> {
  const map = new Map<string, number>();
  items.forEach((item, index) => {
    if (item) map.set(String(item.id), index);
  });
  return map;
}

function detectItemMove(
  prevItems: readonly ({ id: string | number } | null)[],
  nextItems: readonly ({ id: string | number } | null)[],
): StepEvent | null {
  const prevPos = indexById(prevItems);
  const nextPos = indexById(nextItems);
  const moved: string[] = [];
  for (const [id, index] of nextPos) {
    const before = prevPos.get(id);
    if (before !== undefined && before !== index) moved.push(id);
  }
  if (moved.length >= 2 && isSwap(moved, prevPos, nextPos)) return 'swap';
  if (moved.length > 0) return 'shift';
  if ([...nextPos.keys()].some((id) => !prevPos.has(id))) return 'insert';
  if ([...prevPos.keys()].some((id) => !nextPos.has(id))) return 'remove';
  return null;
}

function isSwap(moved: readonly string[], prevPos: Map<string, number>, nextPos: Map<string, number>): boolean {
  const pairs = moved.filter((id) => {
    const targetIndex = nextPos.get(id);
    return moved.some((other) => other !== id && prevPos.get(other) === targetIndex);
  });
  return pairs.length >= 2;
}
