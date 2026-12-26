/**
 * Mounts a complete step-by-step visualization in `root`: header, a stage of panels (each a view
 * with `el` and `update(state, ctx)`, getting `frame.state[key]`), the operation pop-up, legend,
 * step note, optional code + variables column, and the playback bar with its tools (theme, motion,
 * view toggles, fullscreen modes, webcam, teleprompter, step log, shortcuts). The whole player in one call:
 *
 *   const viz = createVisualizer(root, { title, legend, panels: [{ key: 'arr', component: new ArrayView() }], code });
 *   viz.load(trace.frames);
 *
 * Fullscreen hides the explanations: the header, legend and step note are hidden there, so
 * explanations stay out of the panels. This file puts the parts together and passes each step and
 * each mode on to them; what a part does is in its own file (imported below). Styles: `css/player.css`
 * and `css/themes.css`.
 */
import { h } from '@akshayanimateddsa/visual-lab';
import { BoxHeader } from './box-header.js';
import { createControls } from './controls.js';
import { StageFit, drawInstantly } from './fit-stage.js';
import { FullscreenModes, type FullscreenMode } from './fullscreen.js';
import { createLegend, type LegendItem } from './legend.js';
import { createMotionPicker } from './motion-picker.js';
import { OpPopup } from './op-popup.js';
import { PageForm } from './page-form.js';
import { createPlayer, type FrameEvent, type Player } from './player.js';
import { createPrompter, type Prompter } from './prompter.js';
import { isMac } from './scroll-keys.js';
import { listShortcuts } from './shortcut-list.js';
import { ShortcutsHelp } from './shortcuts.js';
import { SideColumn } from './side-column.js';
import { createStage, type Stage } from './stage.js';
import { StepLength } from './step-length.js';
import { StepLogButton } from './step-log-button.js';
import { createStepLog, type StepLogRecorder } from './step-log.js';
import { createStepNote } from './step-note.js';
import { createThemePicker } from './themes.js';
import type { Frame } from './trace.js';
import { readConfig, type LoadOptions, type RenderContext, type Visualizer, type VisualizerConfig, type VisualizerSettings } from './visualizer-config.js';
import { listenForKeys } from './visualizer-keys.js';
import { createWebcam, type Webcam } from './webcam.js';

export type { Complexity, LoadOptions, PanelComponent, PanelSpec, RenderContext, Visualizer, VisualizerConfig } from './visualizer-config.js';

export function createVisualizer(root: HTMLElement, config: VisualizerConfig): Visualizer {
  const settings = readConfig(root, config);
  const box = new LabBox(settings);
  root.replaceChildren(box.el);
  box.describe(settings);
  box.side.setCode(settings.code, settings.codeTitle);
  if (settings.frames.length) box.load(settings.frames);
  return { el: box.el, player: box.player, load: (frames, options) => box.load(frames, options) };
}

/** The box and its parts. */
class LabBox {
  readonly el: HTMLDivElement;
  readonly player: Player<Frame>;
  readonly side: SideColumn;
  private readonly header: BoxHeader;
  private readonly stage: Stage;
  private readonly op = new OpPopup();
  private readonly note = createStepNote();
  private readonly legend = createLegend([]);
  private readonly body: HTMLElement;
  private readonly form: PageForm;
  private readonly fit: StageFit;
  private readonly stepLength: StepLength;
  private readonly presenter: PresenterTools;

  constructor(private readonly settings: VisualizerSettings) {
    const { interval, topic, panels, fit } = settings;
    const refit = (): void => this.fit.soon();
    this.el = createBox(settings);
    this.player = createPlayer<Frame>({ interval });
    this.header = new BoxHeader(topic);
    this.stage = createStage(panels);
    this.side = new SideColumn({ ...settings, onShown: (shown) => this.body.classList.toggle('has-side', shown), onToggle: refit });
    this.form = new PageForm({ ...settings, onToggle: refit });
    const main = h('div', { class: 'vz-main' }, this.op.el, this.stage.el, this.legend, this.note.el);
    this.body = h('div', { class: `vz-body ${fit === 'width' ? 'is-fit-width' : ''}` }, main, this.side.el);
    this.fit = new StageFit({ box: this.el, body: this.body, main, side: this.side.el, stage: this.stage, player: this.player, fit });
    this.presenter = createPresenterTools(this.el, { settings, onResize: refit, onEdit: () => this.player.pause() });
    this.assemble();
    this.stepLength = new StepLength(this.el, interval);
    this.followPlayer();
  }

  /** Puts the parts in the box; the frame holds what fullscreen shows. */
  private assemble(): void {
    const { webcam, prompter } = this.presenter;
    const controls = this.createControlBar();
    const frame = h('div', { class: 'vz-frame' }, this.header.fullscreenBar, prompter?.band, ...this.form.bars, this.body, controls, webcam?.camera);
    webcam?.attach(controls);
    this.el.append(this.header.el, frame);
    const { inputs, question } = this.form.toggles;
    listenForKeys(this.el, { player: this.player, toggles: { h: this.side.toggle, i: inputs, q: question }, webcam, prompter });
  }

