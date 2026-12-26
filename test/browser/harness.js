// Browser tests (`npm run test:browser`): the built packages on a blank page in Chromium
// (Playwright). A small server serves this repository's files; anything outside it is blocked, so
// nothing leaves the machine. A test file calls `startBrowser()` once and `open()` per test; code
// that runs in the page is passed to `page.evaluate`, with `window.calls` for what callbacks got.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { after } from 'node:test';
import { chromium } from 'playwright';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
// The packages import each other by name; a browser needs to be told where that is.
const IMPORT_MAP = { imports: { '@akshayanimateddsa/visual-lab': '/packages/visual-lab/dist/index.js' } };

// The two rules the components need from the page itself (each package's README says so).
const PAGE_RULES = '<style>*, ::before, ::after { box-sizing: border-box; } [hidden] { display: none !important; }</style>';

const blankPage = ({ css, html }) => `<!doctype html><html lang="en"><head><meta charset="utf-8">${PAGE_RULES}
<script type="importmap">${JSON.stringify(IMPORT_MAP)}</script>
${css.map((file) => `<link rel="stylesheet" href="/packages/${file}">`).join('\n')}
</head><body>${html}</body></html>`;

async function serveFile(url, response) {
  const file = join(ROOT, normalize(new URL(url, 'http://localhost').pathname));
  try {
    const body = await readFile(file);
    response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body);
  } catch {
    response.writeHead(404).end();
  }
}

/** Starts the server and Chromium for a test file; both stop when it ends. */
export async function startBrowser() {
  const server = createServer((request, response) => void serveFile(request.url, response));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  after(async () => {
    await browser.close();
    server.close();
  });

  /**
   * A new blank page with the stylesheets `css` (paths under packages/) and the body `html`. `now`
   * (an ISO time) sets the page's clock, which then runs on. The page's own zone is UTC, so a test
   * notices code that reads the machine's zone. An error in the page fails the test (`page.errors`).
   */
  return async function open({ css = [], html = '<div id="host"></div>', viewport = { width: 1280, height: 900 }, now } = {}) {
    const context = await browser.newContext({ viewport, timezoneId: 'UTC', locale: 'en-GB' });
    context.setDefaultTimeout(5000); // a step that never happens fails in seconds
    const page = await context.newPage();
    page.errors = [];
    page.on('pageerror', (error) => page.errors.push(String(error)));
    await context.route('**/*', (route) => {
      const { origin, pathname } = new URL(route.request().url());
      if (origin !== base) return route.abort();
      return pathname === '/' ? route.fulfill({ contentType: 'text/html', body: blankPage({ css, html }) }) : route.continue();
    });
    if (now) await page.clock.install({ time: new Date(now) });
    await page.goto(`${base}/`);
    return page;
  };
}

/** The trimmed texts of every element matching `selector`. */
export const texts = (page, selector) => page.locator(selector).evaluateAll((els) => els.map((el) => el.textContent.trim()));

/** Waits two animation frames: long enough for what a key, a click or a scroll starts to have shown. */
export const settle = (page) =>
  page.evaluate(() => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(() => done())); }));
