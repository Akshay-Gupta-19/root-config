/**
 * The points of one run after the other, kept in this browser under one key (`storage.ts`): what each
 * step shows, and writing a step's points. Which step saved points belong to is `points.ts`'s job.
 * No DOM (tested in Node).
 */
import { ownText, placePoints, writePoints, type PlacedPoints, type StepPoints } from './points.js';
import { readStored, store } from './storage.js';

/** The points a step brings itself, if any. */
export type StepPrompt = readonly string[] | undefined;

export class RunPoints {
  /** The browser refused to save: the points last as long as this object. */
  isUnsaved = false;
  private run = '';
  private notes: readonly string[] = [];
  private prompts: readonly StepPrompt[] = [];
  private saved: StepPoints[] = [];
  private placed: (PlacedPoints | null)[] = [];

  constructor(private readonly key: string) {}

  /** Another run: its name, each step's note and the points the steps bring. */
  load({ run, notes, prompts }: { run: string; notes: readonly string[]; prompts: readonly StepPrompt[] }): void {
    this.run = run;
    this.notes = notes;
    this.prompts = prompts;
    this.saved = this.readSaved();
    this.placed = placePoints(this.saved, run, notes);
  }

  get hasSteps(): boolean {
    return this.notes.length > 0;
  }

  /** Whether any step shows points, written or its own. */
  get hasAny(): boolean {
    return this.placed.some(Boolean) || this.prompts.some((prompt) => prompt?.length);
  }

  /** What a step shows, one point per line: the presenter's points, or the ones it brings. */
  textAt(step: number): string {
    return this.placed[step]?.text ?? this.prompts[step]?.join('\n') ?? '';
  }

  /** The step's points were written on a step that has changed since. */
  isMoved(step: number): boolean {
    return this.placed[step]?.moved ?? false;
  }

  /** Saves a step's points; its own ones again, or none, save nothing. */
  write(step: number, text: string): void {
    const { run, notes } = this;
    this.saved = writePoints(this.readSaved(), { run, notes, step, text: ownText(text, this.prompts[step]) });
    this.isUnsaved = !store(this.key, JSON.stringify(this.saved));
    this.placed = placePoints(this.saved, run, notes);
  }

  /** What storage holds now: another tab may have written since. If it can't be read, what is known here. */
  private readSaved(): StepPoints[] {
    if (this.isUnsaved) return this.saved;
    try {
      const value: unknown = JSON.parse(readStored(this.key) ?? '[]');
      return Array.isArray(value) ? value.filter(isStepPoints) : [];
    } catch {
      return [];
    }
  }
}

const TYPES: Record<keyof StepPoints, string> = { run: 'string', note: 'string', nth: 'number', step: 'number', text: 'string' };

const isStepPoints = (value: unknown): value is StepPoints =>
  typeof value === 'object' && value !== null && Object.entries(TYPES).every(([key, type]) => typeof (value as Record<string, unknown>)[key] === type);
