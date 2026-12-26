/**
 * The code's text size: a dropdown in every code panel. One choice for the page, remembered in this
 * browser; a choice made in one panel reaches the others through an event.
 */
import { h } from '@akshayanimateddsa/visual-lab';
import { readStored, store } from './storage.js';

/** Small to large, as they are listed. */
const CODE_SIZES = [
  { id: 's', label: 'Code: S', size: '0.68rem' },
  { id: 'm', label: 'Code: M', size: '0.77rem' },
  { id: 'l', label: 'Code: L', size: '0.88rem' },
  { id: 'xl', label: 'Code: XL', size: '1rem' },
  { id: 'xxl', label: 'Code: XXL', size: '1.15rem' },
] as const;
type CodeSize = (typeof CODE_SIZES)[number];

const DEFAULT_SIZE: CodeSize = CODE_SIZES[1];
const SIZE_KEY = 'vz-code-size';
const SIZE_EVENT = 'vz-code-size-change';

const sizeOf = (id: string | null): CodeSize => CODE_SIZES.find((size) => size.id === id) ?? DEFAULT_SIZE;

/** The dropdown that sets the code's text size (`--vz-code-size` on `panel`). */
export function createCodeSizePicker(panel: HTMLElement): HTMLSelectElement {
  const options = CODE_SIZES.map(({ id, label }) => h('option', { value: id }, label));
  const select = h('select', { class: 'vz-code-size', 'aria-label': 'Code text size', title: 'Code text size' }, options);
  const apply = (id: string | null): void => {
    const { id: known, size } = sizeOf(id);
    select.value = known;
    panel.style.setProperty('--vz-code-size', size);
  };
  select.addEventListener('change', () => {
    store(SIZE_KEY, select.value);
    document.dispatchEvent(new CustomEvent(SIZE_EVENT, { detail: select.value }));
  });
  document.addEventListener(SIZE_EVENT, (event) => apply((event as CustomEvent<string>).detail));
  apply(readStored(SIZE_KEY));
  return select;
}
