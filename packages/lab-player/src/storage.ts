/**
 * The viewer's choices, kept in this browser. Storage can be blocked or full (private mode, a site
 * setting): then nothing is remembered and everything else works.
 */

/** What is kept under `key`, or null: nothing is, or storage can't be read. */
export function readStored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Keeps `value` under `key`; false when the browser refuses. */
export function store(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}
