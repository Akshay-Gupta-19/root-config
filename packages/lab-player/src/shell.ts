/**
 * The lab page frame: a sticky top bar (menu button, brand, a link back to the main site) and a left
 * sidebar of link groups and numbered, collapsible modules, moved from the DSA Visual Lab. On desktop
 * the sidebar pushes the page and stays open unless the viewer closed it (remembered in this browser);
 * on narrow screens it overlays the page over a backdrop and closes on a link, a tap outside or Esc.
 * Styles: `css/shell.css` (also the page header, sections, cards, lab-home stage cards, buttons and
 * form controls). Nothing here knows a site's curriculum, prices or sign-in: the site passes its nav.
 * What is in the sidebar: shell-sidebar.ts; this file is the top bar, and opening and closing.
 */
import { h } from '@akshayanimateddsa/visual-lab';
import { createSidebar, type ShellGroup, type ShellLink } from './shell-sidebar.js';
import { readStored, store } from './storage.js';

export type { ShellGroup, ShellLink, ShellModule } from './shell-sidebar.js';


export interface ShellOptions {
  /** The element the top bar is drawn in (it gets class `lib-header`); the sidebar goes after it. */
  header: HTMLElement;
  /** The lab's name in the top bar: `title` over a small `subtitle`, linking to the lab home. */
  brand: { title: string; subtitle?: string; href: string; logo?: string };
  /** The top-right link back to the main site. */
  home?: { label: string; href: string; logo?: string };
  groups: ShellGroup[];
  /** Links at the bottom of the sidebar ("← Main website"). */
  footer?: ShellLink[];
  /** The current page's path (default: `location.pathname`); its link is marked `aria-current`. */
  current?: string;
  /** The localStorage key remembering whether the viewer closed the sidebar on desktop. */
  storageKey?: string;
  /** The sidebar's accessible name. */
  label?: string;
}

export interface LabShell {
  sidebar: HTMLElement;
  setOpen(open: boolean): void;
}

const MENU_ICON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>';

/** Wide enough for the sidebar beside the page; narrower, it lies over it. */
const DESKTOP = '(min-width: 1000px)';
const OPEN_CLASS = 'sidebar-open';

/** Builds the top bar and the sidebar, and wires opening and closing. Call once, in the browser. */
export function createLabShell(options: ShellOptions): LabShell {
  const { brand, groups, footer = [], label = brand.title, current = location.pathname } = options;
  const sidebar = createSidebar({ groups, footer, label, current });
  const frame = new LabFrame(options, sidebar);
  sidebar.querySelector('[aria-current]')?.scrollIntoView({ block: 'center' });
  return { sidebar, setOpen: (open) => (open ? frame.open() : frame.close()) };
}

class LabFrame {
  private readonly desktop = matchMedia(DESKTOP);
  private readonly toggle = h('button', { class: 'nav-toggle', type: 'button', 'aria-label': 'Toggle navigation', 'aria-controls': 'lib-sidebar' });
  private readonly backdrop = h('div', { class: 'sidebar-backdrop', 'aria-hidden': 'true' });
  private readonly storageKey: string;

  constructor({ header, brand, home, storageKey = 'lab:sidebar' }: ShellOptions, private readonly sidebar: HTMLElement) {
    this.storageKey = storageKey;
    this.toggle.innerHTML = MENU_ICON;
    header.className = 'lib-header';
    header.replaceChildren(this.toggle, brandLink(brand), h('div', { class: 'lib-header-end' }, home ? homeLink(home) : null));
    header.after(sidebar, this.backdrop);
    this.listen();
    this.openAtLoad();
  }

  open(): void {
    document.body.classList.add(OPEN_CLASS);
    this.announce();
  }

  close(): void {
    document.body.classList.remove(OPEN_CLASS);
    this.announce();
  }

  /** Tells the keyboard and screen readers what the page shows. */
  private announce(): void {
    this.toggle.setAttribute('aria-expanded', String(this.isOpen()));
    this.sidebar.inert = !this.isOpen();
  }

  private listen(): void {
    this.toggle.addEventListener('click', () => this.toggleByHand());
    this.backdrop.addEventListener('click', () => this.close());
    this.sidebar.addEventListener('click', (event) => {
      if ((event.target as Element).closest('a') && !this.desktop.matches) this.close();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !this.desktop.matches && this.isOpen()) this.close();
    });
    this.desktop.addEventListener('change', () => this.openByDefault());
  }

  private isOpen(): boolean {
    return document.body.classList.contains(OPEN_CLASS);
  }

  /** The viewer's own choice, remembered on a desktop. */
  private toggleByHand(): void {
    if (this.isOpen()) this.close();
    else this.open();
    if (this.desktop.matches) store(this.storageKey, this.isOpen() ? 'open' : 'closed');
  }

  /** Open on a desktop, unless the viewer closed it; closed on small screens. */
  private openByDefault(): void {
    if (this.desktop.matches && readStored(this.storageKey) !== 'closed') this.open();
    else this.close();
  }

  /** No slide-in on load. */
  private openAtLoad(): void {
    document.body.classList.add('no-transition');
    this.openByDefault();
    requestAnimationFrame(() => document.body.classList.remove('no-transition'));
  }
}

const brandLink = ({ title, subtitle, href, logo }: ShellOptions['brand']): HTMLElement =>
  h('a', { class: 'brand', href },
    logo ? h('img', { src: logo, alt: '', width: 34, height: 34 }) : null,
    h('span', {}, title, subtitle ? h('small', {}, subtitle) : null),
  );

const homeLink = ({ label, href, logo }: NonNullable<ShellOptions['home']>): HTMLElement =>
  h('a', { class: 'lib-home', href, title: label, 'aria-label': label },
    logo ? h('img', { src: logo, alt: '', width: 26, height: 26 }) : null,
    h('span', {}, label),
  );
