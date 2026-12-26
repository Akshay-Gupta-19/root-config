/**
 * The keys the "?" list shows (shortcuts.ts draws it), pure: only those that work with what is on the
 * page right now. **Keep it in step with the keys themselves**: visualizer-keys.ts, view-toggles.ts,
 * webcam.ts, prompter.ts.
 */
import { PROMPTER_SHORTCUTS } from './prompter.js';
import type { ShortcutGroup } from './shortcuts.js';
import { WEBCAM_SHORTCUTS } from './webcam.js';

/** What is there for the keys to work on. */
export interface KeysInUse {
  /** There is code or variables to show. */
  side: boolean;
  /** …and it can be hidden here. */
  codeToggle: boolean;
  inputs: boolean;
  question: boolean;
  webcam: boolean;
  prompter: boolean;
  /** On a Mac the scroll keys have a second form. */
  mac: boolean;
}

type Shortcut = ShortcutGroup['keys'][number];

const PLAYBACK: Shortcut[] = [
  { keys: ['Space'], label: 'Play / pause' },
  { keys: ['←'], label: 'Previous step' },
  { keys: ['→'], label: 'Next step' },
  { keys: ['Home'], label: 'First step' },
  { keys: ['End'], label: 'Last step' },
];

/** The list's groups; an empty one isn't shown. */
export const listShortcuts = (inUse: KeysInUse): ShortcutGroup[] => [
  { title: 'Playback', keys: PLAYBACK },
  { title: 'View', keys: viewShortcuts(inUse) },
  { title: 'Webcam', keys: inUse.webcam ? WEBCAM_SHORTCUTS : [] },
  { title: 'Teleprompter', keys: inUse.prompter ? PROMPTER_SHORTCUTS : [] },
];

function viewShortcuts({ side, codeToggle, inputs, question, mac }: KeysInUse): Shortcut[] {
  const onMac = (arrow: string): string => (mac ? ` (or ⌥ Option ${arrow})` : '');
  return [
    { keys: ['F'], label: 'Fullscreen' },
    { keys: ['V'], label: 'Recording frame' },
    ...(side ? [{ keys: ['C'], label: 'Code fullscreen' }, { keys: ['B'], label: 'Code in the recording frame' }] : []),
    ...(side && codeToggle ? [{ keys: ['H'], label: 'Show / hide the code' }] : []),
    ...(inputs ? [{ keys: ['I'], label: 'Show / hide the inputs' }] : []),
    ...(question ? [{ keys: ['Q'], label: 'Show / hide the question (fullscreen)' }] : []),
    { keys: ['Ctrl', '←'], label: `Scroll left when something is cut off${onMac('←')}` },
    { keys: ['Ctrl', '→'], label: `Scroll right when something is cut off${onMac('→')}` },
    { keys: ['Esc'], label: 'Leave fullscreen' },
    { keys: ['?'], label: 'Show / hide these shortcuts' },
  ];
}
