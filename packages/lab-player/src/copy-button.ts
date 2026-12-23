/**
 * The copy button: puts code on the clipboard, its icon turning into a tick for a moment once copied.
 * The code panel has one in its header; a site's view that draws code itself adds its own (styles:
 * `.vz-code-btn` in `css/player.css`, inside a `.vz` box).
 */
import { h } from '@akshayanimateddsa/visual-lab';
import { ICONS } from './icons.js';

/** Puts `text` on the clipboard; resolves to whether it worked. */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // No Clipboard API (or it was refused): copy through a hidden textarea instead.
    const area = h('textarea', { readonly: '', style: 'position:fixed;opacity:0' });
    area.value = text;
    document.body.append(area);
    area.select();
    let copied = false;
    try {
      copied = document.execCommand('copy');
    } catch {
      /* not supported either */
    }
    area.remove();
    return copied;
  }
}

/** A button that copies what `getText` gives when it is clicked; `label` is its tooltip and name. */
export function createCopyButton(getText: () => string, label = 'Copy code'): HTMLButtonElement {
  const btn = h('button', { class: 'vz-code-btn', type: 'button', 'aria-label': label, title: label });
  btn.dataset['tool'] = 'copy-code';
  btn.innerHTML = ICONS.copy;
  let timer: ReturnType<typeof setTimeout> | undefined;
  btn.addEventListener('click', (event) => {
    void copyText(getText()).then((copied) => {
      // The player ignores its keys while a button has the focus: after a mouse click, give it back to the box.
      if (event.detail > 0) btn.closest<HTMLElement>('.vz')?.focus({ preventScroll: true });
      clearTimeout(timer);
      btn.innerHTML = copied ? ICONS.check : ICONS.copy;
      btn.classList.toggle('is-done', copied);
      btn.title = copied ? 'Copied' : "Couldn't copy";
      btn.setAttribute('aria-label', btn.title);
      timer = setTimeout(() => {
        btn.innerHTML = ICONS.copy;
        btn.classList.remove('is-done');
        btn.title = label;
        btn.setAttribute('aria-label', label);
      }, 1500);
    });
  });
  return btn;
}
