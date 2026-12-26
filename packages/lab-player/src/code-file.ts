/**
 * What the code panel shows: one listing, or several files as tabs. Pages name them in
 * `createVisualizer` and `load` (visualizer-config.ts); the panel draws them (code-panel.ts).
 */

export interface CodeFile {
  /** Its tab, and the name a step opens it by (`Frame.file`). */
  title: string;
  source: string;
  /** 'text' (a prompt, a rule file): no colours, long lines wrap. Default: 'java'. */
  language?: 'java' | 'text';
}

/** The file called `title`, or the first one when a step names none. */
export function fileNamed(files: readonly CodeFile[], title: string | undefined): CodeFile | undefined {
  if (title === undefined) return files[0];
  const file = files.find((one) => one.title === title);
  if (!file) throw new Error(`a step opens "${title}", but the code panel has ${files.map((one) => `"${one.title}"`).join(', ') || 'no files'}`);
  return file;
}
