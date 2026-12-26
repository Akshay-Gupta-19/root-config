// What a check reports.

/** One thing that's wrong, in one file. A `warning` is reported but doesn't fail the run. */
export interface Problem {
  check: 'pairs' | 'rule-tree' | 'paths' | 'adrs' | 'lists' | 'readme-status' | 'rule-size' | 'indexes';
  file: string;
  message: string;
  warning?: true;
}
