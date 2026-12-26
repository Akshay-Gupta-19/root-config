/**
 * The animated form in a page (styles: css/form.css, tokens --uf-*). `createField` builds one
 * question as a `.uf-field` label from a `FormField` (check.ts); a site puts them in a
 * `<form class="uf-form">` with anything else it needs (a plan picker, a price). `watchForm` then
 * brings the form to life: fields rise in one after another, a tick shows on each answered field, a
 * field the site marks invalid shakes, and every focus, keystroke and finished answer is reported
 * to `onEvent`, so a site can drive its own animations from the person's typing (a progress view, a
 * drawing under a field). Forms a site writes by hand work too (`.uf-field` labels with a
 * `.uf-label` title get the tick): without `fields`, a control counts as answered when it has a value
 * and passes the browser's own constraints.
 */
import { checkField, type FieldType, type FormField } from './check.js';
import { el } from '../dom.js';

/** What happened in a watched form. `commit` is a finished answer (the control's `change`). */
export type FormEventKind = 'focus' | 'input' | 'commit';

/** One event in a watched form, about one field. */
export interface FormEvent {
  kind: FormEventKind;
  /** The field's name, and its place among the form's fields (in document order). */
  name: string;
  index: number;
  /** The raw value, and the words shown (a select's option label). */
  value: string;
  text: string;
  /** Whether the field now holds a good, non-empty answer. */
  answered: boolean;
}

/** How `watchForm` is set up. */
export interface WatchOptions {
  /** The form's fields, to check answers with their own rules; omitted, the browser's constraints. */
  fields?: readonly FormField[];
  onEvent?: (event: FormEvent) => void;
}

/** A watched form. */
export interface FormWatcher {
  /** The field names in document order. */
  readonly names: readonly string[];
  /** Whether a field holds a good, non-empty answer now. */
  answered: (name: string) => boolean;
  /** Marks a field invalid: it shakes, gets focus, and stays marked until it is changed. */
  markInvalid: (name: string) => void;
  /** Clears every mark (after a reset). */
  clear: () => void;
  /** Stops watching. */
  destroy: () => void;
}

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/** One question as a `.uf-field` label: its title (with "(optional)" and the tick) and its control. */
export function createField(field: FormField, value = ''): HTMLLabelElement {
  const control = createControl(field);
  control.value = value;
  const isWide = field.wide ?? field.type === 'textarea';
  return el('label', { class: `uf-field${isWide ? ' uf-wide' : ''}`, 'data-field': field.name },
    el('span', { class: 'uf-label' }, field.label, !field.required && ' ',
      !field.required && el('small', {}, '(optional)'),
      createTick()),
    control);
}

const createTick = (): HTMLElement => el('span', { class: 'uf-tick', 'aria-hidden': 'true' }, '✓');

/** What the browser may fill in by itself, by kind of field. */
const AUTOCOMPLETE: Partial<Record<FieldType, string>> = { tel: 'tel', email: 'email', url: 'url' };

function createControl(field: FormField): Control {
  const { name, required, placeholder, type, min, max } = field;
  if (type === 'select') {
    const options = (field.options ?? []).map((option) => el('option', { value: option.value }, option.label));
    return el('select', { name, required }, el('option', { value: '' }, 'Choose…'), ...options);
  }
  const common = { name, required, placeholder };
  if (type === 'textarea') return el('textarea', { ...common, rows: 2, maxlength: max });
  if (type === 'year') return el('input', { ...common, type: 'number', inputmode: 'numeric', min, max });
  return el('input', { ...common, type, maxlength: max, autocomplete: AUTOCOMPLETE[type] });
}

/** The words a control shows for its value. */
function shownText(control: Control): string {
  if (!(control instanceof HTMLSelectElement)) return control.value.trim();
  return control.value ? (control.selectedOptions[0]?.text ?? '') : '';
}

