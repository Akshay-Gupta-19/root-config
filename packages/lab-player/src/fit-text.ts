/** Sizes text to its box: the largest whole px at which the content of `el` still fits it. */

/** The sizes to choose from, in px. */
export interface TextSizes {
  min: number;
  max: number;
}

/** Sets the font size of `el`; the smallest one even when that doesn't fit. */
export function fitText(el: HTMLElement, { min, max }: TextSizes): void {
  if (el.hidden || !el.clientHeight) return;
  let fitting = min;
  let tooLarge = max + 1;
  while (tooLarge - fitting > 1) {
    const size = Math.floor((fitting + tooLarge) / 2);
    el.style.fontSize = `${size}px`;
    if (contentFits(el)) fitting = size;
    else tooLarge = size;
  }
  el.style.fontSize = `${fitting}px`;
}

const contentFits = (el: HTMLElement): boolean => el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1;
