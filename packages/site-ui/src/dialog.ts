/**
 * A small modal dialog on the native `<dialog>` element (focus trap, Esc to close, backdrop),
 * styled by css/dialog.css with the same `--ui-*` / `--cal-*` tokens. Each action button may be
 * async: while it runs the buttons are disabled, a thrown error is shown inside the dialog and it
 * stays open; returning `false` also keeps it open. The booking calendar uses it for its forms.
 */
import { append, el } from './dom.js';

/** A button at the bottom of a dialog. */
export interface DialogAction {
  label: string;
  /** primary (filled accent), danger (red) or ghost (plain; the default). */
  kind?: 'primary' | 'danger' | 'ghost';
  /** Runs on click; the dialog closes after it unless it returns false or throws. */
  run?: () => unknown;
}

/** What `openDialog` shows. */
export interface DialogOptions {
  title: string;
  body?: Node | string;
  actions?: DialogAction[];
  /** Called once the dialog has closed, however it closed. */
  onClose?: () => void;
}

/** An open dialog: its element, and `close()` to close it from outside. */
export interface Dialog {
  element: HTMLDialogElement;
  close: () => void;
}

/** Opens a modal dialog in `document.body`; it removes itself when closed. */
export function openDialog(options: DialogOptions): Dialog {
  const modal = new Modal(options);
  return { element: modal.element, close: () => modal.close() };
}

class Modal {
  readonly element: HTMLDialogElement;
  private readonly error = el('p', { class: 'ui-dialog-error', role: 'alert', hidden: true });
  private readonly buttons: HTMLButtonElement[];

  constructor(options: DialogOptions) {
    this.buttons = (options.actions ?? [{ label: 'Close' }]).map((action) => this.createButton(action));
    this.element = this.createElement(options);
    this.element.addEventListener('close', () => {
      this.element.remove();
      options.onClose?.();
    });
    this.element.addEventListener('click', (event) => {
      if (event.target === this.element) this.close(); // a click on the backdrop
    });
    append(document.body, this.element);
    this.element.showModal();
  }

  close(): void {
    this.element.close();
  }

  private createButton(action: DialogAction): HTMLButtonElement {
    const button = el('button', { type: 'button', class: `ui-btn ui-btn--${action.kind ?? 'ghost'}` }, action.label);
    button.addEventListener('click', () => void this.run(action));
    return button;
  }

  private createElement({ title, body }: DialogOptions): HTMLDialogElement {
    const titleId = `ui-dialog-${Math.random().toString(36).slice(2)}`;
    // The padding is on the inner box, so a click on the dialog element itself is a backdrop click.
    return el('dialog', { class: 'ui-dialog', 'aria-labelledby': titleId },
      el('div', { class: 'ui-dialog-box' },
        el('h2', { class: 'ui-dialog-title', id: titleId }, title),
        el('div', { class: 'ui-dialog-body' }, body ?? null),
        this.error,
        el('div', { class: 'ui-dialog-actions' }, ...this.buttons),
      ),
    );
  }

  private async run(action: DialogAction): Promise<void> {
    this.error.hidden = true;
    for (const button of this.buttons) button.disabled = true;
    try {
      const result = await action.run?.();
      if (result !== false) this.close();
    } catch (problem) {
      this.showError(problem);
    } finally {
      for (const button of this.buttons) button.disabled = false;
    }
  }

  private showError(problem: unknown): void {
    this.error.textContent = problem instanceof Error ? problem.message : String(problem);
    this.error.hidden = false;
  }
}
