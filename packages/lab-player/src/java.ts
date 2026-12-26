/**
 * A tiny Java tokenizer and HTML highlighter for one line of code: comments, strings, numbers,
 * keywords, common types and method calls. `tokenizeJava` produces plain tokens for native views
 * (e.g. React Native); `highlightJava` renders them as escaped `tok-*` spans for the web panel.
 */
import { escapeHtml } from '@akshayanimateddsa/visual-lab';

export type JavaTokenKind = 'plain' | 'com' | 'str' | 'num' | 'kw' | 'type' | 'fn';

export interface JavaToken {
  kind: JavaTokenKind;
  text: string;
}

const KEYWORDS = new Set(
  'public private protected static final void return if else for while do new class interface extends implements throw throws try catch finally break continue switch case default this super null true false var import package record enum'.split(' '),
);
const TYPES = new Set(
  'int long double float boolean char byte short String Integer Long Boolean Character List ArrayList LinkedList Queue Deque ArrayDeque Stack Map HashMap Set HashSet TreeMap PriorityQueue Arrays Collections Math Node ListNode TreeNode IndexOutOfBoundsException IllegalStateException Object'.split(' '),
);

const TOKEN = /(\/\/.*$)|("(?:[^"\\]|\\.)*")|\b(\d+)\b|\b([A-Za-z_]\w*)\b(\s*\()?/g;

/** Splits one line of Java into typed syntax tokens, preserving every character in order. */
export function tokenizeJava(line: string): JavaToken[] {
  const tokens: JavaToken[] = [];
  let last = 0;
  for (const match of line.matchAll(TOKEN)) {
    if (match.index > last) tokens.push({ kind: 'plain', text: line.slice(last, match.index) });
    const [text] = match;
    last = match.index + text.length;
    tokens.push(...classifyMatch(match));
  }
  if (last < line.length) tokens.push({ kind: 'plain', text: line.slice(last) });
  return tokens;
}

function classifyMatch(match: RegExpMatchArray): JavaToken[] {
  const [, comment, str, num, word = '', call = ''] = match;
  if (comment) return [{ kind: 'com', text: comment }];
  if (str) return [{ kind: 'str', text: str }];
  if (num) return [{ kind: 'num', text: num }];
  const kind = classifyWord(word, call);
  return call ? [{ kind, text: word }, { kind: 'plain', text: call }] : [{ kind, text: word }];
}

function classifyWord(word: string, call: string): JavaTokenKind {
  if (KEYWORDS.has(word)) return 'kw';
  if (TYPES.has(word)) return 'type';
  return call ? 'fn' : 'plain';
}

/** One line of Java as HTML with `tok-com`, `tok-str`, `tok-num`, `tok-kw`, `tok-type` and `tok-fn` spans. */
export function highlightJava(line: string): string {
  return tokenizeJava(line)
    .map((token) => (token.kind === 'plain' ? escapeHtml(token.text) : `<span class="tok-${token.kind}">${escapeHtml(token.text)}</span>`))
    .join('');
}
