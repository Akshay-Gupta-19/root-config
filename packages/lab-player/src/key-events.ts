/** What the box's key listeners ask of a key press before they answer to it. */

/** Typed in a field of the page, or changing one: the key is the field's. */
export const isTypedInField = (event: KeyboardEvent): boolean => (event.target as Element).closest('input, select, textarea') !== null;

/** Pressed with Ctrl, Alt or Cmd: the browser's own shortcut (Ctrl+C copies). */
export const hasModifier = ({ ctrlKey, metaKey, altKey }: KeyboardEvent): boolean => ctrlKey || metaKey || altKey;