/** Watches a form: entrance, ticks, invalid marks, and an event for every focus, input and answer. */
export function watchForm(form: HTMLFormElement, options: WatchOptions = {}): FormWatcher {
  const watch = new FormWatch(form, options);
  watch.start();
  return {
    names: watch.names,
    answered: (name) => watch.isAnswered(name),
    markInvalid: (name) => watch.markInvalid(name),
    clear: () => watch.clear(),
    destroy: () => watch.stop(),
  };
}

/** The control types that are not an answer to type or pick. */
const NOT_WATCHED = /^(hidden|radio|checkbox|submit|button)$/;

/** The box around a control that carries its marks. */
const boxOf = (control: Control): HTMLElement | null => control.closest<HTMLElement>('.uf-field') ?? control.parentElement;

class FormWatch {
  readonly names: readonly string[];
  private readonly fields: ReadonlyMap<string, FormField> | null;
  private readonly listeners: readonly [type: string, listener: (event: Event) => void][] = [
    ['focusin', (event) => this.report('focus', event.target)],
    ['input', (event) => this.report('input', event.target)],
    ['change', (event) => this.report('commit', event.target)],
  ];

  constructor(private readonly form: HTMLFormElement, private readonly options: WatchOptions) {
    this.fields = options.fields ? new Map(options.fields.map((field) => [field.name, field])) : null;
    this.names = this.controls().map((control) => control.name);
  }

  start(): void {
    this.form.classList.add('uf-form', 'uf-live');
    [...this.form.children].forEach((child, i) => { if (child instanceof HTMLElement) child.style.setProperty('--uf-i', String(i)); });
    // A hand-written .uf-field gets the answered tick createField adds.
    for (const label of this.form.querySelectorAll('.uf-field > .uf-label')) if (!label.querySelector('.uf-tick')) label.append(createTick());
    for (const [type, listener] of this.listeners) this.form.addEventListener(type, listener);
    for (const control of this.controls()) if (control.value) this.showTick(control);
  }

  stop(): void {
    for (const [type, listener] of this.listeners) this.form.removeEventListener(type, listener);
  }

  isAnswered(name: string): boolean {
    const control = this.find(name);
    return control ? this.holdsAnswer(control) : false;
  }

  markInvalid(name: string): void {
    const control = this.find(name);
    const box = control && boxOf(control);
    if (!box) return;
    box.classList.remove('is-invalid');
    void box.offsetWidth; // restart the shake
    box.classList.add('is-invalid');
    control.focus();
  }

  clear(): void {
    for (const box of this.form.querySelectorAll('.is-ok, .is-invalid')) box.classList.remove('is-ok', 'is-invalid');
  }

  /** The controls watched, in document order: a site may add or remove some while the form is open. */
  private controls(): Control[] {
    return [...this.form.querySelectorAll<Control>('input[name], select[name], textarea[name]')]
      .filter((control) => !(control instanceof HTMLInputElement && NOT_WATCHED.test(control.type)))
      .filter((control) => !this.fields || this.fields.has(control.name));
  }

  private find(name: string): Control | undefined {
    return this.controls().find((control) => control.name === name);
  }

  private holdsAnswer(control: Control): boolean {
    const value = control.value.trim();
    if (!value) return false;
    const field = this.fields?.get(control.name);
    return field ? !checkField(field, value).error : control.checkValidity();
  }

  private showTick(control: Control): void {
    boxOf(control)?.classList.toggle('is-ok', this.holdsAnswer(control));
  }

  private report(kind: FormEventKind, target: EventTarget | null): void {
    const control = this.controls().find((candidate) => candidate === target);
    if (!control) return;
    if (kind !== 'focus') {
      this.showTick(control);
      boxOf(control)?.classList.remove('is-invalid');
    }
    const { name, value } = control;
    this.options.onEvent?.({ kind, name, index: this.names.indexOf(name), value, text: shownText(control), answered: this.holdsAnswer(control) });
  }
}