  private createControlBar(): HTMLElement {
    const { buttons } = new FullscreenModes(this.el, { onChange: (mode) => this.enterMode(mode), hasCode: () => this.side.hasContent() });
    this.side.codePanel.addTool(buttons.code);
    this.side.codePanel.addTool(buttons['code-frame']);
    const shortcuts = new ShortcutsHelp(this.el, () => this.shortcuts());
    const { inputs, question } = this.form.toggles;
    return createControls(this.player as Player<unknown>, [
      ...this.presenter.buttons, createThemePicker(this.el), createMotionPicker(), this.side.toggle, inputs, question, buttons.wide, buttons.frame, shortcuts.button,
    ]);
  }

  private shortcuts(): ReturnType<typeof listShortcuts> {
    const { webcam, prompter } = this.presenter;
    return listShortcuts({
      side: this.side.hasContent(),
      codeToggle: !this.side.toggle.hidden,
      inputs: this.settings.inputs !== null,
      question: this.settings.question !== null,
      webcam: webcam !== null && !webcam.tools.hidden,
      prompter: prompter !== null && !this.el.classList.contains('is-recording'),
      mac: isMac(),
    });
  }

  private enterMode(mode: FullscreenMode): void {
    this.fit.enterMode(mode);
    this.side.enterMode(mode);
    this.form.enterMode(mode);
    this.fit.soon();
  }

  /** Shows what `options` names; the rest stays as it is. */
  describe(options: LoadOptions): void {
    this.header.show(options);
    this.stage.retitle(options.panelTitles ?? {});
    if (options.legend) this.showLegend(options.legend);
  }

  private showLegend(items: readonly LegendItem[]): void {
    this.legend.replaceChildren(...createLegend(items).children);
    this.legend.hidden = !items.length;
  }

  /** Replaces the run and shows its first step. */
  load(frames: readonly Frame[], options: LoadOptions = {}): void {
    const { code, codeTitle, marks } = options;
    this.describe(options);
    this.op.load(frames, options.op ?? null);
    this.note.load(frames);
    this.loadPresenter(options.run ?? options.title ?? this.settings.title, frames);
    if (code !== undefined) this.side.setCode(code, codeTitle);
    if (code !== undefined || marks !== undefined) this.side.codePanel.mark(marks);
    this.player.load(frames);
    this.fit.soon();
  }

  private loadPresenter(run: string, frames: readonly Frame[]): void {
    const { prompter, recorder } = this.presenter;
    prompter?.load(run, frames.map((frame) => frame.note), frames.map((frame) => frame.prompt));
    recorder?.load(run, frames.map((frame) => this.op.opOf(frame) ?? ''));
  }

  private followPlayer(): void {
    this.player.on((event) => {
      if (event.type === 'frame') return this.showStep(event);
      this.stepLength.setSpeed(event.speed);
      this.el.classList.toggle('is-playing', event.playing);
    });
  }

  private showStep({ frame, index, total, direction, instant }: FrameEvent<Frame>): void {
    if (!frame) return;
    this.presenter.showStep(index);
    this.drawStep(frame, { duration: instant ? 0 : this.stepLength.ms, instant, direction, index });
    if (instant) this.op.show(frame);
    else this.op.pop(frame);
    this.note.show(frame, { index, total });
    this.side.show(frame, this.player.frames[index - 1]);
  }

  private drawStep(frame: Frame, context: RenderContext): void {
    const draw = (): void => {
      this.stage.draw(frame.state, context);
      this.fit.follow(context.duration === 0 ? 'instant' : 'smooth');
    };
    if (context.instant) drawInstantly(this.el, draw);
    else draw();
  }
}

const createBox = ({ compact, prompter }: VisualizerSettings): HTMLDivElement =>
  h('div', {
    class: `vz ${compact ? 'vz--compact' : ''}`,
    tabindex: '0',
    'aria-label': `Algorithm visualization. Space plays, arrow keys step, Control with an arrow scrolls cut-off content sideways, F fullscreen, V recording frame, C code fullscreen, H shows or hides the code, I inputs, Q question in fullscreen, W webcam, ${prompter ? 'T teleprompter, ' : ''}question mark lists every shortcut.`,
  });

/** What a presenter can have over the run: their camera, their points for each step, a log of when each was shown. */
interface PresenterTools {
  webcam: Webcam | null;
  prompter: Prompter | null;
  recorder: StepLogRecorder | null;
  /** For the control bar. */
  buttons: HTMLElement[];
  showStep(index: number): void;
}

function createPresenterTools(box: HTMLElement, { settings, onResize, onEdit }: { settings: VisualizerSettings; onResize: () => void; onEdit: () => void }): PresenterTools {
  const webcam = settings.webcam ? createWebcam(box, onResize) : null;
  const prompter = settings.prompter ? createPrompter(box, { onResize, onEdit, ...settings.prompter }) : null;
  const recorder = settings.stepLog ? createStepLog() : null;
  const logButton = recorder && settings.stepLog ? new StepLogButton(recorder, settings.stepLog) : null;
  return {
    webcam,
    prompter,
    recorder,
    buttons: [webcam?.tools, prompter?.button, logButton?.el].filter((button) => button !== undefined),
    showStep(index) {
      prompter?.show(index);
      recorder?.show(index);
      logButton?.update();
    },
  };
}
