/**
 * The box's keys: playing the run, H / I / Q for what can be hidden, the webcam's and the
 * teleprompter's, and Ctrl + ← → for what is cut off sideways. The fullscreen keys are fullscreen.ts's
 * and "?" is shortcuts.ts's. **A key added here is added to the "?" list too** (shortcut-list.ts).
 */
import { hasModifier, isTypedInField } from './key-events.js';
import type { Player, PlayerAction } from './player.js';
import type { Prompter } from './prompter.js';
import { isScrollKey, scrollCropped } from './scroll-keys.js';
import type { ShowHideToggle } from './view-toggles.js';
import type { Webcam } from './webcam.js';

const PLAYER_KEYS: Record<string, PlayerAction> = { ArrowRight: 'next', ArrowLeft: 'prev', ' ': 'toggle', Home: 'reset', End: 'end' };

/** What the keys work on. */
export interface KeyTargets {
  player: Pick<Player<unknown>, PlayerAction>;
  /** Buttons by their letter; a hidden one's key does nothing. */
  toggles: Record<string, ShowHideToggle>;
  webcam: Webcam | null;
  prompter: Prompter | null;
}

/** Listens on the box: keys typed in a field are left alone, and a focused button keeps its own. */
export function listenForKeys(box: HTMLElement, targets: KeyTargets): void {
  box.addEventListener('keydown', (event) => {
    if (isTypedInField(event)) return;
    if (isScrollKey(event)) {
      event.preventDefault();
      scrollCropped(box, event.key === 'ArrowLeft' ? -1 : 1);
      return;
    }
    if (hasModifier(event) || (event.target as Element).closest('button')) return;
    pressKey(event, targets);
  });
}

function pressKey(event: KeyboardEvent, { player, toggles, webcam, prompter }: KeyTargets): void {
  const toggle = toggles[event.key.toLowerCase()];
  if (toggle && !toggle.hidden) return toggle.click();
  if (webcam?.handleKey(event.key)) return;
  if (prompter?.handleKey(event.key)) return event.preventDefault(); // E opens the text box: the letter must not land in it
  const action = PLAYER_KEYS[event.key];
  if (!action) return;
  event.preventDefault();
  player[action]();
}
