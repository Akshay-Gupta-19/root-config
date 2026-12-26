// The architecture rules (dependency-rules.js), run by dependency-cruiser on a small project written
// to a temporary folder: each rule fires on the import it forbids and is quiet on the ones it allows.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { cruise } from 'dependency-cruiser';
import { layers, noCycles, options, throughIndex } from '../dependency-rules.js';

const FILES = {
  'src/rules/price.js': "import '../pages/home.js';",
  'src/rules/tax.js': "import '@sample/kit';",
  'src/kit/index.js': "import './inside.js';",
  'src/kit/inside.js': '',
  'src/pages/home.js': "import '../rules/tax.js';\nimport '../kit/index.js';",
  'src/pages/shop.js': "import '../kit/inside.js';",
  'src/loop/a.js': "import './b.js';",
  'src/loop/b.js': "import './a.js';",
};
const project = { root: '' };

before(() => {
  project.root = mkdtempSync(join(tmpdir(), 'dependency-rules-'));
  for (const [file, code] of Object.entries(FILES)) {
    mkdirSync(dirname(join(project.root, file)), { recursive: true });
    writeFileSync(join(project.root, file), code);
  }
});
after(() => rmSync(project.root, { recursive: true }));

/** The imports `forbidden` refuses in the sample project, as `from -> to`. */
async function refused(forbidden) {
  const { output } = await cruise(['src'], { ...options, baseDir: project.root, validate: true, ruleSet: { forbidden } });
  const read = output.modules.map((module) => module.source);
  for (const file of Object.keys(FILES)) assert.ok(read.includes(file), `${file} is read`);
  return output.summary.violations.map(({ from, to }) => `${from} -> ${to}`).sort();
}

test('files that import each other are a cycle, reported once', async () => {
  assert.deepEqual(await refused([noCycles]), ['src/loop/a.js -> src/loop/b.js']);
});

test('a lower layer may not import a higher one, and a higher one may import a lower one', async () => {
  assert.deepEqual(await refused(layers(['src/rules', 'src/kit', 'src/pages'])), ['src/rules/price.js -> src/pages/home.js']);
});

test('a layer that is a package is recognised by its bare name', async () => {
  assert.deepEqual(await refused(layers(['src/rules', '(packages/kit|@sample/kit)'])), ['src/rules/tax.js -> @sample/kit']);
});

test('a folder is imported through its index file, except from inside it', async () => {
  assert.deepEqual(await refused(throughIndex(['src/kit'])), ['src/pages/shop.js -> src/kit/inside.js']);
});
