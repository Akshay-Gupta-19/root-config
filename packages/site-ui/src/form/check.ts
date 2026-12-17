/**
 * The form's checks (pure: no DOM, so a site's server imports this file, through
 * `@akshayanimateddsa/site-ui/form-check`, and accepts exactly what the page accepts). A form is a list
 * of `FormField`s; `checkAnswers` trims the raw input, checks each field by its type and limits, and
 * returns the clean answers or the first problem with the field it is about. `createField` and
 * `watchForm` (form.ts) build and watch the same fields in a page.
 */

/** The kinds of field: `year` is a whole number between `min` and `max`, `url` starts with http(s). */
export type FieldType = 'text' | 'tel' | 'email' | 'url' | 'year' | 'select' | 'textarea';

/** One choice of a `select` field: the stored value and the words shown. */
export interface FieldOption {
  value: string;
  label: string;
}

/** One question of a form. */
export interface FormField {
  /** The answer's key, and the control's `name`. */
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  placeholder?: string;
  /** The most characters (text kinds), or the highest year. */
  max?: number;
  /** The fewest characters (text kinds), or the lowest year. */
  min?: number;
  options?: readonly FieldOption[];
  /** The message shown when the answer is given but malformed, in place of the generic one. */
  error?: string;
  /** Spans the form's full width (a textarea does by default). */
  wide?: boolean;
}

/** A field's answer as it is kept: trimmed text, or a year as a number. */
export type Answer = string | number;

/** What `checkAnswers` returns: the clean answers, or the first problem and its field. */
export type CheckResult =
  | { answers: Record<string, Answer>; error?: undefined; field?: undefined }
  | { error: string; field: string; answers?: undefined };

/** A phone number as people type it: digits, spaces, ( ) - and a leading +, 10 to 15 digits. */
export function isPhone(value: string): boolean {
  const digits = value.replace(/\D/g, '').length;
  return /^\+?[\d\s()-]+$/.test(value) && digits >= 10 && digits <= 15;
}

/** One answer checked: `{ value }` (undefined when an optional field is left empty) or `{ error }`. */
export function checkField(field: FormField, raw: unknown): { value?: Answer; error?: string } {
  const value = (typeof raw === 'string' || typeof raw === 'number' ? String(raw) : '').trim();
  if (!value) return field.required ? { error: `Please fill in: ${field.label}` } : {};
  const bad = (generic: string) => ({ error: field.error ?? generic });
  switch (field.type) {
    case 'select':
      return (field.options ?? []).some((option) => option.value === value) ? { value } : { error: `Please pick: ${field.label}` };
    case 'tel':
      if (!isPhone(value)) return bad(`${field.label}: a phone number with its country code, like +44 20 7946 0958`);
      break;
    case 'email':
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return bad(`${field.label}: an email address, like name@example.com`);
      break;
    case 'url':
      if (!/^https?:\/\/\S+$/.test(value)) return bad(`${field.label} should be a link starting with https://`);
      break;
    case 'year': {
      const year = Number(value);
      const { min = 0, max = Infinity } = field;
      return Number.isInteger(year) && year >= min && year <= max ? { value: year } : bad(`${field.label}: ${String(min)} to ${String(max)}`);
    }
    default:
      break;
  }
  if (field.min && value.length < field.min) return bad(`${field.label}: at least ${String(field.min)} characters`);
  if (field.max && value.length > field.max) return { error: `${field.label}: at most ${String(field.max)} characters` };
  return { value };
}

/**
 * Checks raw form input against the fields. Returns `{ answers }` (trimmed, years as numbers,
 * empty optional fields and unknown keys left out) or `{ error, field }` for the first problem.
 */
export function checkAnswers(fields: readonly FormField[], input: Readonly<Record<string, unknown>> | null | undefined): CheckResult {
  const answers: Record<string, Answer> = {};
  for (const field of fields) {
    const { value, error } = checkField(field, input?.[field.name]);
    if (error) return { error, field: field.name };
    if (value !== undefined) answers[field.name] = value;
  }
  return { answers };
}

/** The words shown for a stored answer: a select's option label, or the answer itself. */
export function answerText(field: FormField, value: Answer | null | undefined): string {
  return field.options?.find((option) => option.value === value)?.label ?? (value === null || value === undefined ? '' : String(value));
}
