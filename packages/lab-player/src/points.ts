/**
 * The presenter's points, with no DOM (tested in Node): a word or two per thought, written by the
 * presenter and never generated. `prompter.ts` shows them above a run, step by step; `PointsView`
 * draws them alone, for a talk with no lab.
 *
 * In a run, points belong to a step's note, not to its number: a run whose steps are added, removed or
 * reordered later keeps each point on its step. When the note itself was reworded, the point falls
 * back to the step's old number, marked `moved` until the presenter opens it again.
 *
 * A step can bring points of its own (its frame's `prompt`): they show while the presenter has written
 * none there.
 */

/** One step's points as saved. */
export interface StepPoints {
  /** The run they belong to (`load(frames, { run })`, or its title). */
  run: string;
  /** The step's note when they were written, and which one of the steps with that same note (from 0). */
  note: string;
  nth: number;
  /** The step's index when they were written: where they show if no step has that note any more. */
  step: number;
  /** As typed: one point per line. */
  text: string;
}

/** What one step shows. */
export interface PlacedPoints {
  text: string;
  /** The step they were written on has changed since: they may be on the wrong one. */
  moved: boolean;
}

/** The points in `text`: one per line, without a leading dash or bullet; empty lines are none. */
export function pointLines(text: string): string[] {
  return text.split(/\r\n?|\n/).map((line) => line.trim().replace(/^[-*•]\s+/, '')).filter(Boolean);
}

/** A talk with no run to follow: blank lines part `text` into steps, each a list of points. */
export function pointSteps(text: string): string[][] {
  return text.replace(/\r\n?/g, '\n').split(/\n[ \t]*\n/).map(pointLines).filter((points) => points.length > 0);
}

/** Which of the steps with the same note step `index` is (0 for the first). */
const nthOf = (notes: readonly string[], index: number): number => notes.slice(0, index).filter((note) => note === notes[index]).length;

/** The step `saved` shows on in a run with these notes. */
function stepFor(saved: StepPoints, notes: readonly string[]): { index: number; moved: boolean } {
  let seen = 0;
  for (const [index, note] of notes.entries()) {
    if (note === saved.note && seen++ === saved.nth) return { index, moved: false };
  }
  return { index: Math.min(saved.step, notes.length - 1), moved: true };
}

/** The points of each step of `run`, whose steps have these notes; `null` for a step with none. */
export function placePoints(saved: readonly StepPoints[], run: string, notes: readonly string[]): (PlacedPoints | null)[] {
  const placed: (PlacedPoints | null)[] = notes.map(() => null);
  if (!notes.length) return placed;
  for (const entry of saved) {
    if (entry.run !== run) continue;
    const { index, moved } = stepFor(entry, notes);
    const there = placed[index];
    // Two on one step (a moved one beside the step's own): both show, so nothing written is lost.
    placed[index] = there ? { text: `${there.text}\n${entry.text}`, moved: there.moved || moved } : { text: entry.text, moved };
  }
  return placed;
}

/** What to save for a step that brings `prompt`: the text, or nothing when it is only those points again. */
export const ownText = (text: string, prompt: readonly string[] = []): string => (pointLines(text).join('\n') === prompt.join('\n') ? '' : text);

/** A step's points as the presenter just wrote them. */
export interface WrittenPoints {
  /** The run, and the notes of all its steps. */
  run: string;
  notes: readonly string[];
  /** The step's index. */
  step: number;
  text: string;
}

/** `saved` with that step holding that text (nothing but spaces: no points), tied to the step's note. */
export function writePoints(saved: readonly StepPoints[], { run, notes, step, text }: WrittenPoints): StepPoints[] {
  const others = saved.filter((entry) => entry.run !== run || stepFor(entry, notes).index !== step);
  const note = notes[step];
  if (note === undefined || !text.trim()) return others;
  return [...others, { run, note, nth: nthOf(notes, step), step, text }];
}
