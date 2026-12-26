// The lab page frame (src/shell.ts) in a real browser: the top bar and the sidebar it builds, opening
// and closing on a desktop and on a phone, and what it remembers.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { startBrowser, texts } from '../../../../test/browser/harness.js';

const open = await startBrowser();
const PHONE = { width: 390, height: 800 };
const OPTIONS = {
  brand: { title: 'Visual Lab', subtitle: 'by me', href: '/lab/', logo: '/logo.svg' },
  home: { label: 'Main site', href: '/' },
  current: '/lab/graphs/bfs/',
  groups: [
    { title: 'Start', note: 'Begin here', links: [{ label: 'Lab home', href: '/lab/index.html' }] },
    {
      title: 'Modules',
      modules: [
        { number: 1, title: 'Arrays', links: [{ label: 'Two sum', href: '/lab/arrays/two-sum/' }] },
        { number: 12, title: 'Graphs', links: [{ label: 'BFS', href: '/lab/graphs/bfs/index.html' }, { label: 'DFS', href: '/lab/graphs/dfs/', tag: 'Soon', soon: true }] },
        { number: 13, title: 'Later', links: [], soon: true },
      ],
    },
  ],
  footer: [{ label: '← Main website', href: '/' }],
};

async function shellPage({ viewport, ...options } = {}) {
  const page = await open({ css: ['visual-lab/css/tokens.css', 'lab-player/css/shell.css'], html: '<header></header><main>Page</main>', viewport });
  await mount(page, options);
  return page;
}
const mount = (page, options) => page.evaluate(async (options) => {
  const { createLabShell } = await import('/packages/lab-player/dist/index.js');
  window.shell = createLabShell({ ...options, header: document.querySelector('header') });
}, { ...OPTIONS, ...options });

const isOpen = (page) => page.evaluate(() => [document.body.classList.contains('sidebar-open'), document.querySelector('.nav-toggle').getAttribute('aria-expanded') === 'true', !document.querySelector('.lib-sidebar').inert]);
const OPEN = [true, true, true];
const CLOSED = [false, false, false];

test('the top bar has the menu button, the brand and the way back to the main site', async () => {
  const page = await shellPage();
  assert.equal(await page.locator('header').getAttribute('class'), 'lib-header');
  const brand = page.locator('.brand');
  assert.deepEqual([await brand.getAttribute('href'), await brand.textContent(), await brand.locator('img').getAttribute('src')], ['/lab/', 'Visual Labby me', '/logo.svg']);
  const home = page.locator('.lib-home');
  assert.deepEqual([await home.getAttribute('href'), await home.getAttribute('aria-label'), await home.locator('img').count()], ['/', 'Main site', 0]);
  assert.equal(await (await shellPage({ home: undefined })).locator('.lib-home').count(), 0);
});

test('the sidebar lists groups, numbered modules, tags and the footer, and opens the current page\'s module', async () => {
  const page = await shellPage();
  assert.equal(await page.locator('.lib-sidebar').getAttribute('aria-label'), 'Visual Lab');
  assert.deepEqual(await texts(page, '.side-group h4'), ['Start', 'Modules']);
  assert.deepEqual(await texts(page, '.side-note'), ['Begin here']);
  assert.deepEqual(await texts(page, '.side-module summary'), ['01Arrays', '12Graphs', '13Later']);
  assert.deepEqual(await page.locator('.side-module').evaluateAll((els) => els.map((el) => [el.open, el.classList.contains('side-module--soon'), el.querySelectorAll('li').length])), [[false, false, 1], [true, false, 2], [false, true, 0]]);
  assert.deepEqual(await texts(page, '[aria-current="page"]'), ['BFS'], 'with or without index.html');
  assert.deepEqual(await texts(page, '.side-link--soon'), ['DFSSoon']);
  assert.deepEqual(await texts(page, '.side-footer a'), ['← Main website']);
  assert.deepEqual(page.errors, []);
});

describe('on a desktop', () => {
  test('it is open, pushes the page, and stays closed on the next page once closed by hand', async () => {
    const page = await shellPage();
    assert.deepEqual(await isOpen(page), OPEN);
    assert.equal(await page.evaluate(() => getComputedStyle(document.body).paddingLeft), '252px');
    await page.locator('.nav-toggle').click();
    assert.deepEqual(await isOpen(page), CLOSED);
    await page.reload();
    await mount(page);
    assert.deepEqual(await isOpen(page), CLOSED);
    await page.locator('.nav-toggle').click();
    assert.deepEqual([await isOpen(page), await page.evaluate(() => localStorage.getItem('lab:sidebar'))], [OPEN, 'open']);
  });

  test('closed by hand it stays closed when the window gets narrow and wide again', async () => {
    const page = await shellPage();
    await page.locator('.nav-toggle').click();
    await page.setViewportSize(PHONE);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.evaluate(() => new Promise((done) => { setTimeout(done, 50); }));
    assert.deepEqual(await isOpen(page), CLOSED);
  });

  test('a link or Esc leaves it open', async () => {
    const page = await shellPage();
    await page.evaluate(() => document.addEventListener('click', (event) => event.preventDefault()));
    await page.locator('.side-link', { hasText: 'Lab home' }).click();
    await page.keyboard.press('Escape');
    assert.deepEqual(await isOpen(page), OPEN);
  });

  test('a site may close it, and use a key of its own to remember; that is not remembered as the viewer\'s choice', async () => {
    const page = await shellPage({ storageKey: 'mine' });
    await page.evaluate(() => window.shell.setOpen(false));
    assert.deepEqual([await isOpen(page), await page.evaluate(() => localStorage.length)], [CLOSED, 0]);
    await page.locator('.nav-toggle').click();
    assert.equal(await page.evaluate(() => localStorage.getItem('mine')), 'open');
  });
});

describe('on a phone', () => {
  test('it is closed, and a link, a tap outside or Esc closes it again; nothing is remembered', async () => {
    const page = await shellPage({ viewport: PHONE });
    await page.evaluate(() => document.addEventListener('click', (event) => event.preventDefault()));
    assert.deepEqual(await isOpen(page), CLOSED);
    const closers = [
      () => page.locator('.side-link', { hasText: 'Lab home' }).click(),
      () => page.mouse.click(380, 700),
      () => page.keyboard.press('Escape'),
    ];
    for (const close of closers) {
      await page.locator('.nav-toggle').click();
      assert.deepEqual(await isOpen(page), OPEN);
      await close();
      assert.deepEqual(await isOpen(page), CLOSED);
    }
    assert.equal(await page.evaluate(() => localStorage.length), 0);
  });

  test('turned to a wide screen it opens, and narrow again it closes', async () => {
    const page = await shellPage({ viewport: PHONE });
    await page.setViewportSize({ width: 1200, height: 800 });
    await page.waitForFunction(() => document.body.classList.contains('sidebar-open'));
    await page.setViewportSize(PHONE);
    await page.waitForFunction(() => !document.body.classList.contains('sidebar-open'));
  });
});

test('with blocked storage it works and simply forgets', async () => {
  const page = await open({ css: ['lab-player/css/shell.css'], html: '<header></header>' });
  await page.evaluate(() => { Storage.prototype.getItem = Storage.prototype.setItem = () => { throw new Error('blocked'); }; });
  await mount(page);
  await page.locator('.nav-toggle').click();
  assert.deepEqual([await isOpen(page), page.errors], [CLOSED, []]);
});
