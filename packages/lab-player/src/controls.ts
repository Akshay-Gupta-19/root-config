/**
 * The playback bar: reset, previous, play/pause, next, jump to end, a scrubber, the step counter and
 * speed. Purely a view of the player: each part follows the player's events and owns no state. `tools`
 * (view toggles, pickers) go at the end of the bar.
 */
import { h } from '@akshayanimateddsa/visual-lab';
import { ICONS } from './icons.js';
import { SPEEDS, type FrameEvent, type Player, type PlayerAction } from './player.js';
import { setLabel } from './tool-button.js';

type AnyPlayer = Player<unknown>;

export function createControls(player: AnyPlayer, tools: HTMLElement[] = []): HTMLDivElement {
  return h('div', { class: 'vz-controls' },
    h('div', { class: 'vz-controls-buttons' }, createPlaybackButtons(player)),
    createScrubber(player),
    createStepCounter(player),
    h('label', { class: 'vz-speed-wrap' }, h('span', {}, 'Speed'), createSpeedSelect(player)),
    tools.length ? h('div', { class: 'vz-tools' }, tools) : null,
  );
}

/** Runs `show` for every step the player shows. */
const onStep = (player: AnyPlayer, show: (event: FrameEvent<unknown>) => void): void => {
  player.on((event) => { if (event.type === 'frame') show(event); });
};

function createPlaybackButtons(player: AnyPlayer): HTMLButtonElement[] {
  const button = (action: PlayerAction, { label, icon }: { label: string; icon: string }): HTMLButtonElement => {
    const el = h('button', { class: 'vz-btn', type: 'button', 'data-action': action });
    el.innerHTML = icon;
    setLabel(el, label);
    el.addEventListener('click', () => player[action]());
    return el;
  };
  const reset = button('reset', { label: 'Reset (Home)', icon: ICONS.reset });
  const prev = button('prev', { label: 'Previous step (←)', icon: ICONS.prev });
  const play = button('toggle', { label: 'Play (Space)', icon: ICONS.play });
  const next = button('next', { label: 'Next step (→)', icon: ICONS.next });
  const end = button('end', { label: 'Jump to last step (End)', icon: ICONS.end });
  play.classList.add('vz-btn--play');
  followPlaying(player, play);
  onStep(player, ({ index, total }) => {
    reset.disabled = prev.disabled = index === 0;
    next.disabled = end.disabled = index >= total - 1;
    play.disabled = total < 2;
  });
  return [reset, prev, play, next, end];
}

/** The play button is a pause button while the run plays. */
function followPlaying(player: AnyPlayer, button: HTMLButtonElement): void {
  player.on((event) => {
    if (event.type !== 'state') return;
    button.innerHTML = event.playing ? ICONS.pause : ICONS.play;
    setLabel(button, event.playing ? 'Pause (Space)' : 'Play (Space)');
  });
}

function createScrubber(player: AnyPlayer): HTMLInputElement {
  const scrubber = h('input', { class: 'vz-scrub', type: 'range', min: 0, max: 0, value: 0, step: 1, 'aria-label': 'Step' });
  scrubber.addEventListener('input', () => player.seek(Number(scrubber.value)));
  onStep(player, ({ index, total }) => {
    const last = Math.max(0, total - 1);
    scrubber.max = String(last);
    scrubber.value = String(index);
    scrubber.style.setProperty('--progress', `${last ? (index / last) * 100 : 100}%`);
  });
  return scrubber;
}

function createStepCounter(player: AnyPlayer): HTMLElement {
  const counter = h('span', { class: 'vz-counter', 'aria-live': 'off' });
  onStep(player, ({ index, total }) => { counter.textContent = `Step ${index + 1} / ${total}`; });
  return counter;
}

function createSpeedSelect(player: AnyPlayer): HTMLSelectElement {
  const select = h('select', { class: 'vz-speed', 'aria-label': 'Playback speed' }, SPEEDS.map((speed) => h('option', { value: speed }, `${speed}×`)));
  select.value = String(player.speed);
  select.addEventListener('change', () => player.setSpeed(Number(select.value)));
  player.on((event) => { if (event.type === 'state') select.value = String(event.speed); });
  return select;
}
