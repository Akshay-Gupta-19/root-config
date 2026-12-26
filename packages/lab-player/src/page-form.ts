/**
 * The page's own form and question in fullscreen. Fullscreen shows only the box, so they move into bars
 * inside it while it lasts and back to their places afterwards. The inputs have a button in every
 * mode (I); each mode starts with them shown, except the recording frame (a video stays clean) and the
 * code modes. The question has a button in fullscreen only (Q) and starts hidden in every mode.
 */
import { h } from '@akshayanimateddsa/visual-lab';
import { isCodeMode, type FullscreenMode } from './fullscreen.js';
import { createShowHideToggle, type ShowHideToggle } from './view-toggles.js';

export interface PageFormOptions {
  inputs: HTMLElement | null;
  /** Inside `inputs` on the page; moved only together with them. */
  question: HTMLElement | null;
  /** A bar came or went, so the stage's height changed. */
  onToggle: () => void;
}

export class PageForm {
  /** The question's bar, then the inputs'. */
  readonly bars: HTMLElement[];
  /** The inputs' button (hidden without inputs), then the question's (hidden outside fullscreen). */
  readonly toggles: { inputs: ShowHideToggle; question: ShowHideToggle };
  private readonly inputs: Loan;
  private readonly question: Loan;
  private inputsShown = true;
  private mode: FullscreenMode | undefined;

  constructor(private readonly options: PageFormOptions) {
    this.inputs = new Loan(options.inputs, 'vz-fs-inputs');
    this.question = new Loan(options.question, 'vz-fs-question');
    this.bars = [this.question.bar, this.inputs.bar];
    this.toggles = {
      inputs: createShowHideToggle('inputs', (visible) => {
        this.inputsShown = visible;
        this.placeInputs();
        options.onToggle();
      }),
      question: createShowHideToggle('question', (visible) => {
        this.question.bar.hidden = !this.question.isTaken() || !visible;
        options.onToggle();
      }),
    };
    this.toggles.inputs.hidden = !options.inputs;
    this.toggles.question.hidden = true;
  }

  enterMode(mode: FullscreenMode): void {
    const { inputs, question } = this.options;
    if (!inputs) return;
    for (const loan of [this.inputs, this.question]) {
      if (mode === null) loan.giveBack();
      else loan.take();
    }
    this.toggles.question.hidden = !question || mode === null;
    if (mode === this.mode) this.placeInputs();
    else this.startMode(mode);
  }

  /** What a mode starts with: the toggles show it through their callbacks. */
  private startMode(mode: FullscreenMode): void {
    this.mode = mode;
    this.toggles.inputs.setVisible(mode !== 'frame' && !isCodeMode(mode));
    if (this.options.question) this.toggles.question.setVisible(false);
  }

  /** Shown or hidden where they are: in their bar, or on the page. */
  private placeInputs(): void {
    const { inputs } = this.options;
    if (!inputs) return;
    this.inputs.bar.hidden = !this.inputs.isTaken() || !this.inputsShown;
    inputs.hidden = !this.inputs.isTaken() && !this.inputsShown;
  }
}

/** An element of the page that fullscreen borrows: in the bar while it is taken, else in its place. */
class Loan {
  readonly bar: HTMLElement;
  private readonly placeholder: Comment;

  constructor(private readonly element: HTMLElement | null, barClass: string) {
    this.bar = h('div', { class: barClass, hidden: true });
    this.placeholder = document.createComment(barClass);
  }

  isTaken(): boolean {
    return this.element?.parentNode === this.bar;
  }

  take(): void {
    if (!this.element || this.isTaken()) return;
    this.element.before(this.placeholder);
    this.bar.append(this.element);
  }

  giveBack(): void {
    if (this.element && this.isTaken()) this.placeholder.replaceWith(this.element);
  }
}
