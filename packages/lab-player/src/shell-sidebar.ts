/**
 * What is in the lab page's sidebar (shell.ts opens and closes it): groups of links, numbered modules that
 * open to their lessons, and links at the bottom. The current page's link is marked, and its module open.
 */
import { h } from '@akshayanimateddsa/visual-lab';

/** A sidebar link. `tag` adds a small label ("Soon", "Full"); a `soon` link is dimmed. */
export interface ShellLink {
  label: string;
  href: string;
  tag?: string;
  soon?: boolean;
}

/** A numbered module that opens to its lessons (open by itself when it holds the current page). */
export interface ShellModule {
  number: number | string;
  title: string;
  links: ShellLink[];
  soon?: boolean;
}

/** A sidebar group under a small heading: plain links, modules, or both. */
export interface ShellGroup {
  title: string;
  note?: string;
  links?: ShellLink[];
  modules?: ShellModule[];
}

export interface SidebarOptions {
  groups: readonly ShellGroup[];
  footer: readonly ShellLink[];
  /** The current page's path. */
  current: string;
  /** The sidebar's accessible name. */
  label: string;
}

export const createSidebar = ({ groups, footer, current, label }: SidebarOptions): HTMLElement =>
  h('nav', { class: 'lib-sidebar', id: 'lib-sidebar', 'aria-label': label },
    groups.map((group) => groupSection(group, current)),
    footer.length ? h('div', { class: 'side-footer' }, footer.map((link) => h('a', { class: 'side-link', href: link.href }, link.label))) : null,
  );

const groupSection = ({ title, note, links = [], modules = [] }: ShellGroup, current: string): HTMLElement =>
  h('div', { class: 'side-group' },
    h('h4', {}, title),
    note ? h('p', { class: 'side-note' }, note) : null,
    linkList(links, current),
    modules.map((module) => moduleSection(module, current)),
  );

function moduleSection({ number, title, links, soon }: ShellModule, current: string): HTMLElement {
  const section = h('details', { class: `side-module${soon ? ' side-module--soon' : ''}` },
    h('summary', {}, h('span', { class: 'side-module-num' }, String(number).padStart(2, '0')), title),
    linkList(links, current),
  );
  section.open = links.some((link) => isCurrent(link, current));
  return section;
}

const linkList = (links: readonly ShellLink[], current: string): HTMLElement | null =>
  links.length ? h('ul', {}, links.map((link) => linkItem(link, current))) : null;

const linkItem = (link: ShellLink, current: string): HTMLLIElement =>
  h('li', {},
    h('a', { class: `side-link${link.soon ? ' side-link--soon' : ''}`, href: link.href, 'aria-current': isCurrent(link, current) ? 'page' : null },
      link.label,
      link.tag ? h('span', { class: 'side-tag' }, link.tag) : null,
    ),
  );

/** A link's address may be relative to the current page, and either may end in `/` or `index.html`. */
const isCurrent = ({ href }: ShellLink, current: string): boolean =>
  withoutIndex(new URL(href, `https://x.invalid${current}`).pathname) === withoutIndex(current);

const withoutIndex = (path: string): string => path.replace(/index\.html$/, '').replace(/\/+$/, '') || '/';
