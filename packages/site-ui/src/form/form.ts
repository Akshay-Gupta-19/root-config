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
import { checkField, type FormField } from './check.js';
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
  const common = { name: field.name, required: field.required, placeholder: field.placeholder };
  let control: Control;
  if (field.type === 'select') {
    control = el('select', { name: field.name, required: field.required },
      el('option', { value: '' }, 'Choose…'),
      ...(field.options ?? []).map((option) => el('option', { value: option.value }, option.label)));
  } else if (field.type === 'textarea') {
    control = el('textarea', { ...common, rows: 2, maxlength: field.max });
  } else if (field.type === 'year') {
    control = el('input', { ...common, type: 'number', inputmode: 'numeric', min: field.min, max: field.max });
  } else {
    const auto = { tel: 'tel', email: 'email', url: 'url' } as const;
    control = el('input', {
      ...common, type: field.type, maxlength: field.max,
      autocomplete: field.type in auto ? auto[field.type as keyof typeof auto] : undefined,
    });
  }
  control.value = value;
  const wide = field.wide ?? field.type === 'textarea';
  return el('label', { class: `uf-field${wide ? ' uf-wide' : ''}`, 'data-field': field.name },
    el('span', { class: 'uf-label' }, field.label, !field.required && ' ',
      !field.required && el('small', {}, '(optional)'),
      el('span', { class: 'uf-tick', 'aria-hidden': 'true' }, '✓')),
    control);
}

/** The words a control shows for its value. */
function shownText(control: Control): string {
  return control instanceof HTMLSelectElement ? (control.value ? control.selectedOptions[0]?.text ?? '' : '') : control.value.trim();
}

/** Watches a form: entrance, ticks, invalid marks, and an event for every focus, input and answer. */
export function watchForm(form: HTMLFormElement, options: WatchOptions = {}): FormWatcher {
  const byName = new Map((options.fields ?? []).map((field) => [field.name, field]));
  const controls = (): Control[] => [...form.querySelectorAll<Control>('input[name], select[name], textarea[name]')]
    .filter((control) => !(control instanceof HTMLInputElement && /^(hidden|radio|checkbox|submit|button)$/.test(control.type)))
    .filter((control) => !options.fields || byName.has(control.name));
  const names = controls().map((control) => control.name);
  const wrap = (control: Element) => control.closest<HTMLElement>('.uf-field') ?? control.parentElement;
  const find = (name: string) => controls().find((control) => control.name === name);

  form.classList.add('uf-form', 'uf-live');
  [...form.children].forEach((child, i) => { if (child instanceof HTMLElement) child.style.setProperty('--uf-i', String(i)); });
  // A hand-written .uf-field gets the answered tick createField adds.
  form.querySelectorAll('.uf-field > .uf-label').forEach((label) => {
    if (!label.querySelector('.uf-tick')) label.append(el('span', { class: 'uf-tick', 'aria-hidden': 'true' }, '✓'));
  });

  const isAnswered = (control: Control): boolean => {
    const value = control.value.trim();
    if (!value) return false;
    const field = byName.get(control.name);
    return field ? !checkField(field, value).error : control.checkValidity();
  };
  const report = (kind: FormEventKind, target: EventTarget | null) => {
    if (!(target instanceof HTMLElement)) return;
    const control = controls().find((c) => c === target);
    if (!control) return;
    const answered = isAnswered(control);
    if (kind !== 'focus') {
      wrap(control)?.classList.toggle('is-ok', answered);
      wrap(control)?.classList.remove('is-invalid');
    }
    options.onEvent?.({ kind, name: control.name, index: names.indexOf(control.name), value: control.value, text: shownText(control), answered });
  };
  const onFocus = (event: Event) => { report('focus', event.target); };
  const onInput = (event: Event) => { report('input', event.target); };
  const onChange = (event: Event) => { report('commit', event.target); };
  form.addEventListener('focusin', onFocus);
  form.addEventListener('input', onInput);
  form.addEventListener('change', onChange);
  for (const control of controls()) if (control.value) wrap(control)?.classList.toggle('is-ok', isAnswered(control));

  return {
    names,
    answered: (name) => { const control = find(name); return control ? isAnswered(control) : false; },
    markInvalid(name) {
      const control = find(name);
      const box = control && wrap(control);
      if (!control || !box) return;
      box.classList.remove('is-invalid');
      void box.offsetWidth; // restart the shake
      box.classList.add('is-invalid');
      control.focus();
    },
    clear() { form.querySelectorAll('.is-ok, .is-invalid').forEach((node) => { node.classList.remove('is-ok', 'is-invalid'); }); },
    destroy() {
      form.removeEventListener('focusin', onFocus);
      form.removeEventListener('input', onInput);
      form.removeEventListener('change', onChange);
    },
  };
}
