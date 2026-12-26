/**
 * @akshayanimateddsa/lab-player: the step player for visual labs. A demo records its algorithm's
 * steps as snapshot frames (`createTrace`) and `createVisualizer` plays them in a lab box: the
 * views of `@akshayanimateddsa/visual-lab` (or a site's own) in panels, the step note, Java code and
 * variables, playback controls, keyboard shortcuts, fullscreen and recording-frame modes, nine
 * colour themes, a motion setting, a webcam, a teleprompter and a step log. Styles: `css/player.css` and `css/themes.css`; the lab page
 * frame around it (top bar, sidebar, page header, cards): `createLabShell` and `css/shell.css`.
 * Every export is listed with one line in `catalogue.json` (checked by a test).
 */

/** Mounts the whole player (header, panels, note, code, variables, controls) in an element. */
export {
  createVisualizer,
  type Visualizer, type VisualizerConfig, type LoadOptions, type PanelSpec, type PanelComponent, type RenderContext, type Complexity, type CodeOptions,
} from './visualizer.js';
/** Records an algorithm run as snapshot frames. */
export { createTrace, deepClone, type Trace, type Frame, type StepOptions, type NoteTone, type StepEvent } from './trace.js';
/** Infers a semantic event cue between consecutive frames for haptics and motion. */
export { inferStepEvent } from './step-event.js';
/** Playback over a fixed list of frames: play, pause, step, seek, speed. */
export { createPlayer, SPEEDS, type Player, type PlayerEvent, type FrameEvent, type StateEvent, type PlayerAction } from './player.js';
/** The playback bar: buttons, scrubber, step counter, speed, tools. */
export { createControls } from './controls.js';
/** The code panel: Java, or several files as tabs, with the step's line(s) highlighted, copy button, text size. */
export { createCodePanel, type CodePanel, type CodeMarks } from './code-panel.js';
export type { CodeFile } from './code-file.js';
/** A button that copies code, for a view that draws its code itself (the code panel has one). */
export { createCopyButton } from './copy-button.js';
/** The variables panel, marking what changed since the previous frame. */
export { createVarsPanel, type VarsPanel } from './vars-panel.js';
/** One line of Java as plain tokens or highlighted HTML. */
export { highlightJava, tokenizeJava, type JavaToken, type JavaTokenKind } from './java.js';
/** The legend of tones under the drawing. */
export { createLegend, type LegendItem } from './legend.js';
/** A highlighted message block inside the stage. */
export { CalloutView, type CalloutState } from './callout-view.js';
/** The nine colour themes and their dropdown. */
export { THEMES, createThemePicker, type Theme } from './themes.js';
/** The page's motion setting (Crisp, Smooth, Bouncy) and who may change it. */
export { currentMotion, setMotion, motionAllowed, setMotionAllowed, onMotionChange } from './motion-choice.js';
/** The webcam over the box (W, M minimise, Z full screen): its pure state change and its DOM part. */
export { createWebcam, webcamStep, WEBCAM_OFF, WEBCAM_SHORTCUTS, type Webcam, type WebcamState, type WebcamAction } from './webcam.js';
/** The teleprompter over the run (T, E to edit): the presenter's own points for each step. */
export { createPrompter, PROMPTER_SHORTCUTS, type Prompter } from './prompter.js';
/** The points without a DOM: a text's lines and steps, and which step of a run saved points belong to. */
export { pointLines, pointSteps, placePoints, writePoints, ownText, type StepPoints, type PlacedPoints, type WrittenPoints } from './points.js';
/** A presenter's points alone, big: the drawing of a lab with no algorithm. */
export { PointsView, type PointsState } from './points-view.js';
/** The step log without a DOM: which step was on screen when, from start to stop (`createVisualizer`'s `stepLog` adds its button). */
export { createStepLog, type StepLog, type StepLogEntry, type StepLogRecorder } from './step-log.js';
/** The Motion dropdowns: in a control bar, or labelled on a page. */
export { createMotionPicker, mountMotionSetting } from './motion-picker.js';
/** The lab page frame: top bar and sidebar of groups and numbered modules (styles: css/shell.css). */
export { createLabShell, type LabShell, type ShellOptions, type ShellGroup, type ShellModule, type ShellLink } from './shell.js';
